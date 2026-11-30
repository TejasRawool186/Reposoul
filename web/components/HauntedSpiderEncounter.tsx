'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ApproachingSpiderConfig, AtmospherePreset } from './AtmosphereProvider';

export type SpiderEncounterStage = 'idle' | 'distant' | 'approaching' | 'hold' | 'dissolve';

interface HauntedSpiderEncounterProps {
  pathname: string;
  effectsEnabled: boolean;
  effectivePreset: AtmospherePreset;
  prefersReducedMotion: boolean;
  config: ApproachingSpiderConfig;
  onStageChange?: (stage: SpiderEncounterStage) => void;
}

const STAGE_DURATIONS_MS = {
  distant: 700,
  approaching: 1800,
  hold: 450,
  dissolve: 900,
} as const;

interface ParticleSeed {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  color: 'orange' | 'purple' | 'gold';
}

const DISSOLVE_PARTICLES: ParticleSeed[] = [
  { x0: 48, y0: 44, dx: -115, dy: -90,  size: 6, delay: 0,   color: 'orange' },
  { x0: 52, y0: 42, dx: 120,  dy: -95,  size: 5, delay: 35,  color: 'purple' },
  { x0: 44, y0: 50, dx: -145, dy: -35,  size: 5, delay: 70,  color: 'gold' },
  { x0: 56, y0: 48, dx: 150,  dy: -25,  size: 6, delay: 20,  color: 'orange' },
  { x0: 50, y0: 55, dx: -95,  dy: 95,   size: 4, delay: 90,  color: 'purple' },
  { x0: 51, y0: 53, dx: 105,  dy: 90,   size: 5, delay: 45,  color: 'orange' },
  { x0: 36, y0: 45, dx: -165, dy: -15,  size: 4, delay: 110, color: 'purple' },
  { x0: 64, y0: 45, dx: 170,  dy: 10,   size: 4, delay: 80,  color: 'gold' },
  { x0: 42, y0: 35, dx: -75,  dy: -135, size: 5, delay: 55,  color: 'gold' },
  { x0: 58, y0: 35, dx: 82,   dy: -130, size: 4, delay: 15,  color: 'orange' },
  { x0: 35, y0: 60, dx: -130, dy: 70,   size: 6, delay: 65,  color: 'orange' },
  { x0: 65, y0: 60, dx: 135,  dy: 72,   size: 5, delay: 100, color: 'purple' },
  { x0: 49, y0: 49, dx: -35,  dy: -150, size: 3, delay: 130, color: 'purple' },
  { x0: 53, y0: 52, dx: 42,   dy: 130,  size: 4, delay: 120, color: 'gold' },
  { x0: 39, y0: 54, dx: -150, dy: 28,   size: 3, delay: 150, color: 'orange' },
  { x0: 61, y0: 54, dx: 155,  dy: 32,   size: 3, delay: 140, color: 'purple' },
  { x0: 47, y0: 39, dx: -60,  dy: -85,  size: 5, delay: 170, color: 'purple' },
  { x0: 54, y0: 40, dx: 68,   dy: -80,  size: 5, delay: 160, color: 'orange' },
  { x0: 45, y0: 61, dx: -80,  dy: 115,  size: 4, delay: 190, color: 'gold' },
  { x0: 56, y0: 61, dx: 75,   dy: 120,  size: 4, delay: 185, color: 'orange' },
];

function particleBackground(color: ParticleSeed['color']): string {
  if (color === 'purple') return '#A78BFA';
  if (color === 'gold') return '#FCD34D';
  return '#F97316';
}

/**
 * HauntedSpiderEncounter
 *
 * Landing-only 4-stage 3D perspective sequence powered by the original animated
 * `/mascot/haunted-spider.gif` asset (`437x399`, 9 frames, transparent):
 *   1. Distant appearance (700 ms)
 *   2. Forward 3D crawl approach (1800 ms)
 *   3. Brief foreground scare + optional micro-tremor (450 ms)
 *   4. Perforated mask dissolve + 20 ember/purple particles (900 ms)
 */
export function HauntedSpiderEncounter({
  pathname,
  effectsEnabled,
  effectivePreset,
  prefersReducedMotion,
  config,
  onStageChange,
}: HauntedSpiderEncounterProps) {
  const [stage, setStage] = useState<SpiderEncounterStage>('idle');
  const [runKey, setRunKey] = useState(0);
  const [tabHidden, setTabHidden] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(1280);

  const onStageChangeRef = useRef(onStageChange);
  onStageChangeRef.current = onStageChange;

  useEffect(() => {
    onStageChangeRef.current?.(stage);
  }, [stage]);

  const stageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastInteractionRef = useRef<number>(0);
  const hasCompletedOnceRef = useRef<boolean>(false);
  const isPlayingRef = useRef<boolean>(false);

  const isLanding = pathname === '/' || pathname.startsWith('/landing');

  const canRun =
    isLanding &&
    effectsEnabled &&
    !prefersReducedMotion &&
    effectivePreset !== 'calm' &&
    config.enabled &&
    !tabHidden;

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    const onVisibility = () => setTabHidden(document.hidden);
    const markInteraction = () => {
      lastInteractionRef.current = Date.now();
    };

    onResize();
    onVisibility();

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointerdown', markInteraction, { passive: true });
    window.addEventListener('keydown', markInteraction, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerdown', markInteraction);
      window.removeEventListener('keydown', markInteraction);
    };
  }, []);

  useEffect(() => {
    const clearTimers = () => {
      if (stageTimerRef.current) clearTimeout(stageTimerRef.current);
      if (scheduleTimerRef.current) clearTimeout(scheduleTimerRef.current);
      stageTimerRef.current = null;
      scheduleTimerRef.current = null;
      document.documentElement.classList.remove('spider-tremor');
    };

    if (!canRun) {
      clearTimers();
      isPlayingRef.current = false;
      setStage('idle');
      return;
    }

    // Warm browser cache during initial idle delay so Stage 1 paints frame-0 cleanly
    const preload = new Image();
    preload.src = '/mascot/haunted-spider.gif';

    if (config.frequency === 'once' && hasCompletedOnceRef.current) {
      return;
    }

    let cancelled = false;

    const userIsBusy = () => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return true;
      }
      return Date.now() - lastInteractionRef.current < 550;
    };

    const startEncounter = () => {
      if (cancelled || document.hidden || isPlayingRef.current) return;

      if (userIsBusy()) {
        scheduleTimerRef.current = setTimeout(startEncounter, 650);
        return;
      }

      isPlayingRef.current = true;
      setRunKey(k => k + 1);
      setStage('distant');

      stageTimerRef.current = setTimeout(() => {
        if (cancelled) return;
        setStage('approaching');

        stageTimerRef.current = setTimeout(() => {
          if (cancelled) return;
          setStage('hold');

          if (config.intensity !== 'subtle') {
            document.documentElement.classList.add('spider-tremor');
          }

          stageTimerRef.current = setTimeout(() => {
            if (cancelled) return;
            document.documentElement.classList.remove('spider-tremor');
            setStage('dissolve');

            stageTimerRef.current = setTimeout(() => {
              if (cancelled) return;
              isPlayingRef.current = false;
              hasCompletedOnceRef.current = true;
              setStage('idle');

              if (config.frequency === 'normal' || config.frequency === 'frequent') {
                const cooldownMs = config.frequency === 'frequent' ? 28_000 : 55_000;
                scheduleTimerRef.current = setTimeout(startEncounter, cooldownMs);
              }
            }, STAGE_DURATIONS_MS.dissolve);
          }, STAGE_DURATIONS_MS.hold);
        }, STAGE_DURATIONS_MS.approaching);
      }, STAGE_DURATIONS_MS.distant);
    };

    const initialDelay = hasCompletedOnceRef.current
      ? config.frequency === 'frequent'
        ? 28_000
        : 55_000
      : 1_500;

    scheduleTimerRef.current = setTimeout(startEncounter, initialDelay);

    return () => {
      cancelled = true;
      isPlayingRef.current = false;
      clearTimers();
    };
  }, [canRun, config.frequency, config.intensity]);

  if (!canRun || stage === 'idle') {
    return null;
  }

  const isMobile = viewportWidth < 640;
  // Base canvas sits near the native 437x399 GIF width so 3D scaling avoids pixelation.
  // Normalize config.maxScale (1.2 .. 1.9, default 1.65) into sharp CSS scales (~0.75 .. 1.15).
  const normalizedPeak = Number(((isMobile ? Math.min(config.maxScale, 1.4) : config.maxScale) / 1.6).toFixed(2));
  const approachMidScale = Number((normalizedPeak * 0.89).toFixed(2));
  const glowMult =
    config.intensity === 'subtle' ? 0.65 : config.intensity === 'cinematic' ? 1.25 : 1;
  const baseOpacity =
    config.intensity === 'subtle' ? 0.84 : config.intensity === 'cinematic' ? 1 : 0.94;

  // Position trajectory outside center hero headline and CTAs (desktop right flank; mobile bottom margin)
  const spX0 = isMobile ? '28vw' : '35vw';
  const spY0 = isMobile ? '-18vh' : '-20vh';
  const spX1 = isMobile ? '25vw' : '33vw';
  const spY1 = isMobile ? '-10vh' : '-14vh';
  const spX2 = isMobile ? '14vw' : '32vw';
  const spY2 = isMobile ? '41vh' : '15vh';

  const animationCss =
    stage === 'distant'
      ? `spiderStageDistant ${STAGE_DURATIONS_MS.distant}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`
      : stage === 'approaching'
        ? `spiderStageApproach ${STAGE_DURATIONS_MS.approaching}ms cubic-bezier(0.32, 0.08, 0.24, 1) forwards`
        : stage === 'hold'
          ? `spiderStageHold ${STAGE_DURATIONS_MS.hold}ms ease-in-out forwards`
          : config.dissolveEnabled
            ? `spiderStageDissolve ${STAGE_DURATIONS_MS.dissolve}ms cubic-bezier(0.4, 0, 0.2, 1) forwards`
            : `spiderStageFadeOut 700ms ease-out forwards`;

  const showParticles = stage === 'dissolve' && config.dissolveEnabled;

  return (
    <div
      key={runKey}
      aria-hidden="true"
      data-creature="approaching-spider"
      data-stage={stage}
      className="fixed inset-0 pointer-events-none z-30 overflow-hidden flex items-center justify-center"
      style={{
        perspective: '900px',
        perspectiveOrigin: '50% 44%',
        opacity: baseOpacity,
      }}
    >
      {/* 3D Depth Stage for Original Animated Spider GIF */}
      <div
        className={`relative will-change-transform ${
          showParticles ? 'spider-dissolve-masked' : ''
        }`}
        style={
          {
            width: 'clamp(225px, 28vw, 350px)',
            aspectRatio: '437 / 399',
            '--sp-x0': spX0,
            '--sp-y0': spY0,
            '--sp-x1': spX1,
            '--sp-y1': spY1,
            '--sp-x2': spX2,
            '--sp-y2': spY2,
            '--spider-approach-mid': approachMidScale,
            '--spider-hold-peak': normalizedPeak,
            '--spider-glow-mult': glowMult,
            animation: animationCss,
          } as React.CSSProperties
        }
      >
        <img
          src="/mascot/haunted-spider.gif"
          alt=""
          width={437}
          height={399}
          decoding="async"
          draggable={false}
          className="w-full h-full object-contain select-none"
        />
      </div>

      {/* Stage 4: Lightweight Ember & Void Particle Dissolve (20 particles max) */}
      {showParticles && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ transform: `translate3d(${spX2}, ${spY2}, 0)` }}
        >
          <div
            className="relative"
            style={{
              width: 'clamp(190px, 36vw, 340px)',
              height: 'clamp(175px, 33vw, 310px)',
            }}
          >
            {/* Soft diffusing atmospheric glow */}
            <div
              className="absolute inset-6 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(249,115,22,0.34) 0%, rgba(139,92,246,0.22) 45%, transparent 74%)',
                animation: 'spiderDissolveAura 860ms ease-out forwards',
              }}
            />

            {DISSOLVE_PARTICLES.map((p, idx) => {
              const color = particleBackground(p.color);
              return (
                <span
                  key={idx}
                  className="absolute rounded-full will-change-transform"
                  style={
                    {
                      left: `${p.x0}%`,
                      top: `${p.y0}%`,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: color,
                      boxShadow: `0 0 10px ${color}`,
                      '--px': `${Math.round(p.dx * (isMobile ? 0.65 : 1))}px`,
                      '--py': `${Math.round(p.dy * (isMobile ? 0.65 : 1))}px`,
                      animation: `spiderParticleBurst ${STAGE_DURATIONS_MS.dissolve - 40}ms cubic-bezier(0.16, 1, 0.3, 1) ${p.delay}ms forwards`,
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

