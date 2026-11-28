'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

interface Message {
  text: string;
  mood: 'neutral' | 'curious' | 'warning' | 'success' | 'eerie';
}

function getContextMessage(pathname: string, hasToken: boolean, hasWorkspaces: boolean): Message {
  if (pathname === '/') {
    if (!hasToken) return { text: "Welcome, explorer. The graveyard awaits — but you'll need a GitHub token to dig deep.", mood: 'eerie' };
    if (!hasWorkspaces) return { text: "The graveyard is quiet. Search for abandoned repositories to begin the resurrection ritual.", mood: 'neutral' };
    return { text: "A workspace is active. The resurrection ritual has begun.", mood: 'success' };
  }
  if (pathname === '/discover' || pathname.startsWith('/discover')) {
    return { text: "Something is stirring beneath the earth. I can sense abandoned projects nearby.", mood: 'curious' };
  }
  if (pathname.includes('/investigate')) {
    return { text: "I found a few reasons this project was forgotten. Study the evidence carefully.", mood: 'eerie' };
  }
  if (pathname.includes('/blueprint')) {
    return { text: "The resurrection plan is taking shape. Every abandoned project deserves a second life.", mood: 'neutral' };
  }
  if (pathname.includes('/workspaces') && pathname.split('/').length > 3) {
    return { text: "The soul has a new home. Watch for changes — the workspace is alive.", mood: 'success' };
  }
  if (pathname.includes('/workspaces')) {
    return { text: "Your resurrection chambers hold the projects you've chosen to revive.", mood: 'neutral' };
  }
  if (pathname.includes('/validate')) {
    return { text: "Trial by fire. All checks must pass before the project can live again.", mood: 'warning' };
  }
  if (pathname.includes('/release')) {
    return { text: "The grave opens. Your contribution is ready to return to the world.", mood: 'success' };
  }
  if (pathname === '/setup') {
    return { text: "Prepare the ritual carefully. Each step opens a new door to the resurrection.", mood: 'curious' };
  }
  if (pathname === '/settings') {
    return { text: "The control room. Configure your instruments before the ritual begins.", mood: 'neutral' };
  }
  return { text: "I am watching. The abandoned software stirs.", mood: 'eerie' };
}

const MOOD_COLORS = {
  neutral: 'rgba(249,115,22,0.3)',
  curious: 'rgba(205,189,243,0.3)',
  warning: 'rgba(202,138,4,0.3)',
  success: 'rgba(101,163,13,0.3)',
  eerie:   'rgba(153,27,27,0.3)',
};

interface SoulGuideProps {
  hasToken?: boolean;
  hasWorkspaces?: boolean;
  /** Force a specific message (overrides context detection) */
  message?: string;
  mood?: Message['mood'];
  className?: string;
}

export function SoulGuide({ hasToken = true, hasWorkspaces = false, message, mood, className = '' }: SoulGuideProps) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(true);

  const ctx = getContextMessage(pathname, hasToken, hasWorkspaces);
  const finalText  = message ?? ctx.text;
  const finalMood  = mood    ?? ctx.mood;
  const glowColor  = MOOD_COLORS[finalMood];

  if (!visible) return null;

  return (
    <div className={`flex items-start gap-3 bg-surface border border-border/60 rounded-lg px-4 py-3 ${className}`}>
      {/* Mascot */}
      <button
        onClick={() => setExpanded(e => !e)}
        className="shrink-0 mt-0.5 focus:outline-none"
        style={{ filter: `drop-shadow(0 0 6px ${glowColor})` }}
        aria-label={expanded ? 'Collapse Soul Guide' : 'Expand Soul Guide'}
        title="Soul Guide"
      >
        <svg width="24" height="32" viewBox="0 0 24 32" fill="none" xmlns="http://www.w3.org/2000/svg"
          className="animate-soul-bob" aria-hidden>
          {/* Body */}
          <ellipse cx="12" cy="14" rx="9" ry="11" fill="#E7E5E4" fillOpacity="0.85"/>
          {/* Eyes */}
          <circle cx="8.5"  cy="11" r="2.2" fill="#09090B"/>
          <circle cx="15.5" cy="11" r="2.2" fill="#09090B"/>
          {/* Eye shine */}
          <circle cx="9.3"  cy="10.2" r="0.7" fill="white" fillOpacity="0.8"/>
          <circle cx="16.3" cy="10.2" r="0.7" fill="white" fillOpacity="0.8"/>
          {/* Mouth */}
          <path d="M9 16 Q12 18.5 15 16" stroke="#09090B" strokeWidth="1.2" fill="none" strokeLinecap="round"/>
          {/* Wavy bottom */}
          <path d="M3 25 Q6 29 9 25 Q12 21 15 25 Q18 29 21 25 L21 32 L3 32 Z"
            fill="#E7E5E4" fillOpacity="0.85"/>
          {/* Glow aura */}
          <ellipse cx="12" cy="14" rx="9" ry="11" stroke={glowColor} strokeWidth="1.5" fill="none"/>
        </svg>
      </button>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-text-muted uppercase tracking-widest" style={{ fontSize: '9px' }}>
            Soul Guide
          </span>
          <button
            onClick={() => setVisible(false)}
            className="text-text-muted hover:text-text-primary transition-colors text-xs"
            aria-label="Dismiss Soul Guide"
          >
            ✕
          </button>
        </div>
        <p className="text-text-secondary text-xs leading-relaxed mt-0.5">
          {finalText}
        </p>

        {expanded && (
          <div className="mt-2 pt-2 border-t border-border flex flex-col gap-1.5">
            <p className="text-text-muted" style={{ fontSize: '10px' }}>Quick actions:</p>
            <div className="flex flex-wrap gap-1.5">
              <a href="/discover"  className="text-xs px-2 py-0.5 rounded border border-border text-text-muted hover:border-primary/40 hover:text-primary transition-colors">Search graveyard</a>
              <a href="/workspaces" className="text-xs px-2 py-0.5 rounded border border-border text-text-muted hover:border-primary/40 hover:text-primary transition-colors">View workspaces</a>
              <a href="/setup"     className="text-xs px-2 py-0.5 rounded border border-border text-text-muted hover:border-primary/40 hover:text-primary transition-colors">Setup guide</a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
