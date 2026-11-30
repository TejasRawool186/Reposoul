export interface HauntedAudioSettings {
  masterEnabled: boolean;
  witchEnabled: boolean;
  spiderEnabled: boolean;
}

export type HauntedSound = 'witch' | 'spider';

export interface AudioElementLike {
  src: string;
  loop: boolean;
  volume: number;
  currentTime: number;
  paused: boolean;
  play: () => Promise<void> | void;
  pause: () => void;
  addEventListener?: (event: string, listener: () => void) => void;
  removeEventListener?: (event: string, listener: () => void) => void;
}

export interface HauntedAudioSnapshot {
  settings: HauntedAudioSettings;
  activeSound: HauntedSound | null;
  interactedInSession: boolean;
  autoplayBlocked: boolean;
}

export const HAUNTED_AUDIO_STORAGE_KEY = 'reposoul:haunted-audio';

export const DEFAULT_HAUNTED_AUDIO_SETTINGS: HauntedAudioSettings = {
  masterEnabled: true,
  witchEnabled: true,
  spiderEnabled: true,
};

/** Measured file metadata from ffprobe/ffmpeg inspection of public/mascot/*.mp3 */
export const HAUNTED_AUDIO_ASSETS: Record<
  HauntedSound,
  { src: string; durationMs: number; volume: number; loop: boolean }
> = {
  witch: {
    src: '/mascot/witch_laugh.mp3',
    durationMs: 3461,
    volume: 0.62,
    loop: false,
  },
  spider: {
    src: '/mascot/spider-walking.mp3',
    durationMs: 4676,
    volume: 0.58,
    loop: false,
  },
};

export function sanitizeHauntedAudioSettings(raw: string | null): HauntedAudioSettings {
  if (!raw) return DEFAULT_HAUNTED_AUDIO_SETTINGS;
  try {
    const parsed = JSON.parse(raw);
    return {
      masterEnabled:
        typeof parsed.masterEnabled === 'boolean'
          ? parsed.masterEnabled
          : DEFAULT_HAUNTED_AUDIO_SETTINGS.masterEnabled,
      witchEnabled:
        typeof parsed.witchEnabled === 'boolean'
          ? parsed.witchEnabled
          : DEFAULT_HAUNTED_AUDIO_SETTINGS.witchEnabled,
      spiderEnabled:
        typeof parsed.spiderEnabled === 'boolean'
          ? parsed.spiderEnabled
          : DEFAULT_HAUNTED_AUDIO_SETTINGS.spiderEnabled,
    };
  } catch {
    return DEFAULT_HAUNTED_AUDIO_SETTINGS;
  }
}

type AudioFactory = (src: string) => AudioElementLike;

function defaultAudioFactory(src: string): AudioElementLike {
  const audio = new Audio(src);
  audio.preload = 'none';
  return audio;
}

/**
 * Reusable single-active-sound controller for landing creature audio effects.
 *
 * Enforces:
 * - Mutual exclusion (witch and spider sounds never play simultaneously).
 * - Lazily instantiated, reused Audio instances (no per-render allocation, no preload noise when muted).
 * - Explicit user gesture unlock before automatic encounter playback even when returning visitors
 *   have saved preferences (`masterEnabled: true`) stored locally.
 * - Clean handling of browser autoplay Promise rejections.
 */
export class HauntedAudioController {
  private settings: HauntedAudioSettings;
  private activeSound: HauntedSound | null = null;
  private interactedInSession = false;
  private autoplayBlocked = false;
  private disposed = false;

  private instances: Partial<Record<HauntedSound, AudioElementLike>> = {};
  private endedHandlers: Partial<Record<HauntedSound, () => void>> = {};
  private listeners = new Set<(snap: HauntedAudioSnapshot) => void>();
  private createAudio: AudioFactory;

  constructor(
    initialSettings: HauntedAudioSettings = DEFAULT_HAUNTED_AUDIO_SETTINGS,
    createAudio: AudioFactory = defaultAudioFactory,
  ) {
    this.settings = { ...initialSettings };
    this.createAudio = createAudio;
  }

  subscribe(listener: (snap: HauntedAudioSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): HauntedAudioSnapshot {
    return {
      settings: { ...this.settings },
      activeSound: this.activeSound,
      interactedInSession: this.interactedInSession,
      autoplayBlocked: this.autoplayBlocked,
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach(fn => fn(snap));
  }

  /**
   * Restores saved preferences without unlocking playback for the current page session.
   */
  restoreSettings(saved: HauntedAudioSettings): void {
    this.settings = { ...saved };
    if (!this.settings.masterEnabled) {
      this.stopAllSounds();
    } else {
      this.emit();
    }
  }

  /**
   * Marks an explicit user interaction so enabled sound cues are allowed to play.
   */
  markUserInteraction(): void {
    if (this.disposed || this.interactedInSession) return;
    this.interactedInSession = true;
    this.autoplayBlocked = false;
    this.emit();
  }

  setMasterEnabled(enabled: boolean, fromUserGesture = false): void {
    if (fromUserGesture) {
      this.interactedInSession = true;
      this.autoplayBlocked = false;
    }
    this.settings = { ...this.settings, masterEnabled: enabled };
    if (!enabled) {
      this.stopAllSounds();
    } else {
      this.emit();
    }
  }

  setSoundEnabled(sound: HauntedSound, enabled: boolean, fromUserGesture = false): void {
    if (fromUserGesture) {
      this.interactedInSession = true;
      this.autoplayBlocked = false;
    }
    if (sound === 'witch') {
      this.settings = { ...this.settings, witchEnabled: enabled };
    } else {
      this.settings = { ...this.settings, spiderEnabled: enabled };
    }
    if (!enabled && this.activeSound === sound) {
      this.stopSound(sound);
    } else {
      this.emit();
    }
  }

  isSoundAllowed(sound: HauntedSound): boolean {
    if (this.disposed || !this.settings.masterEnabled || !this.interactedInSession) {
      return false;
    }
    return sound === 'witch' ? this.settings.witchEnabled : this.settings.spiderEnabled;
  }

  private getOrCreateInstance(sound: HauntedSound): AudioElementLike {
    const existing = this.instances[sound];
    if (existing) return existing;

    const meta = HAUNTED_AUDIO_ASSETS[sound];
    const audio = this.createAudio(meta.src);
    audio.loop = meta.loop;
    audio.volume = meta.volume;

    const onEnded = () => {
      if (this.activeSound === sound) {
        this.activeSound = null;
        this.emit();
      }
    };
    audio.addEventListener?.('ended', onEnded);

    this.instances[sound] = audio;
    this.endedHandlers[sound] = onEnded;
    return audio;
  }

  async playSound(sound: HauntedSound): Promise<boolean> {
    if (!this.isSoundAllowed(sound)) {
      return false;
    }

    // Prevent overlapping playback of the same sound while active
    const current = this.instances[sound];
    if (this.activeSound === sound && current && !current.paused) {
      return false;
    }

    // Single-active-sound policy: stop any other sound first
    const other: HauntedSound = sound === 'witch' ? 'spider' : 'witch';
    this.stopSoundInternal(other);

    const audio = this.getOrCreateInstance(sound);
    const meta = HAUNTED_AUDIO_ASSETS[sound];
    audio.loop = meta.loop;
    audio.volume = meta.volume;
    try {
      audio.currentTime = 0;
    } catch {}

    this.activeSound = sound;
    this.autoplayBlocked = false;
    this.emit();

    try {
      const result = audio.play();
      if (result && typeof (result as Promise<void>).then === 'function') {
        await result;
      }
      // Guard against stop() having been called while awaiting play()
      if (this.disposed || this.activeSound !== sound) {
        this.stopSoundInternal(sound);
        return false;
      }
      return true;
    } catch {
      if (this.activeSound === sound) {
        this.activeSound = null;
      }
      this.autoplayBlocked = true;
      this.emit();
      return false;
    }
  }

  private stopSoundInternal(sound: HauntedSound): void {
    const audio = this.instances[sound];
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
    }
    if (this.activeSound === sound) {
      this.activeSound = null;
    }
  }

  stopSound(sound: HauntedSound): void {
    const hadActive = this.activeSound === sound;
    this.stopSoundInternal(sound);
    if (hadActive) {
      this.emit();
    }
  }

  stopAllSounds(): void {
    const hadActive = this.activeSound !== null;
    this.stopSoundInternal('witch');
    this.stopSoundInternal('spider');
    this.activeSound = null;
    if (hadActive) {
      this.emit();
    } else {
      this.emit();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.stopSoundInternal('witch');
    this.stopSoundInternal('spider');
    for (const key of ['witch', 'spider'] as HauntedSound[]) {
      const audio = this.instances[key];
      const handler = this.endedHandlers[key];
      if (audio && handler) {
        audio.removeEventListener?.('ended', handler);
      }
      if (audio) {
        try {
          audio.src = '';
        } catch {}
      }
    }
    this.instances = {};
    this.endedHandlers = {};
    this.listeners.clear();
  }
}

