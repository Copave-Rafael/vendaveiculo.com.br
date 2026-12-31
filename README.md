# Venda Veículo — Guia de Build e Deploy (Node.js / Hostinger)

Aplicação full-stack multi-concessionárias com atendimento SDR por IA, funil Kanban, estoque e agenda.

## Arquitetura real

- **Front-end:** React 19 + Vite 8 + Tailwind CSS 4 (`src/` → compilado em `dist/`)
- **Back-end:** Node.js + Express 4 (`server.ts` → compilado em `server.js` via `esbuild`)
- **Autenticação:** Google Sign-In via **Firebase Authentication** (sem login por senha própria)
- **Banco de dados:** **Firebase Firestore** (regras de acesso em `firestore.rules`)
- **IA:** Chamadas ao Gemini feitas exclusivamente no servidor via `POST /api/ai/sdr`
- **Sem MySQL e sem Firebase Admin SDK:** o servidor valida tokens Firebase com assinatura pública RS256 e consulta permissões diretamente com o token do usuário autenticado.

## Requisitos

- **Node.js:** `>= 20.0.0` (recomendado **Node 20** ou **Node 22**)
- **Gerenciador de pacotes:** `npm` (ou `bun`, pois há `bun.lock`)

## Comandos

| Etapa | Comando | Resultado |
| --- | --- | --- |
| Instalar dependências | `npm install` *(ou `bun install`)* | Instala pacotes de `package.json` |
| Desenvolvimento | `npm run dev` | Roda `tsx server.ts` com Vite em middleware na porta `3000` |
| Build de produção | `npm run build` | Gera `dist/` (front-end) e `server.js` (back-end Express) |
| Iniciar produção | `npm start` | Executa `node server.js`, servindo `/api/*` e `dist/` |
| Checagem TypeScript | `npm run lint` | Executa `tsc --noEmit` |

> **Observação para hosts Node.js:** o ponto de entrada fonte do servidor é `server.ts`. Após `npm run build`, o arquivo executável de entrada em produção é `server.js` (com `express()` e `app.listen(PORT, '0.0.0.0')`).
> Mantenha `firebase-applet-config.json` na raiz do projeto (contém apenas os identificadores públicos do projeto Firebase, sem senhas ou chaves privadas do servidor).

## Variáveis de ambiente (produção)

Configure apenas no painel da hospedagem (nunca envie `.env` ao repositório):

### Obrigatórias
- `NODE_ENV=production`
- `GEMINI_API_KEY=<sua_chave_gemini>`
- `APP_URL=https://vendaveiculo.nossacidade.com`

### Opcionais (ativar depois quando conectar WhatsApp real)
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`
- `WHATSAPP_APP_SECRET`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `ZAPI_INSTANCE_ID`
- `ZAPI_TOKEN`
- `ZAPI_WEBHOOK_TOKEN`

Consulte `.env.example` para a lista completa.

## Rotas principais do servidor Express (`server.ts` / `server.js`)

- `GET /api/health` — status de saúde do serviço (`{"ok":true,"env":"production"}`)
- `GET /api/whatsapp/status` — indica se integrações de WhatsApp e Gemini estão configuradas (não expõe valores)
- `POST /api/ai/sdr` — atendimento SDR IA (exige token Firebase válido, e-mail verificado, vínculo ativo na loja ou admin geral, e aplica limite de 25 req/min)
- `GET /api/webhooks/whatsapp` — verificação do webhook da Meta Cloud API
- `POST /api/webhooks/whatsapp` — recebimento de webhooks Meta / Z-API (fechado em produção sem segredo configurado)
- `*` — entrega o front-end SPA compilado em `dist/`

## Checklist de deploy na Hostinger

1. Configure o subdomínio (`vendaveiculo.nossacidade.com`) como **Aplicação Web Node.js independente** (fora do WordPress).
2. Conecte este repositório GitHub com:
   - **Node.js:** `20` ou `22`
   - **Install:** `npm install` *(com `devDependencies` disponíveis durante o build, pois `esbuild` é usado no `npm run build`)*
   - **Build:** `npm run build`
   - **Start:** `npm start`
   - **Entry file:** `server.js`
3. Adicione as variáveis obrigatórias (`NODE_ENV`, `GEMINI_API_KEY`, `APP_URL`) nas variáveis privadas do hPanel.
4. Ative SSL/HTTPS forçado para `https://vendaveiculo.nossacidade.com`.
5. No **Firebase Console** (`Authentication → Settings → Authorized domains → Add domain`), adicione `vendaveiculo.nossacidade.com` para liberar o Login com Google.
6. Valide o deploy acessando `https://vendaveiculo.nossacidade.com/api/health`.
