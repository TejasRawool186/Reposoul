'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';

/** Tombstone color palette — adapted from github-graveyard reference (MIT, lassiecoder) */
const STONE_COLORS = [
  '#1a2730', // dark slate (REPOSOUL dark variant of mist)
  '#1a2d1a', // dark forest green (dark mint)
  '#2d1a0f', // deep ember (dark pumpkin)
  '#1f1e18', // dark bone
  '#1e1a2d', // dark lilac
  '#1a2228', // dark haze
];

/** Accent tints for text/stats bar */
const STONE_ACCENTS = [
  'rgba(164,173,178,0.15)',
  'rgba(183,239,158,0.12)',
  'rgba(240,106,58,0.15)',
  'rgba(244,236,223,0.10)',
  'rgba(205,189,243,0.12)',
  'rgba(143,162,171,0.12)',
];

const STONE_BORDER = [
  'rgba(164,173,178,0.2)',
  'rgba(183,239,158,0.18)',
  'rgba(240,106,58,0.22)',
  'rgba(244,236,223,0.15)',
  'rgba(205,189,243,0.18)',
  'rgba(143,162,171,0.18)',
];

const STONE_TEXT = [
  '#a4adb2',
  '#b7ef9e',
  '#f06a3a',
  '#f4ecdf',
  '#cdbdf3',
  '#8fa2ab',
];

type StoneShape = 'round' | 'gothic' | 'slab';
const SHAPES: StoneShape[] = ['gothic', 'round', 'slab', 'gothic', 'round', 'slab'];

function timeAgo(date: string): string {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
  if (days < 30)  return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${(days / 365).toFixed(1)}y ago`;
}

function compact(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n);
}

/** Deterministic "cause of death" from repository data — same repo, same cause */
function causeOfDeath(name: string, pushedAt: string, openIssues: number, archived: boolean): string {
  const days = Math.floor((Date.now() - new Date(pushedAt).getTime()) / 86400000);
  const h = name.split('').reduce((acc, c) => ((acc << 5) - acc + c.charCodeAt(0)) | 0, 0);
  if (archived) return 'Formally archived by its creator';
  if (name.match(/v\d+$|v2|v3|-next|-rewrite|-new/i)) return 'Replaced by its own sequel';
  if (name.match(/todo|test|demo|example|sample|try|poc/i)) return 'Proof of concept, never productionised';
  if (name.match(/learn|tutorial|practice|study|course|lesson/i)) return 'Learning exercise, abandoned after the lesson';
  if (name.match(/bot|scraper|crawler|hack|util/i) && days > 365) return 'Automation script left running in memory';
  if (openIssues > 100) return 'Buried under unresolved issues';
  if (days > 1460) return `Silent for ${Math.round(days / 365)} years`;
  if (days > 730)  return 'Maintainer moved on without a word';
  const reasons = [
    'Dependencies outgrew the project',
    'The developer discovered a better approach',
    'Real life intervened at a critical commit',
    'Shipped once, never touched again',
    'Open issues outnumbered contributors',
    'Refactor started, never finished',
  ];
  return reasons[Math.abs(h) % reasons.length];
}

interface Repo {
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
  repo: Repo;
  index?: number;
  onSave?: (repo: Repo) => void;
  isSaved?: boolean;
}

export function GraveyardCard({ repo, index = 0, onSave, isSaved }: GraveyardCardProps) {
  const [owner, name] = repo.full_name.split('/');
  const ci = index % STONE_COLORS.length;
  const shape = SHAPES[ci];
  const tilt = useMemo(() => ((index * 7919 + 13) % 5) - 2, [index]); // -2 to +2 degrees
  const staleDays = Math.floor((Date.now() - new Date(repo.pushed_at).getTime()) / 86400000);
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
            <ellipse cx="30" cy="35" rx="22" ry="28" fill={STONE_TEXT[ci]} fillOpacity="0.6"/>
            <circle cx="22" cy="30" r="4" fill="#09090B"/>
            <circle cx="38" cy="30" r="4" fill="#09090B"/>
            <path d="M20 50 Q22 54 26 50 Q30 46 34 50 Q38 54 40 50" stroke="#09090B" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
            {/* wavy bottom */}
            <path d="M8 63 Q14 70 22 63 Q30 56 38 63 Q46 70 52 63 L52 80 L8 80 Z" fill={STONE_TEXT[ci]} fillOpacity="0.6"/>
          </svg>
        </div>

        {/* Tombstone face */}
        <div
          className={`relative z-10 flex flex-col items-center text-center p-4 pb-5 min-h-[260px] border ${shapeClass}`}
          style={{
            background: `radial-gradient(ellipse at 30% 10%, ${STONE_ACCENTS[ci]}, transparent 70%), ${STONE_COLORS[ci]}`,
            borderColor: STONE_BORDER[ci],
          }}
          role="article"
          aria-label={`${repo.full_name}. Cause of death: ${cause}`}
        >
          {/* R.I.P. */}
          <div
            className="font-display text-xs tracking-widest mb-2 opacity-60"
            style={{ color: STONE_TEXT[ci] }}
          >
            R.I.P.
          </div>

          {/* Repo name */}
          <Link
            href={`/investigate/${owner}/${name}`}
            className="font-display text-lg leading-tight break-words max-w-full hover:opacity-80 transition-opacity"
            style={{ color: STONE_TEXT[ci], fontSize: name.length > 20 ? '0.9rem' : undefined }}
          >
            {name}
          </Link>

          {/* Owner + dates */}
          <div className="text-text-muted text-xs mt-1 font-mono">
            {owner}
          </div>
          <div
            className="text-xs font-mono tracking-wider mt-1 opacity-70"
            style={{ color: STONE_TEXT[ci] }}
          >
            last seen {timeAgo(repo.pushed_at)}
          </div>

          {/* Cause of death */}
          <div className="mt-3 flex flex-col gap-0.5">
            <div
              className="text-xs font-semibold uppercase tracking-widest opacity-50"
              style={{ color: STONE_TEXT[ci], fontSize: '8px' }}
            >
              Cause of death
            </div>
            <p
              className="font-display-italic text-sm leading-snug"
              style={{ color: STONE_TEXT[ci], fontSize: '13px' }}
            >
              {cause}
            </p>
          </div>

          {/* Description */}
          {repo.description && (
            <p className="text-text-muted text-xs mt-2 leading-relaxed line-clamp-2 opacity-80">
              {repo.description}
            </p>
          )}

          <div className="flex-1" />

          {/* Stats bar */}
          <div
            className="mt-3 flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
            style={{ background: STONE_ACCENTS[ci], color: STONE_TEXT[ci] }}
          >
            {repo.language && (
              <span className="flex items-center gap-1 opacity-90">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {repo.language}
              </span>
            )}
            <span title={`${repo.stargazers_count} mourners`}>⭐ {compact(repo.stargazers_count)}</span>
            {repo.archived && <span className="opacity-70">archived</span>}
          </div>
        </div>
      </div>

      {/* Dirt mound */}
      <div className="stone-mound w-full" />

      {/* Actions */}
      <div className="mt-3 flex gap-1.5 text-xs">
        <Link
          href={`/investigate/${owner}/${name}`}
          className="px-2.5 py-1 rounded border border-border text-text-muted hover:border-primary/40 hover:text-primary transition-colors"
        >
          Autopsy →
        </Link>
        <Link
          href={`/blueprint/${owner}/${name}`}
          className="px-2.5 py-1 rounded border border-border text-text-muted hover:border-primary/40 hover:text-primary transition-colors"
        >
          Revive
        </Link>
        {onSave && (
          <button
            onClick={() => onSave(repo)}
            className={`px-2.5 py-1 rounded border transition-colors ${
              isSaved
                ? 'border-warning/40 text-warning'
                : 'border-border text-text-muted hover:border-primary/40 hover:text-primary'
            }`}
            title={isSaved ? 'Remove from preserved souls' : 'Preserve this soul'}
          >
            {isSaved ? '★' : '☆'}
          </button>
        )}
      </div>
    </div>
  );
}
