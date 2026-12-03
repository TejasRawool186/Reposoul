'use client';

import React, { useEffect, useState } from 'react';
import { useAtmosphere } from '@/components/AtmosphereProvider';

interface PumpkinZone {
  id:             string;
  side:           'left' | 'right';
  minSize:        number;
  maxSize:        number;
  tierCls:        string;
  topPx?:         number;
  bottomPx?:      number;
  baseEdgePct:    number;
  jitterEdgePct:  number;
  jitterYPx:      number;
}

interface ComputedPumpkin {
  id:      string;
  sizePx:  number;
  tierCls: string;
  style:   React.CSSProperties;
  glow:    number;
}

/**
 * Curated empty-margin landing zones across BOTH left and right sides,
 * steering clear of:
 *   - HauntedBat (`#journey` top-right ~800-1020px)
 *   - HauntedCrow (`#features` top-left ~2220-2480px)
 *   - HauntedJack (bottom-right footer ~last 360px)
 *   - Center text, cards, buttons, and tombstones
 */
const LANDING_LEFT_ZONES: PumpkinZone[] = [
  {
    id:            'left-hero-upper',
    side:          'left',
    minSize:       36,
    maxSize:       48,
    tierCls:       'hidden lg:block',
    topPx:         160,
    baseEdgePct:   2.4,
    jitterEdgePct: 5.0,
    jitterYPx:     28,
  },
  {
    id:            'left-hero-low',
    side:          'left',
    minSize:       46,
    maxSize:       60,
    tierCls:       'hidden lg:block',
    topPx:         470,
    baseEdgePct:   1.6,
    jitterEdgePct: 5.2,
    jitterYPx:     32,
  },
  {
    id:            'left-ritual-upper',
    side:          'left',
    minSize:       36,
    maxSize:       46,
    tierCls:       'hidden xl:block',
    topPx:         910,
    baseEdgePct:   1.8,
    jitterEdgePct: 2.2,
    jitterYPx:     32,
  },
  {
    id:            'left-graveyard-upper',
    side:          'left',
    minSize:       40,
    maxSize:       54,
    tierCls:       'hidden xl:block',
    topPx:         1620,
    baseEdgePct:   1.8,
    jitterEdgePct: 2.8,
    jitterYPx:     36,
  },
  {
    id:            'left-graveyard-low',
    side:          'left',
    minSize:       62,
    maxSize:       74, // Occasional large accent
    tierCls:       'hidden 2xl:block',
    topPx:         2010,
    baseEdgePct:   1.8,
    jitterEdgePct: 3.0,
    jitterYPx:     36,
  },
  {
    id:            'left-soul-guide',
    side:          'left',
    minSize:       38,
    maxSize:       50,
    tierCls:       'hidden lg:block',
    topPx:         3040,
    baseEdgePct:   2.2,
    jitterEdgePct: 4.4,
    jitterYPx:     32,
  },
  {
    id:            'left-cta-low',
    side:          'left',
    minSize:       40,
    maxSize:       56,
    tierCls:       'hidden lg:block',
    bottomPx:      210,
    baseEdgePct:   2.5,
    jitterEdgePct: 5.5,
    jitterYPx:     38,
  },
];

const LANDING_RIGHT_ZONES: PumpkinZone[] = [
  {
    id:            'right-hero-upper',
    side:          'right',
    minSize:       34,
    maxSize:       44,
    tierCls:       'hidden lg:block',
    topPx:         125,
    baseEdgePct:   3.2,
    jitterEdgePct: 4.8,
    jitterYPx:     28,
  },
  {
    id:            'right-hero-mid',
    side:          'right',
    minSize:       48,
    maxSize:       62,
    tierCls:       'hidden lg:block',
    topPx:         355,
    baseEdgePct:   1.8,
    jitterEdgePct: 5.2,
    jitterYPx:     32,
  },
  {
    id:            'right-ritual-low',
    side:          'right',
    minSize:       38,
    maxSize:       52,
    tierCls:       'hidden xl:block',
    topPx:         1250,
    baseEdgePct:   1.5,
    jitterEdgePct: 1.8,
    jitterYPx:     34,
  },
  {
    id:            'right-graveyard-mid',
    side:          'right',
    minSize:       42,
    maxSize:       56,
    tierCls:       'hidden xl:block',
    topPx:         1780,
    baseEdgePct:   2.0,
    jitterEdgePct: 3.0,
    jitterYPx:     38,
  },
  {
    id:            'right-features-upper',
    side:          'right',
    minSize:       36,
    maxSize:       48,
    tierCls:       'hidden xl:block',
    topPx:         2310,
    baseEdgePct:   1.6,
    jitterEdgePct: 2.2,
    jitterYPx:     32,
  },
  {
    id:            'right-features-low',
    side:          'right',
    minSize:       58,
    maxSize:       70, // Occasional large accent
    tierCls:       'hidden 2xl:block',
    topPx:         2650,
    baseEdgePct:   2.2,
    jitterEdgePct: 2.8,
    jitterYPx:     34,
  },
  {
    id:            'right-cta-upper',
    side:          'right',
    minSize:       40,
    maxSize:       52,
    tierCls:       'hidden lg:block',
    bottomPx:      390,
    baseEdgePct:   3.8,
    jitterEdgePct: 5.8,
    jitterYPx:     28,
  },
];

/**
 * Workbench zones across wide outer gutters (1-2 small total).
 */
const WORKBENCH_ZONES: PumpkinZone[] = [
  {
    id:            'wb-right-lower',
    side:          'right',
    minSize:       32,
    maxSize:       40,
    tierCls:       'hidden min-[1440px]:block',
    bottomPx:      66,
    baseEdgePct:   1.0,
    jitterEdgePct: 1.0,
    jitterYPx:     18,
  },
  {
    id:            'wb-left-upper',
    side:          'left',
    minSize:       32,
    maxSize:       38,
    tierCls:       'hidden min-[1480px]:block',
    topPx:         156,
    baseEdgePct:   1.0,
    jitterEdgePct: 0.9,
    jitterYPx:     34,
  },
  {
    id:            'wb-right-mid',
    side:          'right',
    minSize:       32,
    maxSize:       38,
    tierCls:       'hidden min-[1440px]:block',
    topPx:         340,
    baseEdgePct:   1.2,
    jitterEdgePct: 1.0,
    jitterYPx:     48,
  },
];

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function materializeZones(zones: readonly PumpkinZone[]): ComputedPumpkin[] {
  return zones.map((zone) => {
    const sizePx  = Math.round(randRange(zone.minSize, zone.maxSize));
    const edgePct = Number((zone.baseEdgePct + Math.random() * zone.jitterEdgePct).toFixed(2));
    const dy      = Math.round(randRange(-zone.jitterYPx, zone.jitterYPx));
    const rotate  = Math.round(randRange(-9, 9));
    const glow    = Number(randRange(0.09, 0.14).toFixed(2));

    const pos: React.CSSProperties = {
      [zone.side]: `${edgePct}%`,
      transform:   `rotate(${rotate}deg)`,
    };
    if (zone.topPx !== undefined) {
      pos.top = `${zone.topPx + dy}px`;
    } else if (zone.bottomPx !== undefined) {
      pos.bottom = `${Math.max(56, zone.bottomPx + dy)}px`;
    }

    return {
      id:      zone.id,
      sizePx,
      tierCls: zone.tierCls,
      style:   pos,
      glow,
    };
  });
}

export interface FloatingPumpkinsProps {
  variant: 'landing' | 'workbench';
}

/**
 * FloatingPumpkins
 *
 * Uses `/mascot/haunted-pumpkin.gif` (`512x341`, transparent background).
 * Renders an organic, randomized scatter across BOTH left and right page edges:
 *   - Landing page: 8-9 pumpkins balanced across left and right outer margins.
 *   - Workbench: 1-2 small pumpkins in wide outer gutters.
 */
export function FloatingPumpkins({ variant }: FloatingPumpkinsProps) {
  const { prefersReducedMotion, effectsEnabled } = useAtmosphere();
  const [items, setItems]     = useState<ComputedPumpkin[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (variant === 'landing') {
      const leftCount  = Math.random() > 0.5 ? 5 : 4;
      const rightCount = Math.random() > 0.5 ? 5 : 4;
      const picked = [
        ...shuffle(LANDING_LEFT_ZONES).slice(0, leftCount),
        ...shuffle(LANDING_RIGHT_ZONES).slice(0, rightCount),
      ];
      setItems(materializeZones(picked));
    } else {
      const count = Math.random() > 0.5 ? 2 : 1;
      setItems(materializeZones(shuffle(WORKBENCH_ZONES).slice(0, count)));
    }
    const raf = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(raf);
  }, [variant]);

  if (prefersReducedMotion || !effectsEnabled || items.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="reposoul-animated-mascot pointer-events-none select-none fixed sm:absolute inset-0 overflow-hidden z-[2]"
    >
      {items.map((item) => (
        <div
          key={item.id}
          aria-hidden="true"
          className={`pointer-events-none absolute transition-opacity duration-500 ${item.tierCls} ${
            visible ? 'opacity-90' : 'opacity-0'
          }`}
          style={{
            ...item.style,
            width: item.sizePx,
          }}
        >
          <div
            className="absolute -inset-2 pointer-events-none"
            style={{
              background: `radial-gradient(ellipse, rgba(255, 112, 0, ${item.glow}) 0%, rgba(50, 21, 47, 0.08) 48%, transparent 75%)`,
            }}
          />
          <img
            src="/mascot/haunted-pumpkin.gif"
            alt=""
            aria-hidden="true"
            width={512}
            height={341}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="relative w-full h-auto object-contain"
            style={{
              filter:
                'drop-shadow(0 6px 12px rgba(8, 8, 10, 0.85)) drop-shadow(0 0 12px rgba(255, 115, 0, 0.14))',
            }}
          />
        </div>
      ))}
    </div>
  );
}
