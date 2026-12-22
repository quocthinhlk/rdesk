import { cn } from '@rdesk/ui';
import { useId } from 'react';
import { t } from '../strings/index.ts';

/** The chip from the favicon. */
export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-8', className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6B93FF" />
          <stop offset="1" stopColor="#3A5FE0" />
        </linearGradient>
      </defs>
      <path
        d="M11 2v5M16 2v5M21 2v5M11 25v5M16 25v5M21 25v5M2 11h5M2 16h5M2 21h5M25 11h5M25 16h5M25 21h5"
        stroke="#4F7CFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="6" y="6" width="20" height="20" rx="4" fill={`url(#${id})`} />
      <rect x="11.5" y="11.5" width="9" height="9" rx="1.5" fill="none" stroke="#fff" strokeWidth="2" />
      <circle cx="16" cy="16" r="1.6" fill="#fff" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className="size-7" />
      <span className="text-[17px] font-semibold tracking-tight text-white">{t.landing.brand}</span>
    </span>
  );
}
