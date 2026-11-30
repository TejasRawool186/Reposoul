'use client';

/**
 * Web Haptics & Tactile Feedback utility.
 *
 * - Visual tactile feedback is handled via CSS (`tactile-btn` / `tactile-card`).
 * - Optional physical vibration uses the Web Vibration API when:
 *   1. Feature-detected (`typeof navigator?.vibrate === 'function'`)
 *   2. Explicitly enabled by the user (`reposoul:vibration-enabled === 'true'`)
 *   3. Triggered by a direct user gesture (never automatically on mount).
 */

export type HapticKind = 'tap' | 'card' | 'success' | 'warning' | 'error';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap:     8,
  card:    12,
  success: [10, 28, 14],
  warning: [14, 30, 14],
  error:   [20, 40, 20],
};

export function isVibrationSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function isVibrationEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('reposoul:vibration-enabled') === 'true';
}

export function isHapticsVisualEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem('reposoul:haptics-enabled') !== 'false';
}

export function triggerHaptic(kind: HapticKind = 'tap'): void {
  if (typeof window === 'undefined') return;
  if (!isVibrationSupported() || !isVibrationEnabled()) return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Ignore browser gesture-policy errors silently
  }
}

