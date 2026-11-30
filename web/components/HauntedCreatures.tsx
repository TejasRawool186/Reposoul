'use client';

import React, { useEffect, useRef, useState } from 'react';
import type {
  AtmospherePreset,
  CreatureFrequency,
  CreatureSpeed,
  HauntedVisibilityConfig,
} from './AtmosphereProvider';

interface HauntedCreaturesProps {
  pathname: string;
  effectsEnabled: boolean;
  effectivePreset: AtmospherePreset;
  prefersReducedMotion: boolean;
  previewInSettings: boolean;
  witchConfig: HauntedVisibilityConfig;
  spiderConfig: HauntedVisibilityConfig;
  onWitchStart?: () => void;
  onWitchEnd?: () => void;
}

type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function getViewportTier(width: number): ViewportTier {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function randomBetween(min: number, max: number): number {
  return Math.round(min + Math.random() * (max - min));
}

function witchFlightDurationMs(speed: CreatureSpeed): number {
  if (speed === 'slow') return 12_000;
  if (speed === 'fast') return 8_000;
  return 10_000;
}

function witchIntervalRangeMs(freq: CreatureFrequency, preset: AtmospherePreset, tier: ViewportTier): [number, number] {
  const base: [number, number] =
    freq === 'rare'
      ? [34_000, 48_000]
      : freq === 'frequent'
        ? [13_000, 21_000]
        : [20_000, 35_000];
  const presetFactor = preset === 'nightmare' ? 0.78 : 1;
  const tierFactor = tier === 'mobile' ? 1.45 : tier === 'tablet' ? 1.25 : 1;
  return [Math.round(base[0] * presetFactor * tierFactor), Math.round(base[1] * presetFactor * tierFactor)];
}

function spiderTimingMs(speed: CreatureSpeed) {
  if (speed === 'slow') return { descend: 3_000, pause: 3_400, retract: 2_600 };
  if (speed === 'fast') return { descend: 1_300, pause: 1_800, retract: 1_200 };
  return { descend: 2_100, pause: 2_600, retract: 1_900 };
}

function spiderIntervalRangeMs(freq: CreatureFrequency, preset: AtmospherePreset, tier: ViewportTier): [number, number] {
  const base: [number, number] =
    freq === 'rare'
      ? [30_000, 45_000]
      : freq === 'frequent'
        ? [10_000, 17_000]
        : [18_000, 30_000];
  const presetFactor = preset === 'nightmare' ? 0.75 : 1;
  const tierFactor = tier === 'mobile' ? 1.5 : tier === 'tablet' ? 1.25 : 1;
  return [Math.round(base[0] * presetFactor * tierFactor), Math.round(base[1] * presetFactor * tierFactor)];
}

export function HauntedCreatures({
  pathname,
  effectsEnabled,
  effectivePreset,
  prefersReducedMotion,
  previewInSettings,
  witchConfig,
  spiderConfig,
  onWitchStart,
  onWitchEnd,
}: HauntedCreaturesProps) {
  const [tier, setTier] = useState<ViewportTier>('desktop');
  const [tabHidden, setTabHidden] = useState(false);

  // Witch single-instance state
  const [witchActive, setWitchActive] = useState(false);
  const [witchRunKey, setWitchRunKey] = useState(0);
  const witchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const witchSoundPlayedRunRef = useRef<number>(0);

  // Spider single-instance state
  const [spiderPhase, setSpiderPhase] = useState<'idle' | 'descending' | 'paused' | 'retracting'>('idle');
  const [spiderExtended, setSpiderExtended] = useState(false);
  const [spiderSide, setSpiderSide] = useState<'left' | 'right'>('right');
  const spiderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spiderRafRef = useRef<number | null>(null);
  const spiderAltRef = useRef<'left' | 'right'>('right');

  useEffect(() => {
    const updateTier = () => setTier(getViewportTier(window.innerWidth));
    const onVisibility = () => setTabHidden(document.hidden);

    updateTier();
    onVisibility();

    window.addEventListener('resize', updateTier, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('resize', updateTier);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const isLanding = pathname === '/' || pathname.startsWith('/landing');
  const isSetup = pathname.startsWith('/setup');
  const isSettings = pathname.startsWith('/settings');

  const canRunAtmosphere =
    effectsEnabled &&
    !prefersReducedMotion &&
    !tabHidden &&
    effectivePreset !== 'calm' &&
    !isSetup &&
    (!isSettings || previewInSettings);

  const canFlyWitch =
    canRunAtmosphere &&
    witchConfig.enabled &&
    (!witchConfig.landingOnly || isLanding || (isSettings && previewInSettings));

  const canDropSpider = canRunAtmosphere && spiderConfig.enabled;

  // ── Witch flight scheduler (1 instance max, left -> right) ──────────────────
  useEffect(() => {
    if (witchTimerRef.current) clearTimeout(witchTimerRef.current);
    setWitchActive(false);

    if (!canFlyWitch) return;

    let cancelled = false;
    const duration = witchFlightDurationMs(witchConfig.speed);
    const [minGap, maxGap] = witchIntervalRangeMs(witchConfig.frequency, effectivePreset, tier);

    const scheduleFlight = (initial: boolean) => {
      if (cancelled) return;
      const waitMs = initial ? (isSettings ? 400 : 2_800) : randomBetween(minGap, maxGap);
      witchTimerRef.current = setTimeout(() => {
        if (cancelled || document.hidden) return;
        setWitchRunKey(k => k + 1);
        setWitchActive(true);

        witchTimerRef.current = setTimeout(() => {
          if (cancelled) return;
          setWitchActive(false);
          scheduleFlight(false);
        }, duration + 150);
      }, waitMs);
    };

    scheduleFlight(true);

    return () => {
      cancelled = true;
      if (witchTimerRef.current) clearTimeout(witchTimerRef.current);
    };
  }, [canFlyWitch, witchConfig.speed, witchConfig.frequency, effectivePreset, tier, isSettings]);

  // ── Top-down spider descent scheduler (1 instance max) ──────────────────────
  useEffect(() => {
    if (spiderTimerRef.current) clearTimeout(spiderTimerRef.current);
    if (spiderRafRef.current) cancelAnimationFrame(spiderRafRef.current);
    setSpiderPhase('idle');
    setSpiderExtended(false);

    if (!canDropSpider) return;

    let cancelled = false;
    const timings = spiderTimingMs(spiderConfig.speed);
    const [minGap, maxGap] = spiderIntervalRangeMs(spiderConfig.frequency, effectivePreset, tier);

    const pickSide = (): 'left' | 'right' => {
      if (spiderConfig.placement === 'left') return 'left';
      if (spiderConfig.placement === 'right') return 'right';
      spiderAltRef.current = spiderAltRef.current === 'right' ? 'left' : 'right';
      return spiderAltRef.current;
    };

    const scheduleDrop = (initial: boolean) => {
      if (cancelled) return;
      const waitMs = initial ? (isSettings ? 600 : 4_200) : randomBetween(minGap, maxGap);

      spiderTimerRef.current = setTimeout(() => {
        if (cancelled || document.hidden) return;
        setSpiderSide(pickSide());
        setSpiderExtended(false);
        setSpiderPhase('descending');

        // Trigger smooth CSS transition after initial retracted paint
        spiderRafRef.current = requestAnimationFrame(() => {
          spiderRafRef.current = requestAnimationFrame(() => {
            if (!cancelled) setSpiderExtended(true);
          });
        });

        spiderTimerRef.current = setTimeout(() => {
          if (cancelled) return;
          setSpiderPhase('paused');

          spiderTimerRef.current = setTimeout(() => {
            if (cancelled) return;
            setSpiderPhase('retracting');
            setSpiderExtended(false);

            spiderTimerRef.current = setTimeout(() => {
              if (cancelled) return;
              setSpiderPhase('idle');
              scheduleDrop(false);
            }, timings.retract + 100);
          }, timings.pause);
        }, timings.descend);
      }, waitMs);
    };

    scheduleDrop(true);

    return () => {
      cancelled = true;
      if (spiderTimerRef.current) clearTimeout(spiderTimerRef.current);
      if (spiderRafRef.current) cancelAnimationFrame(spiderRafRef.current);
    };
  }, [canDropSpider, spiderConfig.speed, spiderConfig.frequency, spiderConfig.placement, effectivePreset, tier, isSettings]);

  // Responsive creature sizing
  const witchWidth =
    tier === 'mobile'
      ? Math.round(Math.min(95, Math.max(65, witchConfig.scale * 0.56)))
      : tier === 'tablet'
        ? Math.round(witchConfig.scale * 0.78)
        : Math.round(witchConfig.scale);

  const spiderWidth =
    tier === 'mobile'
      ? Math.round(Math.min(48, Math.max(36, spiderConfig.scale * 0.65)))
      : tier === 'tablet'
        ? Math.round(spiderConfig.scale * 0.82)
        : Math.round(spiderConfig.scale);

  const witchDuration = witchFlightDurationMs(witchConfig.speed);
  const spiderTimings = spiderTimingMs(spiderConfig.speed);
  const dropDistance = tier === 'mobile' ? 48 : tier === 'tablet' ? 76 : 104;

  // Spider vertical position & thread height
  const transitionMs =
    spiderPhase === 'descending'
      ? spiderTimings.descend
      : spiderPhase === 'retracting'
        ? spiderTimings.retract
        : 200;

  return (
    <>
      {/* ═══ Flying Witch Layer (z-[2] — behind foreground content & controls) ═══ */}
      {canFlyWitch && witchActive && (
        <div
          aria-hidden
          data-creature="flying-witch"
          className="fixed inset-x-0 top-[9%] sm:top-[12%] h-44 pointer-events-none z-[2] overflow-hidden"
        >
          <div
            key={witchRunKey}
            className="absolute top-6 left-0 will-change-transform"
            style={{
              width: `${witchWidth}px`,
              opacity: witchConfig.opacity,
              animation: `witchFlightLTR ${witchDuration}ms cubic-bezier(0.25, 0.05, 0.75, 0.95) forwards`,
            }}
            onAnimationStart={() => {
              if (witchSoundPlayedRunRef.current !== witchRunKey) {
                witchSoundPlayedRunRef.current = witchRunKey;
                onWitchStart?.();
              }
            }}
            onAnimationEnd={() => {
              onWitchEnd?.();
            }}
          >
            <img
              src="/mascot/haunted-witch.gif"
              alt=""
              width={437}
              height={399}
              decoding="async"
              draggable={false}
              className="w-full h-auto object-contain select-none"
              style={{ filter: 'drop-shadow(0 0 12px rgba(249,115,22,0.18))' }}
            />
          </div>
        </div>
      )}

      {/* ═══ Top-down Spider + CSS Web Thread (z-30 — safe outer edge below Topbar z-40) ═══ */}
      {canDropSpider && spiderPhase !== 'idle' && (
        <div
          aria-hidden
          data-creature="hanging-spider"
          className={`fixed top-14 pointer-events-none z-30 ${
            spiderSide === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
          }`}
          style={{ width: `${spiderWidth}px` }}
        >
          <div className="relative flex flex-col items-center">
            {/* CSS vertical silk thread */}
            <div
              className="w-px origin-top"
              style={{
                height: spiderExtended ? `${dropDistance}px` : '0px',
                opacity: spiderConfig.opacity * 0.85,
                background:
                  'linear-gradient(to bottom, rgba(226,232,240,0.55), rgba(226,232,240,0.28))',
                transition: `height ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
              }}
            />

            {/* Top-down spider attached directly into thread tip (-20% overlaps empty top GIF padding) */}
            <div
              className={spiderPhase === 'paused' ? 'animate-spider-sway' : ''}
              style={{
                width: `${spiderWidth}px`,
                marginTop: `-${Math.round(spiderWidth * 0.2)}px`,
                opacity: spiderPhase === 'retracting' ? spiderConfig.opacity * 0.85 : spiderConfig.opacity,
                transform: spiderExtended ? 'translateY(0)' : `translateY(-${spiderWidth}px)`,
                transition: `transform ${transitionMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease`,
              }}
            >
              <img
                src="/mascot/haunted-spider-topview.gif"
                alt=""
                width={437}
                height={399}
                decoding="async"
                draggable={false}
                className="w-full h-auto object-contain select-none"
                style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.65))' }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
