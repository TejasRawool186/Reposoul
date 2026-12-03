'use client';

import React from 'react';
import { useAtmosphere } from '@/components/AtmosphereProvider';

/**
 * HauntedJack — Bottom-Right Graveyard / Footer Accent
 *
 * Uses the existing `/mascot/haunted-jack.gif` (`512x341`, transparent background).
 * Anchored flush to the bottom-right edge with a subtle upward mask gradient so
 * the graveyard earth emerges seamlessly from beneath the dark viewport floor.
 */
export function HauntedJack() {
  const { prefersReducedMotion, effectsEnabled } = useAtmosphere();

  if (prefersReducedMotion || !effectsEnabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="reposoul-animated-mascot pointer-events-none select-none hidden sm:block absolute bottom-0 right-0 z-[4] w-[220px] md:w-[290px] lg:w-[360px] xl:w-[430px] 2xl:w-[480px] translate-y-[5%]"
    >
      {/* Independent ember glow + plum/black ground shadow */}
      <div
        className="absolute inset-0 -inset-x-6 -inset-y-6 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 72% 65% at 54% 58%, rgba(255, 112, 0, 0.12) 0%, rgba(50, 21, 47, 0.20) 48%, transparent 76%)',
        }}
      />
      <div
        className="relative w-full"
        style={{
          WebkitMaskImage:
            'linear-gradient(to top, transparent 0%, rgba(0, 0, 0, 0.85) 14%, black 28%, black 100%)',
          maskImage:
            'linear-gradient(to top, transparent 0%, rgba(0, 0, 0, 0.85) 14%, black 28%, black 100%)',
        }}
      >
        <img
          src="/mascot/haunted-jack.gif"
          alt=""
          aria-hidden="true"
          width={512}
          height={341}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="w-full h-auto object-contain object-bottom"
          style={{
            filter:
              'drop-shadow(-6px 10px 22px rgba(8, 8, 10, 0.92)) drop-shadow(0 0 18px rgba(255, 115, 0, 0.14))',
          }}
        />
      </div>
    </div>
  );
}

