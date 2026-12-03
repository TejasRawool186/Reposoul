'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { HauntedWebLayer } from './HauntedWebLayer';
import { RepoSoulLogo } from './branding/RepoSoulLogo';
import { FloatingPumpkins } from './mascots/FloatingPumpkins';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  const isLanding =
    pathname === '/' ||
    pathname?.startsWith('/landing') ||
    pathname?.startsWith('/docs') ||
    pathname?.startsWith('/sign-in') ||
    pathname?.startsWith('/sign-up') ||
    pathname?.startsWith('/oauth');

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('reposoul:sidebar-collapsed');
    if (stored === 'true') setCollapsed(true);
  }, []);

  function handleToggle() {
    setCollapsed(c => {
      const next = !c;
      localStorage.setItem('reposoul:sidebar-collapsed', String(next));
      return next;
    });
  }

  if (isLanding) {
    return (
      <div className="relative min-h-screen">
        <div className="haunted-decoration-layer z-[1]">
          <HauntedWebLayer />
        </div>
        {children}
      </div>
    );
  }

  if (!mounted) {
    return (
      <div className="relative z-20 flex min-h-screen">
        <div className="hidden md:block w-60 shrink-0 bg-surface border-r border-border" />
        <div className="flex-1 flex flex-col min-w-0">
          <div className="h-14 border-b border-border bg-background/95" />
          <main id="main-content" className="flex-1 px-4 sm:px-6 py-6 max-w-6xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-20 flex min-h-screen">
      <div className="hidden md:flex shrink-0">
        <Sidebar collapsed={collapsed} onToggle={handleToggle} />
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <div className="relative flex-1 flex flex-col overflow-x-clip">
          <HauntedWebLayer />
          {!pathname?.includes('/validate') && !pathname?.includes('/release') && (
            <FloatingPumpkins variant="workbench" />
          )}
          <main id="main-content" className="page-content flex-1 px-4 sm:px-6 py-6 w-full max-w-6xl mx-auto">
            {children}
          </main>
          <footer className="page-content border-t border-border/80 py-4 px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-text-muted">
            <span className="inline-flex items-center gap-2 tracking-wider uppercase">
              <RepoSoulLogo size={16} decorative />
              <span>REPOSOUL &mdash; Give abandoned software a second life</span>
            </span>
            <span className="font-mono text-text-subtle">
              Open Source Resurrection Workbench
            </span>
          </footer>
        </div>
      </div>
    </div>
  );
}
