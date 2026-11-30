/**
 * Deterministic numeric, date, and repository formatting helpers.
 * Ensures UI surfaces never display raw floating-point artifacts.
 */

/**
 * Clamp and round a numeric score (0–100) to an integer or specified decimals.
 */
export function formatScore(value: number | null | undefined, decimals = 0): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    return 0;
  }
  const clamped = Math.min(100, Math.max(0, value));
  if (decimals <= 0) return Math.round(clamped);
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

/**
 * Format compact star/fork counts (e.g., 12400 -> 12.4k).
 */
export function formatCompactNumber(value: number | null | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}k`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return value.toLocaleString();
}

/**
 * Format an ISO timestamp or days count into readable elapsed time.
 */
export function formatTimeAgo(dateIso: string | null | undefined): string {
  if (!dateIso) return 'unknown';
  const time = new Date(dateIso).getTime();
  if (Number.isNaN(time)) return 'unknown';
  const days = Math.max(0, Math.floor((Date.now() - time) / 86_400_000));
  if (days < 1) return 'today';
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${(days / 365).toFixed(1)}y ago`;
}

/**
 * Format last commit age in days to human-readable years/months/days.
 */
export function formatAgeFromDays(days: number | null | undefined): string {
  if (typeof days !== 'number' || Number.isNaN(days) || days < 0) return '—';
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

/**
 * Extract owner and repo name from "owner/repo" or GitHub URL.
 */
export function parseOwnerRepo(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/(?:https?:\/\/)?github\.com\/([^/\s]+)\/([^/\s#?]+?)(?:\.git)?\/?$/i);
  if (urlMatch) return { owner: urlMatch[1], repo: urlMatch[2] };
  const slugMatch = trimmed.match(/^([a-zA-Z0-9._-]+)\/([a-zA-Z0-9._-]+)$/);
  if (slugMatch) return { owner: slugMatch[1], repo: slugMatch[2] };
  return null;
}

