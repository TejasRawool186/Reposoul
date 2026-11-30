'use client';

import React from 'react';
import { MASCOT_MANIFEST, type SoulState } from '@/lib/mascot-manifest';
import { useAtmosphere } from './AtmosphereProvider';

export type { SoulState };

export interface SoulMascotProps {
  state: SoulState;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'hero';
  message?: string;
  animated?: boolean;
  priority?: boolean;
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<SoulMascotProps['size']>, string> = {
  xs:   'w-8 h-8',
  sm:   'w-12 h-12',
  md:   'w-20 h-20',
  lg:   'w-28 h-28',
  hero: 'w-40 h-40 sm:w-52 sm:h-52',
};

/**
 * SoulMascot
 *
 * Renders the REPOSOUL character corresponding to actual application state.
 * - Resolves assets exclusively via MASCOT_MANIFEST.
 * - Falls back to frame-0 transparent PNG when reduced-motion or animated={false}.
 * - Declares explicit intrinsic dimensions and aspect-square container to prevent CLS.
 */
export function SoulMascot({
  state,
  size = 'md',
  message,
  animated = true,
  priority = false,
  className = '',
  label,
}: SoulMascotProps) {
  const { prefersReducedMotion } = useAtmosphere();
  const entry = MASCOT_MANIFEST[state] ?? MASCOT_MANIFEST.idle;
  const shouldAnimate = animated && !prefersReducedMotion;
  const src = shouldAnimate ? entry.gif : entry.staticSrc;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div
        className={`relative shrink-0 aspect-square select-none ${SIZE_CLASSES[size]} ${
          shouldAnimate && size !== 'xs' ? 'animate-soul-bob' : ''
        }`}
        style={{
          filter: `drop-shadow(0 0 ${size === 'hero' ? '22px' : '10px'} ${entry.glow})`,
        }}
      >
        <img
          src={src}
          alt={label ? `${entry.name}: ${label}` : entry.alt}
          width={entry.width}
          height={entry.height}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          className="w-full h-full object-contain pointer-events-none"
        />
      </div>

      {message && (
        <div className="min-w-0 text-left">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-text-muted">
            {label ?? entry.name}
          </p>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mt-0.5">
            {message}
          </p>
        </div>
      )}
    </div>
  );
}

