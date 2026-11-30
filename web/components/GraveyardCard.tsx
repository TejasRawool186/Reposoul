'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Star, GitFork, Bookmark, ArrowRight } from 'lucide-react';
import { formatCompactNumber, formatTimeAgo } from '@/lib/format';
import { triggerHaptic } from '@/lib/haptics';

/** Tombstone color palette — adapted from github-graveyard reference (MIT, lassiecoder) */
const STONE_COLORS = [
  '#1a2730',
  '#1a2d1a',
  '#2d1a0f',
  '#1f1e18',
  '#1e1a2d',
  '#1a2228',
];

const STONE_ACCENTS = [
  'rgba(164,173,178,0.16)',
  'rgba(183,239,158,0.13)',
  'rgba(240,106,58,0.16)',
  'rgba(244,236,223,0.11)',
  'rgba(205,189,243,0.14)',
  'rgba(143,162,171,0.13)',
];

const STONE_BORDER = [
  'rgba(164,173,178,0.24)',
  'rgba(183,239,158,0.22)',
  'rgba(240,106,58,0.26)',
  'rgba(244,236,223,0.18)',
  'rgba(205,189,243,0.22)',
  'rgba(143,162,171,0.22)',
];

const STONE_TEXT = [
  '#c8d0d4',
  '#c7f4b2',
  '#fb923c',
  '#f4ecdf',
  '#d8cbf7',
  '#b4c3ca',
];

type StoneShape = 'round' | 'gothic' | 'slab';
const SHAPES: StoneShape[] = ['gothic', 'round', 'slab', 'gothic', 'round', 'slab'];

/** Deterministic "cause of death" from repository data — same repo, same cause */
function causeOfDeath(name: string, pushedAt: string, openIssues: number, archived: boolean): string {
  const days = Math.floor((Date.now() - new Date(pushedAt).getTime()) / 86_400_000);
  const h = name.split('').reduce((acc, c) => ((acc << 5) - acc + c.charCodeAt(0)) | 0, 0);
  if (archived) return 'Formally archived by its creator';
  if (name.match(/v\d+$|v2|v3|-next|-rewrite|-new/i)) return 'Replaced by its own sequel';
  if (name.match(/todo|test|demo|example|sample|try|poc/i)) return 'Proof of concept, never productionised';
  if (name.match(/learn|tutorial|practice|study|course|lesson/i)) return 'Learning exercise, left after the lesson';
  if (name.match(/bot|scraper|crawler|hack|util/i) && days > 365) return 'Automation script left silent in memory';
  if (openIssues > 100) return 'Buried under unresolved issues';
  if (days > 1460) return `Silent for ${Math.round(days / 365)} years`;
  if (days > 730)  return 'Maintainer moved on without a word';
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

interface GraveyardCardProps {
  repo: GraveyardRepo;
  index?: number;
  onSave?: (repo: GraveyardRepo) => void;
  isSaved?: boolean;
}

export function GraveyardCard({ repo, index = 0, onSave, isSaved }: GraveyardCardProps) {
  const [owner, name] = repo.full_name.split('/');
  const ci = index % STONE_COLORS.length;
  const shape = SHAPES[ci];
  const tilt = useMemo(() => ((index * 7919 + 13) % 5) - 2, [index]);
  const cause = causeOfDeath(name, repo.pushed_at, repo.open_issues_count ?? 0, repo.archived);

  const shapeClass = {
    round:  'stone-round',
    gothic: 'stone-gothic',
    slab:   'stone-slab',
  }[shape];

  return (
    <div
      className="plot flex flex-col items-center"
      style={{ '--i': index } as React.CSSProperties}
    >
      <div
        className="stone-wrap relative w-full"
        style={{ '--tilt': tilt } as React.CSSProperties}
      >
        {/* Ghost peeker */}
        <div className="stone-peeker select-none" aria-hidden>
          <svg viewBox="0 0 60 80" fill="none" xmlns="http://www.w3.org/2000/svg">
            <ellipse cx="30" cy="35" rx="22" ry="28" fill={STONE_TEXT[ci]} fillOpacity="0.62" />
            <circle cx="22" cy="30" r="4" fill="#09090B" />
            <circle cx="38" cy="30" r="4" fill="#09090B" />
            <path d="M20 50 Q22 54 26 50 Q30 46 34 50 Q38 54 40 50" stroke="#09090B" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <path d="M8 63 Q14 70 22 63 Q30 56 38 63 Q46 70 52 63 L52 80 L8 80 Z" fill={STONE_TEXT[ci]} fillOpacity="0.62" />
          </svg>
        </div>

        {/* Tombstone face */}
        <article
          className={`relative z-10 flex flex-col items-center text-center p-4 pb-5 min-h-[270px] border ${shapeClass}`}
          style={{
            background: `radial-gradient(ellipse at 30% 10%, ${STONE_ACCENTS[ci]}, transparent 70%), ${STONE_COLORS[ci]}`,
            borderColor: STONE_BORDER[ci],
          }}
          aria-label={`${repo.full_name}. Cause of death: ${cause}`}
        >
          <div
            className="font-display text-xs tracking-widest mb-1.5 opacity-70"
            style={{ color: STONE_TEXT[ci] }}
          >
            R.I.P.
          </div>

          <Link
            href={`/investigate/${owner}/${name}`}
            onClick={() => triggerHaptic('card')}
            className="font-display text-lg leading-tight break-words max-w-full hover:underline transition-opacity"
            style={{ color: STONE_TEXT[ci], fontSize: name.length > 20 ? '0.95rem' : undefined }}
          >
            {name}
          </Link>

          <div className="text-text-secondary text-xs mt-1 font-mono truncate max-w-full">
            {owner}
          </div>

          <div
            className="text-[11px] font-mono tracking-wider mt-1 opacity-85"
            style={{ color: STONE_TEXT[ci] }}
          >
            last commit {formatTimeAgo(repo.pushed_at)}
          </div>

          <div className="mt-3 flex flex-col gap-0.5">
            <div
              className="text-[10px] font-semibold uppercase tracking-widest opacity-70"
              style={{ color: STONE_TEXT[ci] }}
            >
              Cause of death
            </div>
            <p
              className="font-display-italic text-[13px] leading-snug"
              style={{ color: STONE_TEXT[ci] }}
            >
              {cause}
            </p>
          </div>

          {repo.description && (
            <p className="text-text-secondary text-xs mt-2 leading-relaxed line-clamp-2">
              {repo.description}
            </p>
          )}

          <div className="flex-1" />

          {/* Evidence stats pill: language, stars, forks */}
          <div
            className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full px-3 py-1 text-[11px] font-medium"
            style={{ background: STONE_ACCENTS[ci], color: STONE_TEXT[ci] }}
          >
            {repo.language && (
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                {repo.language}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-mono" title={`${repo.stargazers_count} stars`}>
              <Star className="w-3 h-3" aria-hidden />
              {formatCompactNumber(repo.stargazers_count)}
            </span>
            <span className="inline-flex items-center gap-1 font-mono" title={`${repo.forks_count} forks`}>
              <GitFork className="w-3 h-3" aria-hidden />
              {formatCompactNumber(repo.forks_count)}
            </span>
            {repo.archived && <span className="opacity-80 uppercase text-[10px]">archived</span>}
          </div>
        </article>
      </div>

      {/* Dirt mound */}
      <div className="stone-mound w-full" aria-hidden />

      {/* Actions */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-xs">
        <Link
          href={`/investigate/${owner}/${name}`}
          onClick={() => triggerHaptic('tap')}
          className="tactile-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-border bg-surface text-text-secondary hover:border-primary/40 hover:text-primary transition-colors min-h-[34px]"
        >
          <span>Autopsy</span>
          <ArrowRight className="w-3 h-3" aria-hidden />
        </Link>
        <Link
          href={`/blueprint/${owner}/${name}`}
          onClick={() => triggerHaptic('tap')}
          className="tactile-btn inline-flex items-center px-2.5 py-1.5 rounded-md border border-border bg-surface text-text-secondary hover:border-primary/40 hover:text-primary transition-colors min-h-[34px]"
        >
          Revive
        </Link>
        {onSave && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('card');
              onSave(repo);
            }}
            className={`tactile-btn inline-flex items-center justify-center px-2.5 py-1.5 rounded-md border transition-colors min-h-[34px] min-w-[34px] ${
              isSaved
                ? 'border-warning/45 bg-warning/10 text-warning'
                : 'border-border bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
            }`}
            aria-label={isSaved ? `Remove ${repo.full_name} from preserved souls` : `Preserve ${repo.full_name}`}
            title={isSaved ? 'Remove from preserved souls' : 'Preserve this soul'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
