import { formatAgeFromDays, formatCompactNumber } from '@/lib/format';

export interface GraveyardRepo {
  full_name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  pushed_at: string;
  archived: boolean;
  open_issues_count?: number;
  license: { name: string } | null;
}

/**
 * Accepts either a full GitHub GraveyardRepo or a trimmed landing showcase
 * descriptor with pre-resolved silence age / cause / counts.
 */
export interface TombstoneRepository {
  full_name: string;
  language?: string | null;
  stargazers_count?: number | null;
  forks_count?: number | null;
  pushed_at?: string | null;
  archived?: boolean;
  open_issues_count?: number;
  silenceLabel?: string | null;
  causeOfDeath?: string | null;
}

/** Deterministic "cause of death" from repository data — same repo, same cause */
export function causeOfDeath(
  name: string,
  pushedAt: string,
  openIssues: number,
  archived: boolean,
): string {
  const days = Math.floor((Date.now() - new Date(pushedAt).getTime()) / 86_400_000);
  const h = name.split('').reduce((acc, c) => ((acc << 5) - acc + c.charCodeAt(0)) | 0, 0);
  if (archived) return 'Formally archived by its creator';
  if (name.match(/v\d+$|v2|v3|-next|-rewrite|-new/i)) return 'Replaced by its own sequel';
  if (name.match(/todo|test|demo|example|sample|try|poc/i)) return 'Proof of concept, never productionised';
  if (name.match(/learn|tutorial|practice|study|course|lesson/i)) return 'Learning exercise, left after the lesson';
  if (name.match(/bot|scraper|crawler|hack|util/i) && days > 365) return 'Automation script left silent in memory';
  if (openIssues > 100) return 'Buried under unresolved issues';
  if (days > 1460) return `Silent for ${Math.round(days / 365)} years`;
  if (days > 730) return 'Maintainer moved on without a word';
  const reasons = [
    'Dependencies outgrew the project',
    'The developer moved to a newer stack',
    'Real life intervened at a critical commit',
    'Shipped once, never updated again',
    'Open issues outnumbered contributors',
    'Refactor started, never finished',
  ];
  return reasons[Math.abs(h) % reasons.length];
}

export interface ResolvedTombstoneData {
  owner: string;
  name: string;
  href: string;
  silenceText: string | null;
  cause: string | null;
  language: string | null;
  starsText: string | null;
  forksText: string | null;
}

/**
 * Extracts display-safe repository fields without fabricating missing values.
 */
export function resolveTombstoneData(repo: TombstoneRepository): ResolvedTombstoneData {
  const parts = repo.full_name.split('/').filter(Boolean);
  const owner = parts.length >= 2 ? parts[0] : '';
  const name = parts.length >= 2 ? parts.slice(1).join('/') : repo.full_name;
  const href = owner && name ? `/investigate/${owner}/${name}` : '/discover';

  let silenceText: string | null = repo.silenceLabel ?? null;
  if (!silenceText && repo.pushed_at) {
    const pushedMs = new Date(repo.pushed_at).getTime();
    if (!Number.isNaN(pushedMs)) {
      const days = Math.max(0, Math.floor((Date.now() - pushedMs) / 86_400_000));
      silenceText = `silent ${formatAgeFromDays(days)}`;
    }
  } else if (silenceText && !silenceText.toLowerCase().startsWith('silent')) {
    silenceText = `silent ${silenceText}`;
  }

  let cause: string | null = repo.causeOfDeath ?? null;
  if (!cause && repo.pushed_at && name) {
    cause = causeOfDeath(
      name,
      repo.pushed_at,
      repo.open_issues_count ?? 0,
      Boolean(repo.archived),
    );
  }

  const language = repo.language && repo.language.trim() ? repo.language.trim() : null;
  const starsText =
    typeof repo.stargazers_count === 'number' && !Number.isNaN(repo.stargazers_count)
      ? formatCompactNumber(repo.stargazers_count)
      : null;
  const forksText =
    typeof repo.forks_count === 'number' && !Number.isNaN(repo.forks_count)
      ? formatCompactNumber(repo.forks_count)
      : null;

  return { owner, name, href, silenceText, cause, language, starsText, forksText };
}

