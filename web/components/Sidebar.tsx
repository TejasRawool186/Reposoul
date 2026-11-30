'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Compass,
  Bookmark,
  TerminalSquare,
  ScrollText,
  SlidersHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { SoulMascot } from './SoulMascot';
import { triggerHaptic } from '@/lib/haptics';

interface NavItem {
  href: string;
  Icon: React.ComponentType<{ className?: string }>;
  label: string;
  sub: string;
}

const NAV: NavItem[] = [
  { href: '/dashboard',  Icon: LayoutDashboard,   label: 'The Crypt',            sub: 'Overview' },
  { href: '/discover',   Icon: Compass,           label: 'The Graveyard',        sub: 'Discover' },
  { href: '/saved',      Icon: Bookmark,          label: 'Preserved Souls',      sub: 'Saved Repos' },
  { href: '/workspaces', Icon: TerminalSquare,    label: 'Resurrection Chamber', sub: 'Workspaces' },
  { href: '/setup',      Icon: ScrollText,        label: 'The Ritual',           sub: 'Setup Guide' },
  { href: '/settings',   Icon: SlidersHorizontal, label: 'Control Room',         sub: 'Settings' },
];

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname() ?? '';

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  return (
    <aside
      className={`flex flex-col shrink-0 border-r border-border bg-surface transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-60'
      }`}
      style={{ minHeight: '100vh', position: 'sticky', top: 0, maxHeight: '100vh', overflowY: 'auto' }}
      aria-label="Primary navigation"
    >
      {/* Brand */}
      <Link
        href="/"
        onClick={() => triggerHaptic('tap')}
        className={`flex items-center gap-3 px-3.5 py-4 border-b border-border hover:bg-elevated/60 transition-colors ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <img
          src="/reposoul-icon.svg"
          alt="REPOSOUL"
          width={24}
          height={24}
          className="w-6 h-6 shrink-0"
        />
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-display text-text-primary text-base leading-tight truncate tracking-wide">
              REPOSOUL
            </div>
            <div className="text-text-muted text-[10px] truncate leading-tight mt-0.5 tracking-widest uppercase">
              Workbench
            </div>
          </div>
        )}
      </Link>

      {/* Nav items */}
      <nav className="flex-1 py-3 flex flex-col gap-1 px-2" role="navigation">
        {NAV.map(item => {
          const active = isActive(item.href);
          const { Icon } = item;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => triggerHaptic('tap')}
              title={collapsed ? `${item.label} — ${item.sub}` : undefined}
              className={`tactile-btn flex items-center gap-3 px-2.5 py-2.5 rounded-md text-sm transition-all duration-150 ${
                active
                  ? 'text-primary bg-primary/10 border border-primary/25 shadow-glow-sm'
                  : 'text-text-secondary hover:text-text-primary hover:bg-elevated border border-transparent'
              } ${collapsed ? 'justify-center' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : 'text-text-muted'}`} aria-hidden />
              {!collapsed && (
                <div className="min-w-0 overflow-hidden">
                  <div className={`font-display text-sm leading-tight truncate ${active ? 'text-primary' : 'text-text-primary'}`}>
                    {item.label}
                  </div>
                  <div className="text-text-muted text-[11px] truncate leading-tight mt-0.5">
                    {item.sub}
                  </div>
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Soul Guide + collapse toggle */}
      <div className="border-t border-border p-2 flex flex-col gap-1.5">
        <div
          className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-elevated/80 border border-border/70 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <SoulMascot state="idle" size="xs" priority />
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[10px] font-medium uppercase tracking-widest text-text-muted">
                Soul Guide
              </div>
              <div className="text-[11px] text-text-secondary truncate">
                Watching the crypt
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onToggle();
          }}
          className={`tactile-btn flex items-center gap-2 px-2.5 py-2 rounded-md text-text-muted hover:text-text-primary hover:bg-elevated text-xs transition-colors min-h-[38px] ${
            collapsed ? 'justify-center' : ''
          }`}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" aria-hidden /> : <PanelLeftClose className="w-4 h-4" aria-hidden />}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </div>
    </aside>
  );
}
