import { useEffect, useState } from 'react';
import { sanitizeImageUrl } from '../lib/format';

interface BrandMarkProps {
  name: string;
  brandColor?: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'emblem';
}

export function BrandMark({
  name,
  brandColor = '#E6392A',
  logoUrl,
  size = 'md',
  variant = 'default',
}: BrandMarkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const safeLogo = sanitizeImageUrl(logoUrl);
  const sizeClass =
    size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-11 h-11 text-base' : 'w-9 h-9 text-xs';
  const radiusClass = size === 'sm' ? 'rounded-md' : size === 'lg' ? 'rounded-xl' : 'rounded-lg';

  const initials = (name || 'VV')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (safeLogo && !imgFailed) {
    return (
      <img
        src={safeLogo}
        alt={`Logo ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${radiusClass} object-cover border border-slate-200/80 bg-white shrink-0`}
      />
    );
  }

  // Bespoke interlocking V-chevron geometric mark for Venda Veículo platform emblem
  const isPlatformEmblem =
    variant === 'emblem' ||
    name.trim().toLowerCase() === 'venda veículo' ||
    name.trim().toLowerCase() === 'venda veiculo';

  if (isPlatformEmblem) {
    return (
      <div
        style={{ backgroundColor: brandColor || '#E6392A' }}
        className={`${sizeClass} ${radiusClass} text-white flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" fill="none" className="w-[62%] h-[62%]">
          <path
            d="M4.5 7.5L13 24.5L16.2 18.2L10.9 7.5H4.5Z"
            fill="currentColor"
          />
          <path
            d="M16.4 7.5L21.1 16.9L25.6 7.5H28.5L19.4 25.5L16.2 19.1L13.1 7.5H16.4Z"
            fill="currentColor"
            fillOpacity="0.92"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: brandColor || '#E6392A' }}
      className={`${sizeClass} ${radiusClass} text-white font-display font-bold tracking-tight flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {initials || 'VV'}
    </div>
  );
}
