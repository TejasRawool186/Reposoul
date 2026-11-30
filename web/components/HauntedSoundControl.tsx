'use client';

import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useAtmosphere } from '@/components/AtmosphereProvider';
import { triggerHaptic } from '@/lib/haptics';

/**
 * Single-icon haunted sound toggle placed at the top-right corner of the landing page.
 *
 * - Starts enabled (`masterEnabled: true`) and awaits the visitor's first interaction
 *   before browser playback unlocks.
 * - One click/tap toggles all creature sound effects on or off.
 */
export function HauntedSoundControl() {
  const { audioSettings, activeSound, setMasterAudioEnabled } = useAtmosphere();
  const soundOn = audioSettings.masterEnabled;

  return (
    <button
      type="button"
      data-component="haunted-sound-control"
      onClick={() => {
        triggerHaptic('tap');
        setMasterAudioEnabled(!soundOn);
      }}
      aria-pressed={soundOn}
      aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
      title={soundOn ? 'Sound effects on (click to mute)' : 'Sound effects muted (click to turn on)'}
      className={`tactile-btn relative inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
        soundOn
          ? 'border-primary/45 bg-primary/10 text-primary hover:bg-primary/20'
          : 'border-border bg-surface text-text-muted hover:text-text-primary hover:border-border-hover'
      }`}
    >
      {soundOn ? (
        <Volume2 className="w-4 h-4" aria-hidden="true" />
      ) : (
        <VolumeX className="w-4 h-4" aria-hidden="true" />
      )}
      {activeSound && soundOn && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-primary animate-pulse"
        />
      )}
    </button>
  );
}
