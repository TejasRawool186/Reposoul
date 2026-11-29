'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { AtmosphereLayer } from './AtmosphereLayer';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  // Root landing page and auth pages render full-screen without the app shell chrome
  const isLanding = pathname === '/' || pathname?.startsWith('/landing') || pathname?.startsWith('/sign-in') || pathname?.startsWith('/sign-up');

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

  // Landing page: render bare — no sidebar, no topbar, no footer
  if (isLanding) {
    return <>{children}</>;
  }

  if (!mounted) {
    return (
      <div className="flex min-h-screen">
        <div className="w-56 shrink-0 bg-surface border-r border-border" />
        <div className="flex-1 flex flex-col min-w-0">
          <div className="h-12 border-b border-border bg-background/98" />
          <main id="main-content" className="flex-1 px-4 sm:px-5 py-5 max-w-6xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Atmospheric effects — non-interactive overlay */}
      <AtmosphereLayer />

      {/* Sidebar — hidden on mobile */}
      <div className="hidden md:flex shrink-0">
        <Sidebar collapsed={collapsed} onToggle={handleToggle} />
      </div>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main id="main-content" className="flex-1 px-4 sm:px-5 py-5 w-full max-w-6xl mx-auto">
          {children}
        </main>
        <footer className="border-t border-border py-4 text-center text-text-muted" style={{ fontSize: '10px', letterSpacing: '0.1em' }}>
          REPOSOUL &mdash; GIVE ABANDONED SOFTWARE A SECOND LIFE
        </footer>
      </div>
    </div>
  );
}
