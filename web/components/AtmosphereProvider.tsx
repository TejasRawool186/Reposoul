'use client';

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { HauntedCreatures } from './HauntedCreatures';

export type AtmospherePreset = 'calm' | 'haunted' | 'nightmare';
export type MotionPreference = 'system' | 'reduce' | 'full';
export type CreatureFrequency = 'rare' | 'normal' | 'frequent';
export type CreatureSpeed = 'slow' | 'normal' | 'fast';
export type CreaturePlacement = 'left' | 'right' | 'alternating';

export interface HauntedVisibilityConfig {
  enabled: boolean;
  opacity: number;
  scale: number;
  speed: CreatureSpeed;
  frequency: CreatureFrequency;
  placement: CreaturePlacement;
  landingOnly?: boolean;
}

export const DEFAULT_WITCH_CONFIG: HauntedVisibilityConfig = {
  enabled: true,
  opacity: 0.55,
  scale: 150,
  speed: 'normal',
  frequency: 'normal',
  placement: 'left',
  landingOnly: true,
};

export const DEFAULT_SPIDER_CONFIG: HauntedVisibilityConfig = {
  enabled: true,
  opacity: 0.48,
  scale: 64,
  speed: 'normal',
  frequency: 'normal',
  placement: 'alternating',
};

export interface AtmosphereContextValue {
  preset: AtmospherePreset;
  effectivePreset: AtmospherePreset;
  setPreset: (p: AtmospherePreset) => void;
  effectsEnabled: boolean;
  setEffectsEnabled: (enabled: boolean) => void;
  motionMode: MotionPreference;
  setMotionMode: (m: MotionPreference) => void;
  prefersReducedMotion: boolean;
  smoothScrollEnabled: boolean;
  setSmoothScrollEnabled: (v: boolean) => void;
  hapticsEnabled: boolean;
  setHapticsEnabled: (v: boolean) => void;
  vibrationEnabled: boolean;
  setVibrationEnabled: (v: boolean) => void;
  previewInSettings: boolean;
  setPreviewInSettings: (v: boolean) => void;
  witchConfig: HauntedVisibilityConfig;
  setWitchConfig: (patch: Partial<HauntedVisibilityConfig>) => void;
  spiderConfig: HauntedVisibilityConfig;
  setSpiderConfig: (patch: Partial<HauntedVisibilityConfig>) => void;
  resetCreatureConfigs: () => void;
  routeLabel: string;
}

const AtmosphereContext = createContext<AtmosphereContextValue | null>(null);

const PRESET_KEY = 'reposoul:atmosphere-preset';
const EFFECTS_KEY = 'reposoul:effects-enabled';
const LEGACY_CALM_KEY = 'reposoul:calm-mode';
const MOTION_KEY = 'reposoul:motion-preference';
const SMOOTH_SCROLL_KEY = 'reposoul:smooth-scroll';
const HAPTICS_KEY = 'reposoul:haptics-enabled';
const VIBRATION_KEY = 'reposoul:vibration-enabled';
const WITCH_CFG_KEY = 'reposoul:creature-witch';
const SPIDER_CFG_KEY = 'reposoul:creature-spider';

/**
 * Only halloween.js ambient corner webs, blinking eyes, and tombstones are managed via body classes.
 * Flying witch & top-down spider are powered by dedicated REPOSOUL assets in HauntedCreatures.
 */
const ALL_HALLOWEEN_CLASSES = [
  'halloween',
  'halloween-eyes',
  'halloween-tombstones',
  'halloween-screen-left-top',
  'halloween-screen-right-top',
  'halloween-screen-left-bottom',
  'halloween-screen-right-bottom',
  'halloween-intensity-subtle',
  'halloween-intensity-normal',
  'halloween-intensity-party',
  'halloween-preset-haunted',
  'halloween-preset-nightmare',
];

interface RouteEffectProfile {
  label: string;
  capPreset: AtmospherePreset;
  hauntedClasses: string[];
  nightmareClasses: string[];
  embers: number;
  vignetteOpacity: number;
  portalGlow?: boolean;
  guardianGlow?: boolean;
}

function getRouteProfile(pathname: string): RouteEffectProfile {
  if (pathname === '/' || pathname.startsWith('/landing')) {
    return {
      label: 'Landing — Haunted Showcase',
      capPreset: 'nightmare',
      hauntedClasses: ['halloween', 'halloween-screen-left-top', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-left-top', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-tombstones', 'halloween-intensity-normal'],
      embers: 10,
      vignetteOpacity: 0.32,
    };
  }
  if (pathname === '/dashboard') {
    return {
      label: 'The Crypt — Haunted',
      capPreset: 'nightmare',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-left-top', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-normal'],
      embers: 7,
      vignetteOpacity: 0.28,
    };
  }
  if (pathname.startsWith('/discover') || pathname.startsWith('/saved')) {
    return {
      label: 'The Graveyard — Graveyard Mist',
      capPreset: 'nightmare',
      hauntedClasses: ['halloween', 'halloween-screen-left-top', 'halloween-tombstones', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-left-top', 'halloween-screen-right-bottom', 'halloween-tombstones', 'halloween-intensity-normal'],
      embers: 8,
      vignetteOpacity: 0.3,
    };
  }
  if (pathname.startsWith('/investigate')) {
    return {
      label: 'Autopsy Room — Focused Inspection',
      capPreset: 'nightmare',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-subtle'],
      embers: 4,
      vignetteOpacity: 0.24,
    };
  }
  if (pathname.startsWith('/blueprint')) {
    return {
      label: 'Blueprint — Planning Clarity',
      capPreset: 'haunted',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      embers: 3,
      vignetteOpacity: 0.2,
    };
  }
  if (pathname.includes('/validate')) {
    return {
      label: 'Trial by Fire — Guardian Gate',
      capPreset: 'nightmare',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-subtle'],
      embers: 8,
      vignetteOpacity: 0.26,
      guardianGlow: true,
    };
  }
  if (pathname.includes('/release')) {
    return {
      label: 'The Grave Opens — Release Gate',
      capPreset: 'haunted',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      embers: 6,
      vignetteOpacity: 0.24,
      portalGlow: true,
    };
  }
  if (pathname.startsWith('/workspaces')) {
    return {
      label: 'Resurrection Chamber — Portal',
      capPreset: 'haunted',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      embers: 5,
      vignetteOpacity: 0.22,
      portalGlow: true,
    };
  }
  if (pathname.startsWith('/setup')) {
    return {
      label: 'The Ritual — Guided Setup',
      capPreset: 'calm',
      hauntedClasses: [],
      nightmareClasses: [],
      embers: 0,
      vignetteOpacity: 0.16,
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      label: 'Control Room — Calm Default',
      capPreset: 'calm',
      hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
      nightmareClasses: ['halloween', 'halloween-screen-left-top', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-normal'],
      embers: 5,
      vignetteOpacity: 0.22,
    };
  }
  return {
    label: 'REPOSOUL Workbench',
    capPreset: 'haunted',
    hauntedClasses: ['halloween', 'halloween-screen-right-top', 'halloween-intensity-subtle'],
    nightmareClasses: ['halloween', 'halloween-screen-right-top', 'halloween-eyes', 'halloween-intensity-subtle'],
    embers: 4,
    vignetteOpacity: 0.22,
  };
}

const PRESET_ORDER: Record<AtmospherePreset, number> = {
  calm: 0,
  haunted: 1,
  nightmare: 2,
};

const EMBER_SEEDS = [
  { left: '8%',  delay: '0s',   dur: '9s',    size: 3 },
  { left: '19%', delay: '2.1s', dur: '11s',   size: 2 },
  { left: '31%', delay: '4.5s', dur: '8.5s',  size: 3 },
  { left: '44%', delay: '1.2s', dur: '10.5s', size: 2 },
  { left: '58%', delay: '3.4s', dur: '9.5s',  size: 3 },
  { left: '69%', delay: '0.8s', dur: '12s',   size: 2 },
  { left: '79%', delay: '5.1s', dur: '8.8s',  size: 3 },
  { left: '89%', delay: '2.7s', dur: '10s',   size: 2 },
  { left: '14%', delay: '6.3s', dur: '11.2s', size: 2 },
  { left: '94%', delay: '4.0s', dur: '9.2s',  size: 3 },
];

function sanitizeConfig(
  raw: string | null,
  defaults: HauntedVisibilityConfig,
  limits: { minOpacity: number; maxOpacity: number; minScale: number; maxScale: number },
): HauntedVisibilityConfig {
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw);
    const opacity =
      typeof parsed.opacity === 'number'
        ? Math.min(limits.maxOpacity, Math.max(limits.minOpacity, parsed.opacity))
        : defaults.opacity;
    const scale =
      typeof parsed.scale === 'number'
        ? Math.min(limits.maxScale, Math.max(limits.minScale, parsed.scale))
        : defaults.scale;
    const speed: CreatureSpeed =
      parsed.speed === 'slow' || parsed.speed === 'normal' || parsed.speed === 'fast'
        ? parsed.speed
        : defaults.speed;
    const frequency: CreatureFrequency =
      parsed.frequency === 'rare' || parsed.frequency === 'normal' || parsed.frequency === 'frequent'
        ? parsed.frequency
        : defaults.frequency;
    const placement: CreaturePlacement =
      parsed.placement === 'left' || parsed.placement === 'right' || parsed.placement === 'alternating'
        ? parsed.placement
        : defaults.placement;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      opacity,
      scale,
      speed,
      frequency,
      placement,
      landingOnly: typeof parsed.landingOnly === 'boolean' ? parsed.landingOnly : defaults.landingOnly,
    };
  } catch {
    return defaults;
  }
}

export function AtmosphereProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';

  const [mounted, setMounted]                       = useState(false);
  const [preset, setPresetState]                    = useState<AtmospherePreset>('haunted');
  const [effectsEnabled, setEffectsEnabledState]    = useState(true);
  const [motionMode, setMotionModeState]            = useState<MotionPreference>('system');
  const [systemReduced, setSystemReduced]           = useState(false);
  const [smoothScrollEnabled, setSmoothScrollEnabledState] = useState(true);
  const [hapticsEnabled, setHapticsEnabledState]    = useState(true);
  const [vibrationEnabled, setVibrationEnabledState] = useState(false);
  const [previewInSettings, setPreviewInSettings]   = useState(false);
  const [witchConfig, setWitchConfigState]          = useState<HauntedVisibilityConfig>(DEFAULT_WITCH_CONFIG);
  const [spiderConfig, setSpiderConfigState]        = useState<HauntedVisibilityConfig>(DEFAULT_SPIDER_CONFIG);
  const [halloweenSyncFn, setHalloweenSyncFn]       = useState<(() => void) | null>(null);

  useEffect(() => {
    setMounted(true);

    const legacyCalm = localStorage.getItem(LEGACY_CALM_KEY) === 'true';
    const storedPreset = localStorage.getItem(PRESET_KEY) as AtmospherePreset | null;
    if (storedPreset === 'calm' || storedPreset === 'haunted' || storedPreset === 'nightmare') {
      setPresetState(storedPreset);
    } else if (legacyCalm) {
      setPresetState('calm');
    }

    const storedEffects = localStorage.getItem(EFFECTS_KEY);
    if (storedEffects !== null) {
      setEffectsEnabledState(storedEffects !== 'false');
    } else if (legacyCalm) {
      setEffectsEnabledState(false);
    }

    const storedMotion = localStorage.getItem(MOTION_KEY) as MotionPreference | null;
    if (storedMotion === 'system' || storedMotion === 'reduce' || storedMotion === 'full') {
      setMotionModeState(storedMotion);
    }

    setSmoothScrollEnabledState(localStorage.getItem(SMOOTH_SCROLL_KEY) !== 'false');
    setHapticsEnabledState(localStorage.getItem(HAPTICS_KEY) !== 'false');
    setVibrationEnabledState(localStorage.getItem(VIBRATION_KEY) === 'true');

    setWitchConfigState(
      sanitizeConfig(localStorage.getItem(WITCH_CFG_KEY), DEFAULT_WITCH_CONFIG, {
        minOpacity: 0.1,
        maxOpacity: 0.75,
        minScale: 90,
        maxScale: 200,
      }),
    );
    setSpiderConfigState(
      sanitizeConfig(localStorage.getItem(SPIDER_CFG_KEY), DEFAULT_SPIDER_CONFIG, {
        minOpacity: 0.1,
        maxOpacity: 0.7,
        minScale: 40,
        maxScale: 96,
      }),
    );

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystemReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemReduced(e.matches);
    mq.addEventListener('change', onChange);

    let cancelled = false;
    import('halloween.js')
      .then(mod => {
        if (!cancelled && typeof mod.default === 'function') {
          setHalloweenSyncFn(() => mod.default);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      mq.removeEventListener('change', onChange);
    };
  }, []);

  const prefersReducedMotion =
    motionMode === 'reduce' ? true : motionMode === 'full' ? false : systemReduced;

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle('reduce-motion', prefersReducedMotion);
  }, [mounted, prefersReducedMotion]);

  const setPreset = useCallback((p: AtmospherePreset) => {
    setPresetState(p);
    localStorage.setItem(PRESET_KEY, p);
    localStorage.setItem(LEGACY_CALM_KEY, String(p === 'calm'));
  }, []);

  const setEffectsEnabled = useCallback((v: boolean) => {
    setEffectsEnabledState(v);
    localStorage.setItem(EFFECTS_KEY, String(v));
  }, []);

  const setMotionMode = useCallback((m: MotionPreference) => {
    setMotionModeState(m);
    localStorage.setItem(MOTION_KEY, m);
  }, []);

  const setSmoothScrollEnabled = useCallback((v: boolean) => {
    setSmoothScrollEnabledState(v);
    localStorage.setItem(SMOOTH_SCROLL_KEY, String(v));
  }, []);

  const setHapticsEnabled = useCallback((v: boolean) => {
    setHapticsEnabledState(v);
    localStorage.setItem(HAPTICS_KEY, String(v));
  }, []);

  const setVibrationEnabled = useCallback((v: boolean) => {
    setVibrationEnabledState(v);
    localStorage.setItem(VIBRATION_KEY, String(v));
  }, []);

  const setWitchConfig = useCallback((patch: Partial<HauntedVisibilityConfig>) => {
    setWitchConfigState(prev => {
      const next: HauntedVisibilityConfig = {
        ...prev,
        ...patch,
        opacity: Math.min(0.75, Math.max(0.1, patch.opacity ?? prev.opacity)),
        scale: Math.min(200, Math.max(90, patch.scale ?? prev.scale)),
      };
      localStorage.setItem(WITCH_CFG_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const setSpiderConfig = useCallback((patch: Partial<HauntedVisibilityConfig>) => {
    setSpiderConfigState(prev => {
      const next: HauntedVisibilityConfig = {
        ...prev,
        ...patch,
        opacity: Math.min(0.7, Math.max(0.1, patch.opacity ?? prev.opacity)),
        scale: Math.min(96, Math.max(40, patch.scale ?? prev.scale)),
      };
      localStorage.setItem(SPIDER_CFG_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const resetCreatureConfigs = useCallback(() => {
    setWitchConfigState(DEFAULT_WITCH_CONFIG);
    setSpiderConfigState(DEFAULT_SPIDER_CONFIG);
    localStorage.removeItem(WITCH_CFG_KEY);
    localStorage.removeItem(SPIDER_CFG_KEY);
  }, []);

  const profile = useMemo(() => getRouteProfile(pathname), [pathname]);

  const effectivePreset: AtmospherePreset = useMemo(() => {
    if (!effectsEnabled || prefersReducedMotion) return 'calm';
    if (pathname.startsWith('/settings') && !previewInSettings) return 'calm';
    if (pathname.startsWith('/settings') && previewInSettings) return preset;
    return PRESET_ORDER[preset] <= PRESET_ORDER[profile.capPreset] ? preset : profile.capPreset;
  }, [effectsEnabled, prefersReducedMotion, pathname, previewInSettings, preset, profile.capPreset]);

  useEffect(() => {
    if (!mounted) return;
    const body = document.body;

    body.setAttribute('data-halloween-start', '01-01');
    body.setAttribute('data-halloween-end', '31-12');
    body.classList.remove(...ALL_HALLOWEEN_CLASSES);

    if (effectivePreset === 'haunted' && profile.hauntedClasses.length > 0) {
      body.classList.add('halloween-preset-haunted', ...profile.hauntedClasses);
    } else if (effectivePreset === 'nightmare' && profile.nightmareClasses.length > 0) {
      body.classList.add('halloween-preset-nightmare', ...profile.nightmareClasses);
    }

    if (halloweenSyncFn) {
      try {
        halloweenSyncFn();
      } catch {}
    }

    return () => {
      body.classList.remove(...ALL_HALLOWEEN_CLASSES);
    };
  }, [mounted, effectivePreset, profile, halloweenSyncFn]);

  const emberCount = useMemo(() => {
    if (!mounted || effectivePreset === 'calm' || prefersReducedMotion) return 0;
    if (effectivePreset === 'nightmare') return profile.embers;
    return Math.min(profile.embers, 5);
  }, [mounted, effectivePreset, prefersReducedMotion, profile.embers]);

  const value: AtmosphereContextValue = {
    preset,
    effectivePreset,
    setPreset,
    effectsEnabled,
    setEffectsEnabled,
    motionMode,
    setMotionMode,
    prefersReducedMotion,
    smoothScrollEnabled,
    setSmoothScrollEnabled,
    hapticsEnabled,
    setHapticsEnabled,
    vibrationEnabled,
    setVibrationEnabled,
    previewInSettings,
    setPreviewInSettings,
    witchConfig,
    setWitchConfig,
    spiderConfig,
    setSpiderConfig,
    resetCreatureConfigs,
    routeLabel: profile.label,
  };

  return (
    <AtmosphereContext.Provider value={value}>
      {/* Background atmospheric layers (z-0 .. z-1) */}
      {mounted && effectsEnabled && (
        <div aria-hidden className="fixed inset-0 pointer-events-none z-[1] overflow-hidden">
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{
              opacity: effectivePreset === 'calm' ? 0.45 : 1,
              background: `radial-gradient(ellipse at center, transparent 56%, rgba(0,0,0,${profile.vignetteOpacity}) 100%)`,
            }}
          />

          {effectivePreset !== 'calm' && profile.portalGlow && (
            <div
              className="absolute inset-x-0 top-0 h-56 opacity-70"
              style={{
                background:
                  'radial-gradient(ellipse 65% 55% at 50% -10%, rgba(139,92,246,0.12) 0%, rgba(249,115,22,0.06) 45%, transparent 75%)',
              }}
            />
          )}

          {effectivePreset !== 'calm' && profile.guardianGlow && (
            <div
              className="absolute inset-x-0 bottom-0 h-48 opacity-80"
              style={{
                background:
                  'radial-gradient(ellipse 60% 60% at 50% 105%, rgba(249,115,22,0.14) 0%, transparent 75%)',
              }}
            />
          )}

          {effectivePreset === 'nightmare' && (
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 75% 45% at 50% -15%, rgba(153,27,27,0.15) 0%, transparent 65%), radial-gradient(ellipse 75% 35% at 50% 115%, rgba(249,115,22,0.10) 0%, transparent 65%)',
              }}
            />
          )}

          {emberCount > 0 &&
            EMBER_SEEDS.slice(0, emberCount).map((e, idx) => (
              <span
                key={idx}
                className="absolute -bottom-3 rounded-full animate-ember-rise"
                style={{
                  left: e.left,
                  width: `${e.size}px`,
                  height: `${e.size}px`,
                  background: idx % 3 === 0 ? '#A78BFA' : '#F97316',
                  boxShadow: idx % 3 === 0 ? '0 0 8px rgba(167,139,250,0.6)' : '0 0 8px rgba(249,115,22,0.7)',
                  animationDelay: e.delay,
                  animationDuration: e.dur,
                }}
              />
            ))}
        </div>
      )}

      {/* Witch (z-[2] behind foreground) & Top-down Spider (z-30 safe edge) */}
      {mounted && (
        <HauntedCreatures
          pathname={pathname}
          effectsEnabled={effectsEnabled}
          effectivePreset={effectivePreset}
          prefersReducedMotion={prefersReducedMotion}
          previewInSettings={previewInSettings}
          witchConfig={witchConfig}
          spiderConfig={spiderConfig}
        />
      )}

      {children}
    </AtmosphereContext.Provider>
  );
}

export function useAtmosphere(): AtmosphereContextValue {
  const ctx = useContext(AtmosphereContext);
  if (!ctx) {
    return {
      preset: 'haunted',
      effectivePreset: 'calm',
      setPreset: () => {},
      effectsEnabled: true,
      setEffectsEnabled: () => {},
      motionMode: 'system',
      setMotionMode: () => {},
      prefersReducedMotion: false,
      smoothScrollEnabled: true,
      setSmoothScrollEnabled: () => {},
      hapticsEnabled: true,
      setHapticsEnabled: () => {},
      vibrationEnabled: false,
      setVibrationEnabled: () => {},
      previewInSettings: false,
      setPreviewInSettings: () => {},
      witchConfig: DEFAULT_WITCH_CONFIG,
      setWitchConfig: () => {},
      spiderConfig: DEFAULT_SPIDER_CONFIG,
      setSpiderConfig: () => {},
      resetCreatureConfigs: () => {},
      routeLabel: 'REPOSOUL',
    };
  }
  return ctx;
}
