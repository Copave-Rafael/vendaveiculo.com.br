import {
  BRAND_COLOR_PRESETS,
  DEFAULT_AI_FAQ,
  DEFAULT_STORE_SETTINGS,
  FIELD_LIMITS,
  normalizeAccessEmail,
  type AiTone,
  type ChannelDepartment,
  type ConnectionState,
  type Dealership,
  type MemberRole,
  type Seller,
  type SellerSpecialty,
  type WhatsAppChannel,
  type WhatsAppProvider,
} from '../types/crm';
import { sanitizeImageUrl } from './format';

export const DATABASE_BACKUP_VERSION = 1;

export interface PortableDealership {
  legacyKey: string;
  name: string;
  brandColor: string;
  logoUrl: string;
  address: string;
  businessHours: string;
  phone: string;
  active: boolean;
  aiName: string;
  aiTone: AiTone;
  aiRules: string;
  aiFaq: string;
  qualificationQuestions: string;
  roundRobinIndex: number;
  sellersCanViewAllLeads: boolean;
}

export interface PortableSeller {
  dealershipLegacyKey: string;
  name: string;
  email: string;
  memberRole: MemberRole;
  phone: string;
  specialty: SellerSpecialty;
  workHours: string;
  active: boolean;
  leadCount: number;
}

export interface PortableChannel {
  dealershipLegacyKey: string;
  label: string;
  phoneNumber: string;
  provider: WhatsAppProvider;
  department: ChannelDepartment;
  connectionState: ConnectionState;
  aiEnabled: boolean;
  active: boolean;
  notes: string;
}

export interface DatabaseBackupPayload {
  version: number;
  exportedAt: string;
  sourceProjectId: string;
  dealerships: PortableDealership[];
  sellers: PortableSeller[];
  whatsappChannels: PortableChannel[];
}

export function buildDatabaseBackupPayload(
  dealerships: Dealership[],
  sellers: Seller[],
  channels: WhatsAppChannel[],
  sourceProjectId: string
): DatabaseBackupPayload {
  const dealerIds = new Set(dealerships.map((d) => d.id));
  return {
    version: DATABASE_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    sourceProjectId: sourceProjectId || 'venda-veiculo',
    dealerships: dealerships.map((d) => ({
      legacyKey: d.id,
      name: d.name,
      brandColor: d.brandColor || BRAND_COLOR_PRESETS[0].hex,
      logoUrl: sanitizeImageUrl(d.logoUrl) || '',
      address: d.address || '',
      businessHours: d.businessHours || '',
      phone: d.phone || '',
      active: Boolean(d.active),
      aiName: d.aiName || 'Lia',
      aiTone: d.aiTone || 'consultivo',
      aiRules: d.aiRules || '',
      aiFaq: d.aiFaq || '',
      qualificationQuestions: d.qualificationQuestions || '',
      roundRobinIndex: Number.isFinite(d.roundRobinIndex) ? Math.max(0, Math.round(d.roundRobinIndex)) : 0,
      sellersCanViewAllLeads: d.sellersCanViewAllLeads !== false,
    })),
    sellers: sellers
      .filter((s) => !s.dealershipId || dealerIds.has(s.dealershipId))
      .map((s) => ({
        dealershipLegacyKey: s.dealershipId || '',
        name: s.name,
        email: normalizeAccessEmail(s.email),
        memberRole: s.memberRole || 'vendedor',
        phone: s.phone || '',
        specialty: s.specialty || 'ambos',
        workHours: s.workHours || '',
        active: Boolean(s.active),
        leadCount: Number.isFinite(s.leadCount) ? Math.max(0, Math.round(s.leadCount)) : 0,
      })),
    whatsappChannels: channels
      .filter((c) => !c.dealershipId || dealerIds.has(c.dealershipId))
      .map((c) => ({
        dealershipLegacyKey: c.dealershipId || '',
        label: c.label,
        phoneNumber: c.phoneNumber,
        provider: c.provider || 'meta',
        department: c.department || 'geral',
        connectionState: c.connectionState || 'nao_configurado',
        aiEnabled: Boolean(c.aiEnabled),
        active: Boolean(c.active),
        notes: c.notes || '',
      })),
  };
}

export function downloadBackupJson(payload: DatabaseBackupPayload, filename: string): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const VALID_AI_TONES: AiTone[] = ['consultivo', 'direto', 'cordial'];
const VALID_MEMBER_ROLES: MemberRole[] = ['coordenador', 'gerente', 'vendedor'];
const VALID_SPECIALTIES: SellerSpecialty[] = ['novo', 'seminovo', 'ambos'];
const VALID_PROVIDERS: WhatsAppProvider[] = ['meta', 'zapi', 'evolution'];
const VALID_DEPARTMENTS: ChannelDepartment[] = ['geral', 'novo', 'seminovo'];
const VALID_STATES: ConnectionState[] = ['nao_configurado', 'aguardando_token', 'ativo'];

function asStr(value: unknown, max: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, max);
}

function asNonNegInt(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(1000000, Math.round(num));
}

export function parseAndValidateBackupJson(rawText: string): DatabaseBackupPayload {
  if (rawText.length > 8 * 1024 * 1024) {
    throw new Error('O arquivo de backup é muito grande (máximo 8 MB).');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Arquivo JSON inválido. Use um backup exportado por este painel.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Estrutura de backup inválida.');
  }

  const obj = parsed as Record<string, unknown>;
  const rawDealers = Array.isArray(obj.dealerships) ? obj.dealerships : [];
  const rawSellers = Array.isArray(obj.sellers) ? obj.sellers : [];
  const rawChannels = Array.isArray(obj.whatsappChannels) ? obj.whatsappChannels : [];

  if (rawDealers.length === 0 && rawSellers.length === 0 && rawChannels.length === 0) {
    throw new Error('O arquivo não contém concessionárias, equipes ou canais para importar.');
  }
  if (rawDealers.length > 50 || rawSellers.length > 300 || rawChannels.length > 100) {
    throw new Error('O backup excede o limite seguro por importação.');
  }

  const dealerships: PortableDealership[] = [];
  for (const item of rawDealers) {
    if (!item || typeof item !== 'object') continue;
    const d = item as Record<string, unknown>;
    const name = asStr(d.name, 120);
    if (!name) continue;
    const brandColorRaw = asStr(d.brandColor, 20, BRAND_COLOR_PRESETS[0].hex);
    const brandColor = brandColorRaw.length >= 4 ? brandColorRaw : BRAND_COLOR_PRESETS[0].hex;
    const aiToneRaw = d.aiTone as AiTone;
    dealerships.push({
      legacyKey: asStr(d.legacyKey, 128, name),
      name,
      brandColor,
      logoUrl: sanitizeImageUrl(typeof d.logoUrl === 'string' ? d.logoUrl : '') || '',
      address: asStr(d.address, 240),
      businessHours: asStr(d.businessHours, 160),
      phone: asStr(d.phone, 30),
      active: typeof d.active === 'boolean' ? d.active : true,
      aiName: asStr(d.aiName, 60, 'Lia') || 'Lia',
      aiTone: VALID_AI_TONES.includes(aiToneRaw) ? aiToneRaw : 'consultivo',
      aiRules: asStr(d.aiRules, FIELD_LIMITS.aiRules, DEFAULT_STORE_SETTINGS.aiRules),
      aiFaq: asStr(d.aiFaq, FIELD_LIMITS.aiFaq, DEFAULT_AI_FAQ),
      qualificationQuestions: asStr(
        d.qualificationQuestions,
        FIELD_LIMITS.qualificationQuestions,
        DEFAULT_STORE_SETTINGS.qualificationQuestions
      ),
      roundRobinIndex: asNonNegInt(d.roundRobinIndex),
      sellersCanViewAllLeads: typeof d.sellersCanViewAllLeads === 'boolean' ? d.sellersCanViewAllLeads : true,
    });
  }

  const sellers: PortableSeller[] = [];
  for (const item of rawSellers) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const name = asStr(s.name, 100);
    if (!name) continue;
    const roleRaw = s.memberRole as MemberRole;
    const specRaw = s.specialty as SellerSpecialty;
    sellers.push({
      dealershipLegacyKey: asStr(s.dealershipLegacyKey, 128),
      name,
      email: normalizeAccessEmail(asStr(s.email, 200)),
      memberRole: VALID_MEMBER_ROLES.includes(roleRaw) ? roleRaw : 'vendedor',
      phone: asStr(s.phone, 30),
      specialty: VALID_SPECIALTIES.includes(specRaw) ? specRaw : 'ambos',
      workHours: asStr(s.workHours, 100),
      active: typeof s.active === 'boolean' ? s.active : true,
      leadCount: asNonNegInt(s.leadCount),
    });
  }

  const whatsappChannels: PortableChannel[] = [];
  for (const item of rawChannels) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const label = asStr(c.label, 80);
    const phoneNumber = asStr(c.phoneNumber, 30);
    if (!label || phoneNumber.length < 4) continue;
    const provRaw = c.provider as WhatsAppProvider;
    const deptRaw = c.department as ChannelDepartment;
    const stateRaw = c.connectionState as ConnectionState;
    whatsappChannels.push({
      dealershipLegacyKey: asStr(c.dealershipLegacyKey, 128),
      label,
      phoneNumber,
      provider: VALID_PROVIDERS.includes(provRaw) ? provRaw : 'meta',
      department: VALID_DEPARTMENTS.includes(deptRaw) ? deptRaw : 'geral',
      connectionState: VALID_STATES.includes(stateRaw) ? stateRaw : 'nao_configurado',
      aiEnabled: typeof c.aiEnabled === 'boolean' ? c.aiEnabled : true,
      active: typeof c.active === 'boolean' ? c.active : true,
      notes: asStr(c.notes, 300),
    });
  }

  if (dealerships.length === 0 && sellers.length === 0 && whatsappChannels.length === 0) {
    throw new Error('Nenhum registro válido encontrado no arquivo de backup.');
  }

  return {
    version: DATABASE_BACKUP_VERSION,
    exportedAt: asStr(obj.exportedAt, 40, new Date().toISOString()),
    sourceProjectId: asStr(obj.sourceProjectId, 120, 'backup-externo'),
    dealerships,
    sellers,
    whatsappChannels,
  };
}
