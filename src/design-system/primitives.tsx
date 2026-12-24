import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function EkasaLotusMark({
  size = 24,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="16" cy="16" r="14.5" stroke="currentColor" strokeWidth="1.25" strokeOpacity="0.65" />
      <path d="M16 6.5C13.7 11.2 13.7 15.8 16 20.5C18.3 15.8 18.3 11.2 16 6.5Z" fill="currentColor" />
      <path
        d="M16 20.5C11.8 18.2 9 15 8 11.8C11.7 12.5 14.3 15.2 16 20.5Z"
        fill="currentColor"
        fillOpacity="0.72"
      />
      <path
        d="M16 20.5C20.2 18.2 23 15 24 11.8C20.3 12.5 17.7 15.2 16 20.5Z"
        fill="currentColor"
        fillOpacity="0.72"
      />
      <path d="M10.5 23.5H21.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
}

export function EkasaOrnamentDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`ek-ornament-line ${className}`} aria-hidden="true">
      <EkasaLotusMark size={16} className="text-[var(--ek-gold)] shrink-0" />
    </div>
  );
}

type EkButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

interface EkButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: EkButtonVariant;
  size?: 'sm' | 'md';
}

export function EkButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: EkButtonProps) {
  const sizeClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const variantClass: Record<EkButtonVariant, string> = {
    primary:
      'bg-[var(--ek-primary)] text-[var(--ek-primary-ink)] border border-[var(--ek-primary)] shadow-xs hover:bg-[var(--ek-primary-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ek-primary)]',
    accent:
      'bg-[var(--ek-gold)] text-[var(--ek-accent-ink)] border border-[var(--ek-gold)] shadow-xs hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ek-primary)]',
    secondary:
      'bg-[var(--ek-surface)] text-[var(--ek-charcoal)] border border-[var(--ek-border-strong)] hover:bg-[var(--ek-cream)]',
    ghost:
      'bg-transparent text-[var(--ek-primary)] border border-transparent hover:bg-[var(--ek-primary-soft)]',
    danger:
      'bg-[var(--ek-error)] text-white border border-[var(--ek-error)] hover:brightness-90',
  };

  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold rounded-[var(--ek-radius-sm)] transition-all whitespace-nowrap shrink-0 disabled:opacity-50 ${sizeClass} ${variantClass[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function EkCard({
  highlight = false,
  className = '',
  children,
}: {
  highlight?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`${highlight ? 'ek-card-highlight' : 'ek-card'} p-5 ${className}`}>
      {children}
    </div>
  );
}

export type EkStatusTone = 'success' | 'warning' | 'error' | 'info' | 'accent';

export function EkStatusBadge({
  tone,
  children,
}: {
  tone: EkStatusTone;
  children: ReactNode;
}) {
  const toneClass: Record<EkStatusTone, string> = {
    success: 'bg-[var(--ek-success-bg)] text-[var(--ek-success)] border border-[var(--ek-success)]/20',
    warning: 'bg-[var(--ek-warning-bg)] text-[var(--ek-warning)] border border-[var(--ek-warning)]/25',
    error: 'bg-[var(--ek-error-bg)] text-[var(--ek-error)] border border-[var(--ek-error)]/25',
    info: 'bg-[var(--ek-info-bg)] text-[var(--ek-info)] border border-[var(--ek-primary)]/20',
    accent: 'bg-[var(--ek-gold-soft)] text-[var(--ek-gold-ink)] border border-[var(--ek-gold-border)]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${toneClass[tone]}`}
    >
      {children}
    </span>
  );
}
