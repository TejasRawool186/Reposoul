'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import {
  Search,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
} from 'lucide-react';
import type { DocPage } from '@/lib/docs/types';
import { DOC_SIDEBAR_GROUPS, getPrevNextDocs } from '@/lib/docs/catalog';
import { DocsRenderer } from '@/components/docs/DocsRenderer';
import { DocsSearchModal } from '@/components/docs/DocsSearchModal';
import { RepoSoulLogo } from '@/components/branding/RepoSoulLogo';
import { triggerHaptic } from '@/lib/haptics';

interface DocsShellProps {
  page: DocPage;
  clerkEnabled?: boolean;
}

export function DocsShell({ page, clerkEnabled = true }: DocsShellProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string>(page.sections[0]?.id ?? '');
  const [readingProgress, setReadingProgress] = useState(0);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

  const { prev, next } = getPrevNextDocs(page.slug);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prevOpen) => !prevOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Reading progress bar & active heading tracking
  useEffect(() => {
    const updateScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadingProgress(0);
      } else {
        setReadingProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
      }
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, [page.slug]);

  useEffect(() => {
    const headingEls = page.sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (headingEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveHeadingId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0.01 }
    );

    headingEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [page.slug, page.sections]);

  const toggleCategory = (category: string) => {
    setCollapsedCategories((prevMap) => ({
      ...prevMap,
      [category]: !prevMap[category],
    }));
  };

  const SidebarNav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav aria-label="Documentation categories" className="space-y-5">
      {DOC_SIDEBAR_GROUPS.map((group) => {
        const isCollapsed = Boolean(collapsedCategories[group.category]);
        return (
          <div key={group.category}>
            <button
              type="button"
              onClick={() => toggleCategory(group.category)}
              className="w-full flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.16em] text-[#71717A] hover:text-[#D4D4D8] mb-1.5"
            >
              <span>{group.category}</span>
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {!isCollapsed && (
              <ul className="space-y-1 border-l border-[#1E1E24] ml-1 pl-2.5">
                {group.items.map((item) => {
                  const isActive = item.slug === page.slug;
                  return (
                    <li key={item.slug}>
                      <Link
                        href={`/docs/${item.slug}`}
                        onClick={() => {
                          triggerHaptic('tap');
                          onNavigate?.();
                        }}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                          isActive
                            ? 'bg-[#F97316]/12 text-[#FB923C] font-medium border border-[#F97316]/30'
                            : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#141418]'
                        }`}
                      >
                        <span className="truncate">{item.title}</span>
                        {item.badge && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#18181D] text-[#A1A1AA] shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#08080A] text-[#FAFAFA] selection:bg-[#F97316]/30 selection:text-white">
      {/* Reading progress indicator */}
      <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#F97316] via-[#FB923C] to-[#FCD34D] transition-[width] duration-75"
          style={{ width: `${readingProgress}%` }}
        />
      </div>

      {/* Top Documentation Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#1E1E24] bg-[#08080A]/90 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open documentation menu"
              className="lg:hidden p-2 rounded-lg border border-[#27272A] text-[#A1A1AA] hover:text-white"
            >
              <Menu className="w-4 h-4" />
            </button>

            <Link href="/" className="flex items-center gap-2.5 shrink-0">
              <RepoSoulLogo size={26} />
              <span className="text-sm font-semibold tracking-[0.12em] uppercase text-[#FAFAFA]">
                REPOSOUL
              </span>
            </Link>

            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[#F97316]/30 bg-[#F97316]/10 text-[10px] font-mono uppercase tracking-[0.14em] text-[#FB923C]">
              <BookOpen className="w-3 h-3" /> Docs
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setSearchOpen(true);
              }}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#101014] hover:border-[#F97316]/45 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors sm:min-w-[240px] justify-between"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-[#F97316]" />
                <span className="hidden sm:inline">Search documentation...</span>
                <span className="sm:hidden">Search</span>
              </span>
              <kbd className="hidden md:inline-block px-1.5 py-0.5 rounded bg-[#18181D] border border-[#27272A] text-[10px] font-mono text-[#71717A]">
                Ctrl+K
              </kbd>
            </button>

            <Link
              href="/"
              className="hidden md:inline-block text-xs text-[#A1A1AA] hover:text-[#FAFAFA] px-2.5 py-1.5"
            >
              Home
            </Link>

            {clerkEnabled ? (
              <>
                <Show when="signed-out">
                  <SignInButton mode="modal" forceRedirectUrl="/dashboard">
                    <button
                      type="button"
                      onClick={() => triggerHaptic('tap')}
                      className="text-xs px-3.5 py-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-[#09090B] font-semibold transition-colors"
                    >
                      Enter the Graveyard
                    </button>
                  </SignInButton>
                </Show>
                <Show when="signed-in">
                  <Link
                    href="/dashboard"
                    className="text-xs px-3.5 py-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-[#09090B] font-semibold transition-colors"
                  >
                    Enter the Crypt
                  </Link>
                  <UserButton />
                </Show>
              </>
            ) : (
              <Link
                href="/sign-in"
                className="text-xs px-3.5 py-1.5 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-[#09090B] font-semibold transition-colors"
              >
                Enter the Graveyard
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[#0C0C0E] border-r border-[#27272A] p-5 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#1E1E24]">
              <span className="font-mono text-xs uppercase tracking-[0.18em] text-[#FB923C]">
                Documentation
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close documentation menu"
                className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}

      {/* Three-column Documentation Body */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_240px] gap-8 lg:gap-10 py-8 sm:py-10">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden lg:block sticky top-24 self-start max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
          <SidebarNav />
        </aside>

        {/* Main Center Article */}
        <main className="min-w-0">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-mono text-[#71717A] mb-4 flex-wrap">
            <Link href="/" className="hover:text-[#D4D4D8]">
              REPOSOUL
            </Link>
            <ChevronRight className="w-3 h-3" />
            <Link href="/docs" className="hover:text-[#D4D4D8]">
              Docs
            </Link>
            <ChevronRight className="w-3 h-3" />
            <span className="text-[#A1A1AA]">{page.category}</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-[#FB923C]">{page.title}</span>
          </nav>

          {/* Page Header */}
          <div className="pb-6 mb-8 border-b border-[#1E1E24]">
            <div className="flex items-center gap-2.5 mb-2 flex-wrap">
              <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#F97316]">
                {page.category}
              </span>
              {page.badge && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#F97316]/12 text-[#FB923C] border border-[#F97316]/30">
                  {page.badge}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#71717A] ml-auto">
                <Clock className="w-3 h-3" /> {page.readTime}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl text-[#FAFAFA] tracking-tight mb-3">
              {page.title}
            </h1>
            <p className="text-base text-[#A1A1AA] leading-relaxed max-w-3xl">
              {page.description}
            </p>
          </div>

          <DocsRenderer page={page} />

          {/* Previous / Next Navigation */}
          <div className="mt-14 pt-6 border-t border-[#1E1E24] grid grid-cols-1 sm:grid-cols-2 gap-4">
            {prev ? (
              <Link
                href={`/docs/${prev.slug}`}
                onClick={() => triggerHaptic('tap')}
                className="group rounded-xl border border-[#27272A] bg-[#101014] hover:border-[#F97316]/45 p-4 transition-colors"
              >
                <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#71717A] inline-flex items-center gap-1">
                  <ArrowLeft className="w-3 h-3" /> Previous
                </span>
                <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FB923C] mt-1">
                  {prev.title}
                </p>
              </Link>
            ) : (
              <div />
            )}

            {next ? (
              <Link
                href={`/docs/${next.slug}`}
                onClick={() => triggerHaptic('tap')}
                className="group rounded-xl border border-[#27272A] bg-[#101014] hover:border-[#F97316]/45 p-4 text-right transition-colors"
              >
                <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#71717A] inline-flex items-center gap-1 justify-end">
                  Next <ArrowRight className="w-3 h-3" />
                </span>
                <p className="text-sm font-semibold text-[#FAFAFA] group-hover:text-[#FB923C] mt-1">
                  {next.title}
                </p>
              </Link>
            ) : (
              <div />
            )}
          </div>
        </main>

        {/* Right Table of Contents */}
        <aside className="hidden xl:block sticky top-24 self-start max-h-[calc(100vh-7rem)] overflow-y-auto pl-2">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#71717A] mb-3">
            On This Page
          </p>
          <ul className="space-y-1.5 border-l border-[#1E1E24]">
            {page.sections.map((section) => {
              const active = activeHeadingId === section.id;
              return (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className={`block pl-3 py-1 text-xs transition-colors -ml-px border-l ${
                      active
                        ? 'border-[#F97316] text-[#FB923C] font-medium'
                        : 'border-transparent text-[#71717A] hover:text-[#D4D4D8]'
                    }`}
                  >
                    {section.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>

      <DocsSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

