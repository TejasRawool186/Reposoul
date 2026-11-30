'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X, ChevronDown, ChevronUp } from 'lucide-react';
import { SoulMascot, type SoulState } from './SoulMascot';
import { triggerHaptic } from '@/lib/haptics';

interface ContextGuidance {
  state: SoulState;
  text: string;
  tone: 'neutral' | 'curious' | 'warning' | 'success' | 'error';
}

function getContextGuidance(
  pathname: string,
  hasToken: boolean,
  hasWorkspaces: boolean,
  hasSavedRepos: boolean,
  hasError: boolean,
): ContextGuidance {
  if (hasError) {
    return {
      state: 'broken',
      text: 'Something fractured during the ritual. Inspect the diagnostics below to recover safely.',
      tone: 'error',
    };
  }
  if (pathname === '/dashboard') {
    if (!hasToken) {
      return {
        state: 'technician',
        text: 'Welcome to The Crypt. Connect a GitHub token in The Ritual to lift the 60 req/hr limit.',
        tone: 'warning',
      };
    }
    if (!hasWorkspaces && !hasSavedRepos) {
      return {
        state: 'sleeping',
        text: 'The crypt is quiet. Search The Graveyard or enter an owner/repo above to begin a resurrection.',
        tone: 'neutral',
      };
    }
    return {
      state: 'idle',
      text: hasWorkspaces
        ? 'Your resurrection chambers are active. Open a chamber to watch live workspace changes.'
        : 'You have preserved souls waiting. Open one to perform an autopsy or draft a blueprint.',
      tone: 'success',
    };
  }
  if (pathname.startsWith('/discover')) {
    return {
      state: 'detective',
      text: 'Describe what you want to revive in plain English — Soul Detective parses intent and scans GitHub.',
      tone: 'curious',
    };
  }
  if (pathname.startsWith('/saved')) {
    return {
      state: hasSavedRepos ? 'idle' : 'sleeping',
      text: hasSavedRepos
        ? 'Shortlisted repositories preserved for deeper autopsy and revival planning.'
        : 'No preserved souls yet. Bookmark promising tombstones from The Graveyard.',
      tone: 'neutral',
    };
  }
  if (pathname.includes('/investigate')) {
    return {
      state: 'analyst',
      text: 'Examining abandonment signals, issue responsiveness, and dependency health from live GitHub data.',
      tone: 'curious',
    };
  }
  if (pathname.includes('/blueprint')) {
    return {
      state: 'architect',
      text: 'Structured revival blueprint ready — prioritize high-severity risks before cloning into a chamber.',
      tone: 'neutral',
    };
  }
  if (pathname.includes('/validate')) {
    return {
      state: 'guardian',
      text: 'Trial by Fire — structural, build, test, lint, and security checks run against real workspace files.',
      tone: 'warning',
    };
  }
  if (pathname.includes('/release')) {
    return {
      state: 'guardian',
      text: 'Review changed files and PR notes carefully before contributing back upstream.',
      tone: 'success',
    };
  }
  if (pathname.startsWith('/workspaces')) {
    return {
      state: 'resurrection',
      text: 'Live workspace monitor watches git state, file diffs, and MCP task events in real time.',
      tone: 'success',
    };
  }
  if (pathname.startsWith('/setup')) {
    return {
      state: 'technician',
      text: 'Follow each step to verify local dependencies, tokens, workspace paths, and Kiro MCP tools.',
      tone: 'curious',
    };
  }
  if (pathname.startsWith('/settings')) {
    return {
      state: 'technician',
      text: 'Control Room — tune credentials, atmosphere presets, motion behavior, and tactile haptics.',
      tone: 'neutral',
    };
  }
  return {
    state: 'idle',
    text: 'REPOSOUL workbench active. Ready for repository investigation and revival.',
    tone: 'neutral',
  };
}

const TONE_BORDER: Record<ContextGuidance['tone'], string> = {
  neutral: 'border-border',
  curious: 'border-soul-purple/30',
  warning: 'border-warning/35',
  success: 'border-success/35',
  error:   'border-error/40',
};

interface SoulGuideProps {
  hasToken?: boolean;
  hasWorkspaces?: boolean;
  hasSavedRepos?: boolean;
  hasError?: boolean;
  state?: SoulState;
  message?: string;
  className?: string;
}

export function SoulGuide({
  hasToken = true,
  hasWorkspaces = false,
  hasSavedRepos = false,
  hasError = false,
  state,
  message,
  className = '',
}: SoulGuideProps) {
  const pathname = usePathname() ?? '/';
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const guidance = getContextGuidance(pathname, hasToken, hasWorkspaces, hasSavedRepos, hasError);
  const activeState = state ?? guidance.state;
  const activeMessage = message ?? guidance.text;

  if (dismissed) return null;

  return (
    <div
      className={`flex items-start gap-3.5 bg-surface border rounded-lg px-4 py-3.5 ${TONE_BORDER[guidance.tone]} ${className}`}
    >
      <SoulMascot state={activeState} size="sm" className="shrink-0" />

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setExpanded(e => !e);
            }}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-text-muted hover:text-primary transition-colors"
            aria-expanded={expanded}
          >
            <span>Soul Guide</span>
            {expanded ? <ChevronUp className="w-3 h-3" aria-hidden /> : <ChevronDown className="w-3 h-3" aria-hidden />}
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setDismissed(true);
            }}
            className="text-text-muted hover:text-text-primary transition-colors p-1 rounded"
            aria-label="Dismiss Soul Guide"
          >
            <X className="w-3.5 h-3.5" aria-hidden />
          </button>
        </div>

        <p className="text-text-secondary text-xs sm:text-sm leading-relaxed mt-1">
          {activeMessage}
        </p>

        {expanded && (
          <div className="mt-3 pt-2.5 border-t border-border/80 flex flex-wrap gap-2">
            <Link
              href="/discover"
              className="text-xs px-2.5 py-1 rounded border border-border bg-elevated text-text-secondary hover:border-primary/40 hover:text-primary transition-colors"
            >
              Search graveyard
            </Link>
            <Link
              href="/workspaces"
              className="text-xs px-2.5 py-1 rounded border border-border bg-elevated text-text-secondary hover:border-primary/40 hover:text-primary transition-colors"
            >
              View workspaces
            </Link>
            <Link
              href="/setup"
              className="text-xs px-2.5 py-1 rounded border border-border bg-elevated text-text-secondary hover:border-primary/40 hover:text-primary transition-colors"
            >
              The Ritual setup
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
