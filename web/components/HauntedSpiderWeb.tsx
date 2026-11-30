'use client';

import React from 'react';
import { useAtmosphere } from '@/components/AtmosphereProvider';

export type SpiderWebPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'side-left'
  | 'side-right';

export type SpiderWebSize = 'small' | 'medium' | 'large';

export interface HauntedSpiderWebProps {
  position: SpiderWebPosition;
  opacity?: number;
  size?: SpiderWebSize;
  rotation?: number;
  className?: string;
  animated?: boolean;
  /** Hide below specific responsive breakpoint so narrow viewports remain uncluttered */
  desktopOnly?: boolean;
  hideOnMobile?: boolean;
}

const DEFAULT_OPACITIES: Record<SpiderWebPosition, number> = {
  'top-left': 0.13,
  'top-right': 0.12,
  'bottom-left': 0.10,
  'bottom-right': 0.12,
  'side-left': 0.07,
  'side-right': 0.07,
};

const SIZE_WIDTHS: Record<SpiderWebSize, string> = {
  small: 'clamp(165px, 19vw, 260px)',
  medium: 'clamp(205px, 26vw, 355px)',
  large: 'clamp(245px, 33vw, 470px)',
};

function getAnchorStyle(position: SpiderWebPosition, rotation: number): React.CSSProperties {
  const rot = rotation ? ` rotate(${rotation}deg)` : '';
  switch (position) {
    case 'top-left':
      return {
        top: 0,
        left: 0,
        transform: `translate(-30%, -22%)${rot}`,
      };
    case 'top-right':
      return {
        top: 0,
        right: 0,
        transform: `translate(30%, -22%) scaleX(-1)${rot}`,
      };
    case 'bottom-left':
      return {
        bottom: 0,
        left: 0,
        transform: `translate(-36%, 36%) scaleY(-1)${rot}`,
      };
    case 'bottom-right':
      return {
        bottom: 0,
        right: 0,
        transform: `translate(36%, 36%) scale(-1, -1)${rot}`,
      };
    case 'side-left':
      return {
        top: '46%',
        left: 0,
        transform: `translate(-42%, -50%) rotate(${rotation - 10}deg)`,
      };
    case 'side-right':
      return {
        top: '52%',
        right: 0,
        transform: `translate(42%, -50%) scaleX(-1) rotate(${rotation - 10}deg)`,
      };
  }
}

/**
 * Reusable decorative spider-web backed by `/mascot/haunted-spiderweb.gif` (724x241, 9 frames).
 *
 * - Strictly non-interactive (`pointer-events: none`, `aria-hidden="true"`, empty `alt`).
 * - Swaps cleanly to static frame-0 PNG when `animated={false}` or `prefersReducedMotion` is true.
 * - Tucked seamlessly into corners/edges so radial silk spokes emerge from margins without crowding text.
 */
export function HauntedSpiderWeb({
  position,
  opacity,
  size = 'medium',
  rotation = 0,
  className = '',
  animated = true,
  desktopOnly = false,
  hideOnMobile = false,
}: HauntedSpiderWebProps) {
  const { prefersReducedMotion, preset, effectsEnabled } = useAtmosphere();

  if (!effectsEnabled || preset === 'calm') {
    return null;
  }

  const baseOpacity = opacity ?? DEFAULT_OPACITIES[position];
  const nightmareBoost = preset === 'nightmare' ? 1.15 : 1;
  const effectiveOpacity = Math.min(0.16, Number((baseOpacity * nightmareBoost).toFixed(3)));
  const finalOpacity = prefersReducedMotion ? Number((effectiveOpacity * 0.72).toFixed(3)) : effectiveOpacity;

  const isTop = position === 'top-left' || position === 'top-right';
  const shouldAnimate = animated && !prefersReducedMotion;
  const src = shouldAnimate ? '/mascot/haunted-spiderweb.gif' : '/mascot/static/haunted-spiderweb.png';

  const visibilityClass = desktopOnly
    ? 'hidden lg:block'
    : hideOnMobile
      ? 'hidden sm:block'
      : '';

  return (
    <div
      aria-hidden="true"
      data-decoration="spiderweb"
      data-position={position}
      className={`haunted-decoration ${visibilityClass} ${className}`}
      style={
        {
          width: SIZE_WIDTHS[size],
          aspectRatio: '724 / 241',
          '--web-opacity': finalOpacity,
          ...getAnchorStyle(position, rotation),
        } as React.CSSProperties
      }
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={724}
        height={241}
        loading={isTop ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        className="w-full h-full object-contain select-none"
      />
    </div>
  );
}
