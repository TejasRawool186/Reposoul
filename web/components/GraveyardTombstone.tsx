'use client';

import React from 'react';
import Link from 'next/link';
import { Star, GitFork } from 'lucide-react';
import { useAtmosphere } from '@/components/AtmosphereProvider';
import { triggerHaptic } from '@/lib/haptics';
import { resolveTombstoneData, type TombstoneRepository } from '@/lib/graveyard';

export type TombstoneVariant = 'cryptstone' | 'soulstone' | 'rootstone';

export interface GraveyardTombstoneProps {
  repository: TombstoneRepository;
  variant: TombstoneVariant;
  imageSrc: string;
  className?: string;
}

interface VariantTheme {
  label: string;
  staticSrc: string;
  width: number;
  height: number;
  /** Vertical offset (%) so all three stone pedestals rest on one ground line */
  baseShiftY: string;
  /** Verified inner stone text region relative to stone bounds */
  insetStyle: React.CSSProperties;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  glow: string;
  glowHover: string;
  groundAura: string;
}

const VARIANT_THEMES: Record<TombstoneVariant, VariantTheme> = {
  cryptstone: {
    label: 'Blue Cryptstone',
    staticSrc: '/mascot/static/tombstone-cryptstone.png',
    width: 418,
    height: 418,
    baseShiftY: '0.5%',
    insetStyle: {
      top: '29.5%',
      bottom: '26.5%',
      left: '26.5%',
      right: '26.5%',
    },
    primaryColor: '#D5E8F5',
    secondaryColor: '#A9C1D4',
    accentColor: '#69D8FF',
    glow: 'drop-shadow(0 10px 18px rgba(4, 14, 28, 0.72)) drop-shadow(0 0 12px rgba(105, 216, 255, 0.14))',
    glowHover:
      'drop-shadow(0 14px 22px rgba(4, 14, 28, 0.82)) drop-shadow(0 0 20px rgba(105, 216, 255, 0.28))',
    groundAura:
      'radial-gradient(ellipse at center, rgba(105, 216, 255, 0.14) 0%, rgba(105, 216, 255, 0.04) 48%, transparent 74%)',
  },
  soulstone: {
    label: 'Purple Soulstone',
    staticSrc: '/mascot/static/tombstone-soulstone.png',
    width: 420,
    height: 415,
    baseShiftY: '0%',
    insetStyle: {
      top: '25.5%',
      bottom: '23%',
      left: '26%',
      right: '26%',
    },
    primaryColor: '#F0E5F2',
    secondaryColor: '#C5B5D2',
    accentColor: '#FF922E',
    glow: 'drop-shadow(0 10px 18px rgba(16, 8, 28, 0.74)) drop-shadow(0 0 14px rgba(255, 146, 46, 0.14))',
    glowHover:
      'drop-shadow(0 14px 22px rgba(16, 8, 28, 0.84)) drop-shadow(0 0 22px rgba(255, 146, 46, 0.28))',
    groundAura:
      'radial-gradient(ellipse at center, rgba(255, 146, 46, 0.14) 0%, rgba(167, 139, 250, 0.05) 48%, transparent 74%)',
  },
  rootstone: {
    label: 'Green Rootstone',
    staticSrc: '/mascot/static/tombstone-rootstone.png',
    width: 418,
    height: 418,
    baseShiftY: '5.25%',
    insetStyle: {
      top: '26.5%',
      bottom: '28.5%',
      left: '25%',
      right: '25.5%',
    },
    primaryColor: '#E0F0D5',
    secondaryColor: '#B5C8A8',
    accentColor: '#A3E66A',
    glow: 'drop-shadow(0 10px 18px rgba(6, 18, 8, 0.72)) drop-shadow(0 0 12px rgba(163, 230, 106, 0.12))',
    glowHover:
      'drop-shadow(0 14px 22px rgba(6, 18, 8, 0.82)) drop-shadow(0 0 20px rgba(163, 230, 106, 0.26))',
    groundAura:
      'radial-gradient(ellipse at center, rgba(163, 230, 106, 0.13) 0%, rgba(163, 230, 106, 0.04) 48%, transparent 74%)',
  },
};

export function GraveyardTombstone({
  repository,
  variant,
  imageSrc,
  className = '',
}: GraveyardTombstoneProps) {
  const { prefersReducedMotion } = useAtmosphere();
  const theme = VARIANT_THEMES[variant];
  const data = resolveTombstoneData(repository);
  const src = prefersReducedMotion ? theme.staticSrc : imageSrc;

  const ariaParts = [
    data.owner ? `${data.owner}/${data.name}` : data.name,
    data.silenceText,
    data.cause ? `Cause of death: ${data.cause}` : null,
    data.language,
    data.starsText ? `${data.starsText} stars` : null,
    data.forksText ? `${data.forksText} forks` : null,
  ].filter(Boolean);

  return (
    <Link
      href={data.href}
      onClick={() => triggerHaptic('card')}
      aria-label={`Investigate ${ariaParts.join(' — ')}`}
      className={`tombstone-link group focus-visible:ring-2 focus-visible:ring-primary/70 rounded-xl ${className}`}
    >
      {/* Unified artwork + engraved text plane aligned to ground level */}
      <div
        className="tombstone-stage"
        style={
          {
            '--tomb-glow': theme.glow,
            '--tomb-glow-hover': theme.glowHover,
          } as React.CSSProperties
        }
      >
        <div
          className="relative w-full h-full"
          style={{ transform: `translateY(${theme.baseShiftY})` }}
        >
          {/* Decorative animated GIF / reduced-motion static PNG; accessible label is on parent link + HTML */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            width={theme.width}
            height={theme.height}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="tombstone-artwork"
          />

          {/* Engraved typography locked inside inner stone surface */}
          <div className="tombstone-text px-0.5 py-0.5" style={theme.insetStyle}>
            <div className="w-full flex flex-col items-center">
              <span
                className="tombstone-rip font-display uppercase"
                style={{ color: theme.secondaryColor }}
              >
                R.I.P.
              </span>

              <h3
                className="tombstone-title font-display truncate"
                style={{ color: theme.primaryColor, marginTop: 'clamp(2px, 1.4cqw, 6px)' }}
                title={data.name}
              >
                {data.name}
              </h3>

              {data.owner && (
                <p
                  className="tombstone-owner font-mono truncate"
                  style={{ color: theme.secondaryColor, marginTop: 'clamp(1px, 0.5cqw, 2px)' }}
                >
                  {data.owner}
                </p>
              )}

              {data.silenceText && (
                <p
                  className="tombstone-silence font-mono"
                  style={{ color: theme.accentColor, marginTop: 'clamp(1px, 0.9cqw, 4px)' }}
                >
                  {data.silenceText}
                </p>
              )}
            </div>

            {data.cause && (
              <div className="w-full flex flex-col items-center my-auto">
                <span
                  aria-hidden="true"
                  className="h-px w-[46%] opacity-25"
                  style={{
                    backgroundColor: theme.secondaryColor,
                    marginBottom: 'clamp(2px, 1.2cqw, 5px)',
                  }}
                />
                <span
                  className="tombstone-cause-label"
                  style={{ color: theme.secondaryColor }}
                >
                  Cause of Death
                </span>
                <p
                  className="tombstone-cause font-display-italic line-clamp-2 max-w-[96%]"
                  style={{ color: theme.primaryColor, marginTop: 'clamp(1px, 0.6cqw, 3px)' }}
                >
                  {data.cause}
                </p>
              </div>
            )}

            {(data.language || data.starsText || data.forksText) && (
              <div
                className={`tombstone-meta w-full flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 ${
                  variant === 'rootstone' ? 'pr-[12%]' : ''
                }`}
                style={{ color: theme.secondaryColor }}
              >
                {data.language && (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full opacity-85"
                      style={{ backgroundColor: theme.accentColor }}
                    />
                    <span>{data.language}</span>
                  </span>
                )}
                {data.starsText && (
                  <span
                    className="inline-flex items-center gap-0.5 font-mono"
                    style={{ color: theme.primaryColor }}
                  >
                    <Star className="w-[0.95em] h-[0.95em] opacity-85" aria-hidden="true" />
                    <span>{data.starsText}</span>
                  </span>
                )}
                {data.forksText && (
                  <span
                    className="inline-flex items-center gap-0.5 font-mono"
                    style={{ color: theme.primaryColor }}
                  >
                    <GitFork className="w-[0.95em] h-[0.95em] opacity-85" aria-hidden="true" />
                    <span>{data.forksText}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Soft ground shadow & ambient stone color aura along shared baseline */}
      <div className="tombstone-ground" aria-hidden="true">
        <div className="tombstone-ground-aura" style={{ background: theme.groundAura }} />
        <div className="tombstone-ground-shadow" />
      </div>
    </Link>
  );
}

