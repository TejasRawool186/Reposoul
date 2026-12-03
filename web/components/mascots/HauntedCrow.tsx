'use client';

import React from 'react';
import { useAtmosphere } from '@/components/AtmosphereProvider';

/**
 * HauntedCrow — "Serious tooling, haunted identity" Section (Left Side)
 *
 * Uses the existing `/mascot/haunted-crow.gif` (`592x300`, transparent background).
 * Anchored flush to the left viewport edge so the dead tree branch extends inward
 * from off-screen left with restrained ember edge lighting and plum shadows.
 */
export function HauntedCrow() {
  const { prefersReducedMotion, effectsEnabled } = useAtmosphere();

  if (prefersReducedMotion || !effectsEnabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="reposoul-animated-mascot pointer-events-none select-none hidden md:block absolute top-6 lg:top-8 left-0 z-[2] w-[210px] lg:w-[290px] xl:w-[360px] 2xl:w-[410px] -translate-x-[6px]"
    >
      {/* Independent ambient lighting layer behind crow & branch */}
      <div
        className="absolute inset-0 -inset-x-4 -inset-y-4 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 70% 66% at 36% 48%, rgba(255, 112, 0, 0.12) 0%, rgba(29, 11, 28, 0.22) 48%, transparent 75%)',
        }}
      />
      <img
        src="/mascot/haunted-crow.gif"
        alt=""
        aria-hidden="true"
        width={592}
        height={300}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="relative w-full h-auto object-contain object-left"
        style={{
          filter:
            'drop-shadow(8px 14px 20px rgba(8, 8, 10, 0.88)) drop-shadow(0 0 15px rgba(255, 115, 0, 0.12))',
        }}
      />
    </div>
  );
}

