import express, { type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase projectId & firestoreDatabaseId from config for token & RBAC verification
let firebaseProjectId = '';
let firebaseDatabaseId = '(default)';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    firebaseProjectId = String(parsed.projectId || '');
    firebaseDatabaseId = String(parsed.firestoreDatabaseId || '(default)');
  }
} catch (err) {
  console.error('Erro ao ler firebase-applet-config.json:', err);
}

const MASTER_ADMIN_EMAILS = new Set([
  'rafaelmendoncaal@gmail.com',
  'coord.copave@gmail.com',
]);

// Bounded in-memory rate limiter for /api/ai/sdr (per UID/IP)
const sdrRateMap = new Map<string, number[]>();
const SDR_RATE_WINDOW_MS = 60_000;
const SDR_RATE_MAX_PER_WINDOW = 25;
function checkSdrRateLimit(key: string): boolean {
  const now = Date.now();
  if (sdrRateMap.size > 500) {
    for (const [k, list] of sdrRateMap.entries()) {
      const fresh = list.filter((ts) => now - ts < SDR_RATE_WINDOW_MS);
      if (fresh.length === 0) sdrRateMap.delete(k);
      else sdrRateMap.set(k, fresh);
    }
  }
  const existing = (sdrRateMap.get(key) || []).filter((ts) => now - ts < SDR_RATE_WINDOW_MS);
  if (existing.length >= SDR_RATE_MAX_PER_WINDOW) {
    sdrRateMap.set(key, existing);
    return false;
  }
  existing.push(now);
  sdrRateMap.set(key, existing);
  return true;
}

// Verify caller belongs to Master Admins or an active accessDirectory entry (no IAM required)
async function isAuthorizedCrmCaller(caller: VerifiedCaller, rawBearerToken: string): Promise<boolean> {
  if (!caller.emailVerified || !caller.email) return false;
  if (MASTER_ADMIN_EMAILS.has(caller.email)) return true;
  if (!firebaseProjectId) return false;
  try {
    const dbSeg = encodeURIComponent(firebaseDatabaseId || '(default)');
    const emailSeg = encodeURIComponent(caller.email);
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseProjectId)}/databases/${dbSeg}/documents/accessDirectory/${emailSeg}`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${rawBearerToken}` },
    });
    if (!resp.ok) return false;
    const docData = (await resp.json()) as {
      fields?: { active?: { booleanValue?: boolean } };
    };
    return docData.fields?.active?.booleanValue === true;
  } catch {
    return false;
  }
}

// Cached Google public X.509 certs for Firebase Auth ID token verification (no IAM required)
let cachedCerts: Record<string, string> = {};
let cachedCertsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedCertsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('CERTS_FETCH_FAILED');
  }
  const data = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = data;
  cachedCertsExpiresAt = now + Math.max(60, ttlSec) * 1000;
  return cachedCerts;
}

interface VerifiedCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseBearerToken(req: Request): Promise<VerifiedCaller | null> {
  if (!firebaseProjectId) return null;
  const authHeader = req.header('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getFirebasePublicCerts();
    if (!Object.prototype.hasOwnProperty.call(certs, header.kid)) return null;
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(cert, signature)) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIssuer = `https://securetoken.google.com/${firebaseProjectId}`;
    if (
      payload.aud !== firebaseProjectId ||
      payload.iss !== expectedIssuer ||
      !payload.sub ||
      typeof payload.sub !== 'string' ||
      !payload.exp ||
      payload.exp < nowSec ||
      (payload.iat && payload.iat > nowSec + 300)
    ) {
      return null;
    }

    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email.toLowerCase() : '',
      emailVerified: payload.email_verified === true,
    };
  } catch {
    return null;
  }
}

// Shared Gemini client (server-only)
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Bounded in-memory deduplication cache for incoming WhatsApp message IDs
const seenWebhookMessageIds = new Map<string, number>();
const MAX_SEEN_IDS = 1000;
function markMessageSeen(id: string): boolean {
  const now = Date.now();
  // Clean expired entries older than 1 hour
  if (seenWebhookMessageIds.size > MAX_SEEN_IDS) {
    for (const [k, ts] of seenWebhookMessageIds.entries()) {
      if (now - ts > 60 * 60 * 1000) {
        seenWebhookMessageIds.delete(k);
      }
    }
  }
  if (seenWebhookMessageIds.has(id)) {
    return false;
  }
  seenWebhookMessageIds.set(id, now);
  return true;
}

// Timing-safe string equality
function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Zod schema for AI SDR request validation
const sdrRequestSchema = z.object({
  store: z.object({
    dealershipName: z.string().min(1).max(120),
    address: z.string().max(240).optional().default(''),
    businessHours: z.string().max(160).optional().default(''),
    aiName: z.string().min(1).max(60),
    aiTone: z.enum(['consultivo', 'direto', 'cordial']),
    aiRules: z.string().max(2000).optional().default(''),
    aiFaq: z.string().max(2000).optional().default(''),
    qualificationQuestions: z.string().max(1000).optional().default(''),
  }),
  lead: z.object({
    name: z.string().min(1).max(120),
    phone: z.string().min(4).max(30),
    stage: z.enum([
      'novo',
      'atendimento_ia',
      'qualificado',
      'visita_agendada',
      'negociacao',
      'vendido',
      'perdido',
    ]),
    interestType: z.enum(['indefinido', 'novo', 'seminovo']),
    vehicleModel: z.string().max(120).optional().default(''),
    budget: z.number().min(0).max(50000000).optional().default(0),
    paymentMethod: z.string().max(80).optional().default(''),
    tradeIn: z.string().max(160).optional().default(''),
  }),
  messages: z
    .array(
      z.object({
        sender: z.enum(['customer', 'ai', 'seller']),
        text: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(30),
  inventory: z
    .array(
      z.object({
        id: z.string().max(128),
        title: z.string().max(140),
        brand: z.string().max(60),
        model: z.string().max(80),
        year: z.number(),
        condition: z.enum(['novo', 'seminovo']),
        mileage: z.number(),
        price: z.number(),
        color: z.string().max(40).optional().default(''),
        transmission: z.string().max(40).optional().default(''),
        status: z.enum(['disponivel', 'reservado', 'vendido']),
      })
    )
    .max(60)
    .optional()
    .default([]),
  sellers: z
    .array(
      z.object({
        id: z.string().max(128),
        name: z.string().max(100),
        specialty: z.enum(['novo', 'seminovo', 'ambos']),
        workHours: z.string().max(100).optional().default(''),
      })
    )
    .max(30)
    .optional()
    .default([]),
  todayIso: z.string().max(30).optional(),
});

const sdrResponseJsonSchema = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Resposta curta, natural e cordial em português brasileiro para enviar no WhatsApp ao cliente.',
    },
    action: {
      type: 'string',
      enum: ['continue', 'schedule_visit', 'handoff_human'],
      description: 'continue se ainda está qualificando; schedule_visit se o cliente confirmou dia e horário para visita/test-drive/reunião; handoff_human se o cliente pediu vendedor humano, desconto, aprovação de financiamento ou avaliação fechada de troca.',
    },
    suggestedStage: {
      type: 'string',
      enum: ['atendimento_ia', 'qualificado', 'visita_agendada', 'negociacao'],
      description: 'Etapa recomendada do funil de vendas com base na conversa.',
    },
    extractedLead: {
      type: 'object',
      properties: {
        interestType: { type: 'string', enum: ['indefinido', 'novo', 'seminovo'] },
        vehicleModel: { type: 'string' },
        budget: { type: 'number' },
        paymentMethod: { type: 'string' },
        tradeIn: { type: 'string' },
        summary: { type: 'string' },
      },
      required: ['interestType', 'vehicleModel', 'budget', 'paymentMethod', 'tradeIn', 'summary'],
    },
    appointment: {
      type: 'object',
      properties: {
        shouldCreate: { type: 'boolean' },
        type: { type: 'string', enum: ['visita', 'test_drive', 'reuniao', 'avaliacao_usado'] },
        date: { type: 'string', description: 'Data no formato YYYY-MM-DD' },
        time: { type: 'string', description: 'Hora no formato HH:MM' },
        notes: { type: 'string' },
      },
      required: ['shouldCreate', 'type', 'date', 'time', 'notes'],
    },
  },
  required: ['reply', 'action', 'suggestedStage', 'extractedLead', 'appointment'],
};

const sdrOutputSchema = z.object({
  reply: z.string().min(1).max(2000),
  action: z.enum(['continue', 'schedule_visit', 'handoff_human']),
  suggestedStage: z.enum(['atendimento_ia', 'qualificado', 'visita_agendada', 'negociacao']),
  extractedLead: z.object({
    interestType: z.enum(['indefinido', 'novo', 'seminovo']),
    vehicleModel: z.string().max(120),
    budget: z.number().min(0).max(50000000),
    paymentMethod: z.string().max(80),
    tradeIn: z.string().max(160),
    summary: z.string().max(1000),
  }),
  appointment: z.object({
    shouldCreate: z.boolean(),
    type: z.enum(['visita', 'test_drive', 'reuniao', 'avaliacao_usado']),
    date: z.string().max(20),
    time: z.string().max(10),
    notes: z.string().max(500),
  }),
});

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (omitting X-Frame-Options to stay compatible with preview iframes)
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Capture raw body for webhook HMAC verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // Cloud uptime health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      env: isProduction ? 'production' : 'development',
    });
  });

  // Health & integration readiness status (authenticated CRM members only; never returns secrets)
  app.get('/api/whatsapp/status', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !caller.emailVerified) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const rawToken = (req.header('authorization') || '').slice(7).trim();
    const authorized = await isAuthorizedCrmCaller(caller, rawToken);
    if (!authorized) {
      res.status(403).json({ error: 'Sem permissão.' });
      return;
    }
    res.json({
      webhookPath: '/api/webhooks/whatsapp',
      metaConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      verifyTokenSet: Boolean(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN),
      appSecretSet: Boolean(process.env.WHATSAPP_APP_SECRET),
      zapiConfigured: Boolean(process.env.ZAPI_INSTANCE_ID && process.env.ZAPI_TOKEN),
      geminiReady: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Server-side SDR/BDR AI qualification endpoint (requires verified & authorized CRM member)
  app.post('/api/ai/sdr', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseBearerToken(req);
    if (!caller || !caller.emailVerified) {
      res.status(401).json({
        error: 'Sessão inválida ou e-mail não verificado. Entre novamente com sua conta Google.',
      });
      return;
    }

    const rawToken = (req.header('authorization') || '').slice(7).trim();
    const authorized = await isAuthorizedCrmCaller(caller, rawToken);
    if (!authorized) {
      res.status(403).json({
        error: 'Seu e-mail não está autorizado em nenhuma concessionária ativa.',
      });
      return;
    }

    const rateKey = `${caller.uid}:${req.ip || 'ip'}`;
    if (!checkSdrRateLimit(rateKey)) {
      res.status(429).json({
        error: 'Muitas solicitações seguidas para a IA. Aguarde um minuto e tente novamente.',
      });
      return;
    }

    const parsed = sdrRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Dados inválidos para atendimento da IA.',
        details: parsed.error.issues.slice(0, 5),
      });
      return;
    }

    const { store, lead, messages, inventory, sellers, todayIso } = parsed.data;
    const referenceDate = todayIso || new Date().toISOString().slice(0, 10);

    const availableCars = inventory.filter((v) => v.status === 'disponivel');
    const stockBlock =
      availableCars.length > 0
        ? availableCars
            .map(
              (v) =>
                `- ${v.title} | ${v.condition === 'novo' ? '0 km (Novo)' : `Seminovo ${v.mileage.toLocaleString('pt-BR')} km`} | Ano ${v.year} | R$ ${v.price.toLocaleString('pt-BR')} | ${v.transmission || 'N/I'} | ${v.color || ''}`
            )
            .join('\n')
        : 'Nenhum veículo disponível cadastrado no momento.';

    const sellersBlock =
      sellers.length > 0
        ? sellers
            .map((s) => `- ${s.name} (${s.specialty}) · Horário: ${s.workHours || 'comercial'}`)
            .join('\n')
        : 'Equipe comercial padrão.';

    const toneGuide: Record<'consultivo' | 'direto' | 'cordial', string> = {
      consultivo: 'consultivo, atencioso e especialista em carros, fazendo perguntas úteis sem pressionar',
      direto: 'direto, ágil e objetivo, mensagens curtas de até 3 linhas',
      cordial: 'cordial, acolhedor e claro, como um bom atendimento de concessionária',
    };

    const systemInstruction = [
      `Você é ${store.aiName}, SDR/BDR de IA da concessionária "${store.dealershipName}".`,
      `Seu tom de voz é: ${toneGuide[store.aiTone]}.`,
      store.address ? `Endereço da loja: ${store.address}.` : '',
      store.businessHours ? `Horário de funcionamento: ${store.businessHours}.` : '',
      `Data de referência de hoje: ${referenceDate}.`,
      '',
      'REGRAS COMERCIAIS OBRIGATÓRIAS:',
      '1. Responda APENAS em português brasileiro natural para WhatsApp (frases curtas, no máximo 3–4 linhas).',
      '2. Consulte SOMENTE os veículos listados no ESTOQUE DISPONÍVEL abaixo. Nunca invente modelo, preço, ano ou disponibilidade.',
      '3. NUNCA prometa desconto, taxa de juros, aprovação de financiamento ou valor fechado de avaliação de carro na troca. Diga que o consultor/vendedor fará a simulação oficial na conversa ou visita.',
      '4. Qualifique aos poucos: interesse (novo ou seminovo / modelo), forma de pagamento ou orçamento, se tem carro na troca e melhor dia/horário para visita ou test-drive.',
      '5. Só defina appointment.shouldCreate = true e action = "schedule_visit" quando o cliente confirmar claramente dia e horário (converta datas relativas como "amanhã" ou "sábado" para YYYY-MM-DD usando a data de referência).',
      '6. Se o cliente pedir para falar com um vendedor humano, pedir desconto ou exigir simulação de crédito/avaliação imediata, defina action = "handoff_human" e avise que um vendedor vai assumir.',
      store.qualificationQuestions ? `Perguntas prioritárias da loja:\n${store.qualificationQuestions}` : '',
      store.aiFaq ? `Respostas treinadas e objeções frequentes:\n${store.aiFaq}` : '',
      store.aiRules ? `Instruções adicionais da concessionária:\n${store.aiRules}` : '',
      '',
      'ESTOQUE DISPONÍVEL:',
      stockBlock,
      '',
      'VENDEDORES ATIVOS:',
      sellersBlock,
      '',
      'DADOS ATUAIS DO LEAD:',
      `Nome: ${lead.name} | Interesse: ${lead.interestType} | Modelo: ${lead.vehicleModel || 'não informado'} | Orçamento: ${lead.budget ? `R$ ${lead.budget.toLocaleString('pt-BR')}` : 'não informado'} | Pagamento: ${lead.paymentMethod || 'não informado'} | Troca: ${lead.tradeIn || 'não informado'}`,
    ]
      .filter(Boolean)
      .join('\n');

    const conversationText = messages
      .map((m) => {
        const label = m.sender === 'customer' ? 'Cliente' : m.sender === 'ai' ? store.aiName : 'Vendedor';
        return `${label}: ${m.text}`;
      })
      .join('\n');

    try {
      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `Histórico recente da conversa no WhatsApp:\n${conversationText}\n\nGere a próxima resposta e extraia os dados estruturados do lead.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: sdrResponseJsonSchema,
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: 'A IA não retornou resposta. Tente novamente.' });
        return;
      }

      const parsedResult = sdrOutputSchema.safeParse(JSON.parse(rawOutput));
      if (!parsedResult.success) {
        res.status(502).json({ error: 'A IA retornou um formato inesperado. Tente novamente.' });
        return;
      }
      res.json(parsedResult.data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({
          error: 'Chave de IA não configurada no servidor. Verifique Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        res.status(502).json({
          error: 'Verifique a chave configurada em Settings > Secrets para ativar o SDR de IA.',
        });
        return;
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Limite temporário de uso da IA atingido. Aguarde alguns segundos e tente novamente.',
        });
        return;
      }
      console.error('Erro no endpoint /api/ai/sdr:', msg);
      res.status(500).json({ error: 'Não foi possível gerar a resposta do SDR agora.' });
    }
  });

  // Meta WhatsApp Cloud API Webhook verification (GET)
  app.get('/api/webhooks/whatsapp', (req: Request, res: Response) => {
    const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
    if (!verifyToken) {
      res.status(503).send('WHATSAPP_WEBHOOK_VERIFY_TOKEN não configurado.');
      return;
    }

    const mode = String(req.query['hub.mode'] ?? '');
    const token = String(req.query['hub.verify_token'] ?? '');
    const challenge = String(req.query['hub.challenge'] ?? '');

    if (mode === 'subscribe' && token && safeEqual(token, verifyToken)) {
      res.status(200).send(challenge);
      return;
    }
    res.sendStatus(403);
  });

  // Inbound WhatsApp webhook receiver (Meta Cloud API & Z-API compatible shape)
  app.post('/api/webhooks/whatsapp', (req: Request & { rawBody?: Buffer }, res: Response) => {
    const appSecret = process.env.WHATSAPP_APP_SECRET;
    const zapiWebhookToken = process.env.ZAPI_WEBHOOK_TOKEN;
    if (appSecret) {
      const signature = req.header('x-hub-signature-256') || '';
      const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
      const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(raw).digest('hex');
      if (!signature || !safeEqual(signature, expected)) {
        res.sendStatus(403);
        return;
      }
    } else if (zapiWebhookToken) {
      const provided = String(req.header('x-webhook-token') || req.query.token || '');
      if (!provided || !safeEqual(provided, zapiWebhookToken)) {
        res.sendStatus(403);
        return;
      }
    } else if (isProduction) {
      // Fail closed in production when neither Meta HMAC secret nor Z-API webhook token is configured
      res.status(503).json({
        error: 'Webhook ainda não configurado com segredo de validação no servidor.',
      });
      return;
    }

    try {
      const body = req.body as Record<string, unknown>;
      // Extract Meta Cloud API message IDs if present to prevent duplicate processing
      const entries = Array.isArray(body?.entry) ? body.entry : [];
      let accepted = 0;
      let duplicated = 0;

      for (const entry of entries) {
        const changes = Array.isArray((entry as Record<string, unknown>)?.changes)
          ? ((entry as Record<string, unknown>).changes as Array<Record<string, unknown>>)
          : [];
        for (const change of changes) {
          const value = change?.value as Record<string, unknown> | undefined;
          const msgs = Array.isArray(value?.messages) ? (value!.messages as Array<Record<string, unknown>>) : [];
          for (const m of msgs) {
            const msgId = String(m?.id || '');
            if (msgId && !markMessageSeen(msgId)) {
              duplicated += 1;
              continue;
            }
            accepted += 1;
          }
        }
      }

      // Support Z-API messageId deduplication
      if (typeof body?.messageId === 'string' && body.messageId) {
        if (!markMessageSeen(body.messageId)) {
          res.status(200).json({ status: 'duplicate_ignored' });
          return;
        }
        accepted += 1;
      }

      res.status(200).json({ status: 'received', accepted, duplicated });
    } catch (err) {
      console.error('Erro ao processar webhook WhatsApp:', err);
      res.status(400).json({ error: 'Payload inválido.' });
    }
  });

  // Return JSON 404 for unknown API routes instead of SPA index.html
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Rota de API não encontrada.' });
  });

  // Frontend middleware / static serving
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Venda Veículo rodando na porta ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
