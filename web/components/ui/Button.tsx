'use client';

import React from 'react';
import { triggerHaptic } from '@/lib/haptics';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: React.ReactNode;
}

const variantClasses: Record<Variant, string> = {
  primary:   'bg-primary hover:bg-primary-hover text-[#09090B] font-semibold shadow-glow-sm',
  secondary: 'bg-elevated hover:bg-border border border-border text-text-primary font-medium',
  ghost:     'hover:bg-elevated text-text-secondary hover:text-text-primary font-medium',
  danger:    'bg-error/15 hover:bg-error/25 border border-error/40 text-error font-medium',
};

const sizeClasses: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs sm:text-sm rounded-md min-h-[36px]',
  md: 'px-4 py-2 text-sm rounded-lg min-h-[42px]',
  lg: 'px-6 py-3 text-base rounded-lg min-h-[46px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  className = '',
  onClick,
  ...props
}: ButtonProps) {
  function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    if (!disabled && !loading) {
      triggerHaptic('tap');
    }
    onClick?.(e);
  }

  return (
    <button
      disabled={disabled || loading}
      onClick={handleClick}
      className={`tactile-btn inline-flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading && (
        <svg className="animate-spin h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
        </svg>
      )}
      {children}
    </button>
  );
}
