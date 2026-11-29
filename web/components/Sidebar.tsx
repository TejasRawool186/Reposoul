'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface NavItem {
  href: string;
  icon: string;
  label: string;
  sub: string;
}

const NAV: NavItem[] = [
  { href: '/dashboard',  icon: '⚰',  label: 'The Crypt',            sub: 'Overview' },
  { href: '/discover',   icon: '🪦',  label: 'The Graveyard',        sub: 'Discover' },
  { href: '/saved',      icon: '👻',  label: 'Preserved Souls',      sub: 'Saved Repositories' },
  { href: '/workspaces', icon: '🔮',  label: 'Resurrection Chamber', sub: 'Workspaces' },
  { href: '/setup',      icon: '📜',  label: 'The Ritual',           sub: 'Setup' },
  { href: '/settings',   icon: '⚙',  label: 'Control Room',         sub: 'Settings' },
];

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  return (
    <aside
      className={`flex flex-col shrink-0 border-r border-border bg-surface transition-all duration-300 ${
        collapsed ? 'w-14' : 'w-56'
      }`}
      style={{ minHeight: '100vh', position: 'sticky', top: 0, maxHeight: '100vh', overflowY: 'auto' }}
      aria-label="Primary navigation"
    >
      {/* Brand */}
      <div className={`flex items-center gap-2.5 px-3 py-4 border-b border-border ${collapsed ? 'justify-center' : ''}`}>
        <span className="text-xl select-none shrink-0 animate-flicker" aria-hidden>🔥</span>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-display text-text-primary text-sm leading-tight truncate tracking-wide">
              REPOSOUL
            </div>
            <div className="text-text-muted text-xs truncate leading-tight mt-0.5" style={{ fontSize: '9px', letterSpacing: '0.08em' }}>
              RESURRECTION WORKBENCH
            </div>
          </div>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-3 flex flex-col gap-0.5 px-1.5" role="navigation">
        {NAV.map(item => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? `${item.label} — ${item.sub}` : item.sub}
              className={`flex items-center gap-2.5 px-2 py-2 rounded text-sm transition-all duration-150
                ${active
                  ? 'text-primary bg-primary/10 border border-primary/20'
                  : 'text-text-muted hover:text-text-primary hover:bg-elevated border border-transparent'
                }
                ${collapsed ? 'justify-center' : ''}
              `}
              aria-current={active ? 'page' : undefined}
            >
              <span className={`text-base shrink-0 leading-none ${active ? '' : 'opacity-70'}`} aria-hidden>
                {item.icon}
              </span>
              {!collapsed && (
                <div className="min-w-0 overflow-hidden">
                  <div className={`font-display text-xs leading-tight truncate ${active ? 'text-primary' : ''}`}>
                    {item.label}
                  </div>
                  <div className="text-text-muted truncate" style={{ fontSize: '10px' }}>
                    {item.sub}
                  </div>
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Soul Guide stub + collapse toggle */}
      <div className="border-t border-border px-1.5 py-2 flex flex-col gap-1.5">
        {/* Soul Guide */}
        <div className={`flex items-center gap-2 px-2 py-1.5 rounded bg-elevated border border-border/50 ${collapsed ? 'justify-center' : ''}`}>
          <span className="text-sm shrink-0 animate-soul-bob" aria-hidden>👁</span>
          {!collapsed && (
            <span className="text-text-muted text-xs truncate" style={{ fontSize: '10px' }}>
              Soul Guide watching…
            </span>
          )}
        </div>
        {/* Collapse button */}
        <button
          onClick={onToggle}
          className={`flex items-center gap-2 px-2 py-1.5 rounded text-text-muted hover:text-text-primary hover:bg-elevated text-xs transition-colors ${collapsed ? 'justify-center' : ''}`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <span className="text-sm" aria-hidden>{collapsed ? '→' : '←'}</span>
          {!collapsed && <span style={{ fontSize: '10px' }}>Collapse</span>}
        </button>
      </div>
    </aside>
  );
}
