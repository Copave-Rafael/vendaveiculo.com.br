import type { Timestamp } from 'firebase/firestore';

export function formatCurrency(value?: number): string {
  if (!value || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(value?: number): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '0';
  return new Intl.NumberFormat('pt-BR').format(value);
}

export function formatDateShort(dateStr?: string): string {
  if (!dateStr) return '—';
  const [year, month, day] = dateStr.split('-');
  if (!year || !month || !day) return dateStr;
  return `${day}/${month}/${year}`;
}

export function formatTimestampTime(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  const d = ts.toDate();
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function formatTimestampDate(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  const d = ts.toDate();
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function trimTo(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export const MAX_LOGO_DATA_URI_LENGTH = 120000;

export function sanitizeImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  if (
    trimmed.length <= MAX_LOGO_DATA_URI_LENGTH &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function compressLogoFile(file: File): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Envie uma imagem PNG, JPG ou WebP.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('A imagem deve ter no máximo 5 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
    element.src = dataUrl;
  });

  const encode = (
    maxSize: number,
    quality: number,
    mime: 'image/webp' | 'image/png' | 'image/jpeg'
  ): string => {
    const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Seu navegador não suporta otimização de imagem.');
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL(mime, quality);
  };

  let result = encode(160, 0.85, 'image/webp');
  if (!result.startsWith('data:image/webp;base64,')) {
    result = encode(128, 0.85, 'image/png');
  }
  if (result.length > MAX_LOGO_DATA_URI_LENGTH) {
    result = encode(120, 0.72, 'image/webp');
  }
  if (result.length > MAX_LOGO_DATA_URI_LENGTH) {
    result = encode(96, 0.65, 'image/jpeg');
  }
  if (result.length > MAX_LOGO_DATA_URI_LENGTH || !sanitizeImageUrl(result)) {
    throw new Error('A logo ficou grande demais mesmo otimizada. Use uma imagem mais simples.');
  }
  return result;
}
