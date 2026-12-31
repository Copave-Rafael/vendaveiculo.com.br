import { useEffect, useState } from 'react';
import { sanitizeImageUrl } from '../lib/format';

interface BrandMarkProps {
  name: string;
  brandColor?: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'emblem';
  surface?: 'light' | 'dark';
}

export function BrandMark({
  name,
  brandColor = '#047857',
  logoUrl,
  size = 'md',
  variant = 'default',
  surface = 'light',
}: BrandMarkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const safeLogo = sanitizeImageUrl(logoUrl);
  const sizeClass =
    size === 'sm' ? 'w-8 h-8 text-[11px]' : size === 'lg' ? 'w-11 h-11 text-base' : 'w-9 h-9 text-xs';
  const radiusClass = size === 'sm' ? 'rounded-lg' : size === 'lg' ? 'rounded-xl' : 'rounded-lg';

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

  // Bespoke aerodynamic twin-route VV emblem for Venda Veículo platform identity
  const isPlatformEmblem =
    variant === 'emblem' ||
    name.trim().toLowerCase() === 'venda veículo' ||
    name.trim().toLowerCase() === 'venda veiculo';

  if (isPlatformEmblem) {
    const isDarkSurface = surface === 'dark';
    return (
      <div
        className={`${sizeClass} ${radiusClass} flex items-center justify-center shrink-0 ${
          isDarkSurface
            ? 'bg-[#10171D] ring-1 ring-white/15'
            : 'bg-[#090E12] ring-1 ring-black/10'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="w-[74%] h-[74%]">
          {/* Left momentum facet — white */}
          <path d="M5.5 10L14.3 27L18.2 19.6L13.2 10H5.5Z" fill="#FFFFFF" />
          {/* Right precision chevron — Performance Emerald */}
          <path d="M22.2 10L17.9 18.4L20.6 23.6L30.5 10H22.2Z" fill="#10B981" />
          {/* Lower apex notch for razor symmetry */}
          <path d="M14.3 27L17.4 27L20.6 23.6L18.2 19.6L14.3 27Z" fill="#34D399" fillOpacity="0.88" />
        </svg>
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: brandColor || '#047857' }}
      className={`${sizeClass} ${radiusClass} text-white font-display font-bold tracking-tight flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {initials || 'VV'}
    </div>
  );
}
