'use client';

import React from 'react';
import { useAtmosphere } from '@/components/AtmosphereProvider';

/**
 * HauntedBat — "From graveyard to rebirth" Section (#journey, Right Side)
 *
 * Uses the existing `/mascot/haunted-bat.gif` (`724x241`, transparent background).
 * Anchored flush to the right viewport edge so the twisted branch visually enters
 * from off-screen right while the bat hangs cleanly in the upper-right margin.
 */
export function HauntedBat() {
  const { prefersReducedMotion, effectsEnabled } = useAtmosphere();

  if (prefersReducedMotion || !effectsEnabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="reposoul-animated-mascot pointer-events-none select-none hidden md:block absolute top-4 lg:top-6 right-0 z-[5] w-[260px] lg:w-[370px] xl:w-[460px] 2xl:w-[520px] translate-x-[4px]"
    >
      {/* Independent ambient orange + deep plum glow behind branch */}
      <div
        className="absolute inset-0 -inset-x-6 -inset-y-4 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 68% 64% at 62% 48%, rgba(255, 112, 0, 0.13) 0%, rgba(50, 21, 47, 0.14) 48%, transparent 76%)',
        }}
      />
      <img
        src="/mascot/haunted-bat.gif"
        alt=""
        aria-hidden="true"
        width={724}
        height={241}
        loading="eager"
        decoding="async"
        draggable={false}
        className="relative w-full h-auto object-contain object-right"
        style={{
          filter:
            'drop-shadow(-6px 12px 18px rgba(8, 8, 10, 0.86)) drop-shadow(0 0 18px rgba(255, 115, 0, 0.14))',
        }}
      />
    </div>
  );
}

