import { useState } from 'react';
import { getUniversityVisual } from '../lib/universityAssets';

interface UniversityCrestProps {
  codeOrName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UniversityCrestProps['size']>, string> = {
  xs: 'w-6 h-6 p-0.5 rounded-md',
  sm: 'w-8 h-8 p-1 rounded-lg',
  md: 'w-11 h-11 p-1 rounded-xl',
  lg: 'w-14 h-14 p-1.5 rounded-xl',
};

const TEXT_FALLBACK_CLASSES: Record<NonNullable<UniversityCrestProps['size']>, string> = {
  xs: 'text-[9px]',
  sm: 'text-[10px]',
  md: 'text-xs',
  lg: 'text-sm',
};

export function UniversityCrest({ codeOrName, size = 'md', className = '' }: UniversityCrestProps) {
  const visual = getUniversityVisual(codeOrName);
  const [imgError, setImgError] = useState(false);

  const sizeCls = SIZE_CLASSES[size];
  const textCls = TEXT_FALLBACK_CLASSES[size];

  if (!visual.logoUrl || imgError) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 select-none bg-navy-900 text-gold-400 font-mono font-bold border border-gold-400/50 shadow-xs ${sizeCls} ${textCls} ${className}`}
        title={`${visual.code} — ${visual.nameEn}`}
        aria-label={`${visual.nameEn} emblem`}
      >
        {visual.code}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none bg-white border border-slate-200/90 shadow-xs overflow-hidden ${sizeCls} ${className}`}
      title={`${visual.code} — ${visual.nameEn}`}
    >
      <img
        src={visual.logoUrl}
        alt={`${visual.nameEn} official logo`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgError(true)}
        className="w-full h-full object-contain"
      />
    </span>
  );
}
