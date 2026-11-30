'use client';

import { useAtmosphere } from './AtmosphereProvider';

/**
 * Compatibility layer preserved for callers importing AtmosphereLayer or useCalmMode.
 * Atmospheric rendering is centralized in AtmosphereProvider at the root layout.
 */
export function AtmosphereLayer() {
  return null;
}

export function useCalmMode(): [boolean, () => void] {
  const { preset, setPreset, effectsEnabled, setEffectsEnabled } = useAtmosphere();
  const isCalm = !effectsEnabled || preset === 'calm';
  const toggle = () => {
    if (isCalm) {
      setEffectsEnabled(true);
      setPreset('haunted');
    } else {
      setPreset('calm');
    }
  };
  return [isCalm, toggle];
}
