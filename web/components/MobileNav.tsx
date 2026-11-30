'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Menu,
  X,
  LayoutDashboard,
  Compass,
  Bookmark,
  TerminalSquare,
  ScrollText,
  SlidersHorizontal,
} from 'lucide-react';
import { SoulMascot } from './SoulMascot';
import { triggerHaptic } from '@/lib/haptics';

const NAV = [
  { href: '/dashboard',  Icon: LayoutDashboard,   label: 'The Crypt',            sub: 'Overview' },
  { href: '/discover',   Icon: Compass,           label: 'The Graveyard',        sub: 'Discover' },
  { href: '/saved',      Icon: Bookmark,          label: 'Preserved Souls',      sub: 'Saved Repositories' },
  { href: '/workspaces', Icon: TerminalSquare,    label: 'Resurrection Chamber', sub: 'Workspaces' },
  { href: '/setup',      Icon: ScrollText,        label: 'The Ritual',           sub: 'Setup Guide' },
  { href: '/settings',   Icon: SlidersHorizontal, label: 'Control Room',         sub: 'Settings' },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? '';
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  return (
    <>
      <button
        type="button"
        className="md:hidden tactile-btn flex items-center justify-center h-10 w-10 rounded-md border border-border text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors shrink-0"
        onClick={() => {
          triggerHaptic('tap');
          setOpen(true);
        }}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
      >
        <Menu className="w-4 h-4" aria-hidden />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs md:hidden"
          aria-hidden
          onClick={() => setOpen(false)}
        />
      )}

      <div
        id="mobile-nav-drawer"
        ref={drawerRef}
        role="dialog"
        aria-label="Navigation menu"
        aria-modal="true"
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-surface border-r border-border flex flex-col md:hidden transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-border">
          <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <img src="/reposoul-icon.svg" alt="REPOSOUL" width={24} height={24} className="w-6 h-6" />
            <div>
              <div className="font-display text-text-primary text-base leading-tight tracking-wide">REPOSOUL</div>
              <div className="text-text-muted text-[10px] tracking-widest uppercase">Workbench</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="tactile-btn text-text-muted hover:text-text-primary p-2 rounded-md hover:bg-elevated min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </div>

        <nav className="flex-1 py-3 px-2.5 flex flex-col gap-1 overflow-y-auto" role="navigation">
          {NAV.map(item => {
            const active = isActive(item.href);
            const { Icon } = item;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => triggerHaptic('tap')}
                className={`tactile-btn flex items-center gap-3 px-3 py-2.5 rounded-md transition-all duration-150 ${
                  active
                    ? 'text-primary bg-primary/10 border border-primary/25'
                    : 'text-text-secondary hover:text-text-primary hover:bg-elevated border border-transparent'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : 'text-text-muted'}`} aria-hidden />
                <div>
                  <div className={`font-display text-sm leading-tight ${active ? 'text-primary' : 'text-text-primary'}`}>
                    {item.label}
                  </div>
                  <div className="text-text-muted text-[11px]">{item.sub}</div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-elevated border border-border/60">
            <SoulMascot state="idle" size="xs" />
            <div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-text-muted">Soul Guide</div>
              <div className="text-[11px] text-text-secondary">Watching the crypt</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
