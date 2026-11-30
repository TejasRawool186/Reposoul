import { describe, it, expect, vi } from 'vitest';
import {
  HauntedAudioController,
  DEFAULT_HAUNTED_AUDIO_SETTINGS,
  sanitizeHauntedAudioSettings,
  type AudioElementLike,
} from '../../../web/lib/haunted-audio';

function createMockAudioFactory(options?: { rejectPlay?: boolean }) {
  const created: Record<string, AudioElementLike & { playCount: number; pauseCount: number }> = {};

  const factory = (src: string) => {
    const listeners: Record<string, Array<() => void>> = {};
    const audio = {
      src,
      loop: false,
      volume: 1,
      currentTime: 0,
      paused: true,
      playCount: 0,
      pauseCount: 0,
      play: vi.fn(async () => {
        audio.playCount += 1;
        if (options?.rejectPlay) {
          throw new Error('NotAllowedError: play() failed because user did not interact');
        }
        audio.paused = false;
      }),
      pause: vi.fn(() => {
        audio.pauseCount += 1;
        audio.paused = true;
      }),
      addEventListener: vi.fn((event: string, fn: () => void) => {
        listeners[event] = listeners[event] ?? [];
        listeners[event].push(fn);
      }),
      removeEventListener: vi.fn((event: string, fn: () => void) => {
        listeners[event] = (listeners[event] ?? []).filter(h => h !== fn);
      }),
      emitEnded() {
        audio.paused = true;
        (listeners['ended'] ?? []).forEach(fn => fn());
      },
    };
    created[src] = audio;
    return audio;
  };

  return { factory, created };
}

describe('HauntedAudioController', () => {
  it('starts with masterEnabled=true by default and waits for user interaction before playing', async () => {
    const { factory, created } = createMockAudioFactory();
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);

    expect(ctrl.getSnapshot().settings.masterEnabled).toBe(true);
    expect(ctrl.getSnapshot().interactedInSession).toBe(false);

    // Before first user gesture, allocates no audio elements and does not autoplay
    const playedBeforeGesture = await ctrl.playSound('witch');
    expect(playedBeforeGesture).toBe(false);
    expect(Object.keys(created)).toHaveLength(0);
    expect(ctrl.getSnapshot().activeSound).toBeNull();

    // Turning sound explicitly off keeps audio silent even after gesture
    ctrl.setMasterEnabled(false, true);
    expect(await ctrl.playSound('witch')).toBe(false);
    expect(Object.keys(created)).toHaveLength(0);
  });

  it('does not autoplay when returning visitor has saved masterEnabled=true until new page interaction', async () => {
    const { factory, created } = createMockAudioFactory();
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);
    const saved = sanitizeHauntedAudioSettings(
      JSON.stringify({ masterEnabled: true, witchEnabled: true, spiderEnabled: true }),
    );
    ctrl.restoreSettings(saved);

    // Before user gesture in new session
    expect(await ctrl.playSound('witch')).toBe(false);
    expect(Object.keys(created)).toHaveLength(0);

    // After explicit interaction
    ctrl.markUserInteraction();
    expect(await ctrl.playSound('witch')).toBe(true);
    expect(created['/mascot/witch_laugh.mp3']?.playCount).toBe(1);
    expect(ctrl.getSnapshot().activeSound).toBe('witch');
  });

  it('prevents duplicate witch audio playback during the same active flight', async () => {
    const { factory, created } = createMockAudioFactory();
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);
    ctrl.setMasterEnabled(true, true);

    expect(await ctrl.playSound('witch')).toBe(true);
    expect(await ctrl.playSound('witch')).toBe(false);
    expect(created['/mascot/witch_laugh.mp3']?.playCount).toBe(1);

    // After audio ends naturally, a new flight may trigger it again
    (created['/mascot/witch_laugh.mp3'] as unknown as { emitEnded: () => void }).emitEnded();
    expect(ctrl.getSnapshot().activeSound).toBeNull();
    expect(await ctrl.playSound('witch')).toBe(true);
    expect(created['/mascot/witch_laugh.mp3']?.playCount).toBe(2);
  });

  it('enforces single-active-sound policy so witch and spider never overlap', async () => {
    const { factory, created } = createMockAudioFactory();
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);
    ctrl.setMasterEnabled(true, true);

    // Start witch laugh
    expect(await ctrl.playSound('witch')).toBe(true);
    expect(ctrl.getSnapshot().activeSound).toBe('witch');
    expect(created['/mascot/witch_laugh.mp3']?.paused).toBe(false);

    // Spider encounter starts approaching -> must stop witch cleanly before spider starts
    expect(await ctrl.playSound('spider')).toBe(true);
    expect(created['/mascot/witch_laugh.mp3']?.paused).toBe(true);
    expect(created['/mascot/witch_laugh.mp3']?.currentTime).toBe(0);
    expect(created['/mascot/spider-walking.mp3']?.paused).toBe(false);
    expect(ctrl.getSnapshot().activeSound).toBe('spider');

    // Reverse: witch flies while spider crawling -> must stop spider first
    expect(await ctrl.playSound('witch')).toBe(true);
    expect(created['/mascot/spider-walking.mp3']?.paused).toBe(true);
    expect(ctrl.getSnapshot().activeSound).toBe('witch');
  });

  it('stops spider audio cleanly on dissolve boundary and resets time without looping', async () => {
    const { factory, created } = createMockAudioFactory();
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);
    ctrl.setMasterEnabled(true, true);

    expect(await ctrl.playSound('spider')).toBe(true);
    const spiderAudio = created['/mascot/spider-walking.mp3'];
    expect(spiderAudio.loop).toBe(false);

    ctrl.stopSound('spider');
    expect(spiderAudio.paused).toBe(true);
    expect(spiderAudio.currentTime).toBe(0);
    expect(ctrl.getSnapshot().activeSound).toBeNull();
  });

  it('respects independent witch-only and spider-only mutes and master mute', async () => {
    const { factory, created } = createMockAudioFactory();
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);
    ctrl.setMasterEnabled(true, true);

    // Witch-only mute
    ctrl.setSoundEnabled('witch', false, true);
    expect(await ctrl.playSound('witch')).toBe(false);
    expect(await ctrl.playSound('spider')).toBe(true);

    // Spider-only mute stops active spider
    ctrl.setSoundEnabled('spider', false, true);
    expect(created['/mascot/spider-walking.mp3']?.paused).toBe(true);
    expect(ctrl.getSnapshot().activeSound).toBeNull();

    // Master mute immediately stops active sound
    ctrl.setSoundEnabled('witch', true, true);
    expect(await ctrl.playSound('witch')).toBe(true);
    ctrl.setMasterEnabled(false, true);
    expect(created['/mascot/witch_laugh.mp3']?.paused).toBe(true);
    expect(ctrl.getSnapshot().activeSound).toBeNull();
  });

  it('handles browser autoplay rejection gracefully and disposes cleanly', async () => {
    const { factory } = createMockAudioFactory({ rejectPlay: true });
    const ctrl = new HauntedAudioController(DEFAULT_HAUNTED_AUDIO_SETTINGS, factory);
    ctrl.setMasterEnabled(true, true);

    expect(await ctrl.playSound('witch')).toBe(false);
    expect(ctrl.getSnapshot().activeSound).toBeNull();
    expect(ctrl.getSnapshot().autoplayBlocked).toBe(true);

    ctrl.dispose();
    expect(await ctrl.playSound('spider')).toBe(false);
  });
});

