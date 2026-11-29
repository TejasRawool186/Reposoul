'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/dashboard',  icon: '⚰', label: 'The Crypt',            sub: 'Overview' },
  { href: '/discover',   icon: '🪦', label: 'The Graveyard',        sub: 'Discover' },
  { href: '/saved',      icon: '👻', label: 'Preserved Souls',      sub: 'Saved Repositories' },
  { href: '/workspaces', icon: '🔮', label: 'Resurrection Chamber', sub: 'Workspaces' },
  { href: '/setup',      icon: '📜', label: 'The Ritual',           sub: 'Setup' },
  { href: '/settings',   icon: '⚙', label: 'Control Room',         sub: 'Settings' },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);

  // Close on route change
  useEffect(() => { setOpen(false); }, [pathname]);

  // Focus trap + close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  }

  return (
    <>
      {/* Hamburger button — only on mobile */}
      <button
        className="md:hidden flex items-center justify-center h-9 w-9 rounded border border-border text-text-muted hover:text-text-primary hover:bg-elevated transition-colors shrink-0"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
      >
        <span className="text-sm" aria-hidden>☰</span>
      </button>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          aria-hidden
          onClick={() => setOpen(false)}
        />
      )}

      {/* Drawer */}
      <div
        id="mobile-nav-drawer"
        ref={drawerRef}
        role="dialog"
        aria-label="Navigation menu"
        aria-modal="true"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-surface border-r border-border flex flex-col md:hidden transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <span className="text-xl animate-flicker" aria-hidden>🔥</span>
            <div>
              <div className="font-display text-text-primary text-sm tracking-wide">REPOSOUL</div>
              <div className="text-text-muted" style={{ fontSize: '9px', letterSpacing: '0.08em' }}>RESURRECTION WORKBENCH</div>
            </div>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="text-text-muted hover:text-text-primary p-1 rounded hover:bg-elevated transition-colors"
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex-1 py-3 px-2 flex flex-col gap-0.5 overflow-y-auto" role="navigation">
          {NAV.map(item => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded transition-all duration-150 ${
                  active
                    ? 'text-primary bg-primary/10 border border-primary/20'
                    : 'text-text-muted hover:text-text-primary hover:bg-elevated border border-transparent'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="text-lg shrink-0 leading-none" aria-hidden>{item.icon}</span>
                <div>
                  <div className={`font-display text-xs leading-tight ${active ? 'text-primary' : ''}`}>
                    {item.label}
                  </div>
                  <div className="text-text-muted" style={{ fontSize: '10px' }}>{item.sub}</div>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Soul Guide */}
        <div className="border-t border-border px-3 py-3">
          <div className="flex items-center gap-2 px-2 py-2 rounded bg-elevated border border-border/50">
            <span className="text-sm animate-soul-bob" aria-hidden>👁</span>
            <span className="text-text-muted" style={{ fontSize: '10px' }}>Soul Guide watching…</span>
          </div>
        </div>
      </div>
    </>
  );
}
