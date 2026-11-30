'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import {
  Compass,
  Microscope,
  ScrollText,
  TerminalSquare,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Star,
  GitFork,
  CheckCircle2,
} from 'lucide-react';
import { SoulMascot } from '@/components/SoulMascot';
import { MASCOT_MANIFEST, type SoulState } from '@/lib/mascot-manifest';
import { RevealSection } from '@/components/MotionPrimitives';
import { triggerHaptic } from '@/lib/haptics';

const JOURNEY = [
  { step: '01', title: 'Discover',    ghost: 'The Graveyard',   desc: 'Search abandoned open-source repositories with natural language, intent parsing, and live GitHub data.' },
  { step: '02', title: 'Investigate', ghost: 'The Autopsy',     desc: 'Inspect abandonment signals, dependency health, issue responsiveness, and community traction with evidence.' },
  { step: '03', title: 'Plan',        ghost: 'The Blueprint',   desc: 'Generate a structured resurrection blueprint with prioritized tasks, risk register, and effort estimates.' },
  { step: '04', title: 'Initialize',  ghost: 'The Chamber',     desc: 'Clone into an isolated local workspace and launch directly in Kiro IDE with MCP tool integration.' },
  { step: '05', title: 'Resurrect',   ghost: 'The Ritual',      desc: 'Monitor file changes, git diffs, branch status, and task progress streaming live over SSE.' },
  { step: '06', title: 'Release',     ghost: 'The Grave Opens', desc: 'Run real validation checks and generate a clean contribution report and pull request draft.' },
];

const FEATURES = [
  { Icon: Compass,        title: 'Graveyard Discovery',  desc: 'Abandoned repositories presented as readable tombstones — cause of death, stars, forks, and silence age.' },
  { Icon: Microscope,     title: 'Autopsy Reports',      desc: 'Multi-signal technical evaluation across ecosystems with clear scoring explanations and no unverified claims.' },
  { Icon: ScrollText,     title: 'Resurrection Plans',   desc: 'Actionable engineering blueprints with prioritized phases, risk mitigation, and dependency upgrade targets.' },
  { Icon: TerminalSquare, title: 'Live Chambers',        desc: 'SSE-powered local workspace monitoring. Inspect real git status, uncommitted patches, and MCP events.' },
  { Icon: Sparkles,       title: 'Soul Companion',       desc: 'State-aware workbench mascot reflecting discovery, analysis, architecture, validation, and failures.' },
  { Icon: ShieldCheck,    title: 'Trial by Fire',        desc: 'Real filesystem, git, build, test, lint, and security verification before opening your pull request.' },
];

const EPITAPHS = [
  '"Here lies a state manager, beloved by 40,000, silenced by a rewrite."',
  '"A charting library that drew its last bar in 2021. The issues remain open."',
  '"Promising. Version 0.3.0. Last commit: three winters ago."',
  '"It solved exactly one problem, beautifully. Then the maintainer graduated."',
];

const SHOWCASE_TOMBS = [
  { name: 'flux-store', owner: 'acme-labs',  days: '2.4y', cause: 'Replaced by its own sequel',             stars: '12.4k', forks: '1.8k', lang: 'TypeScript', shape: 'stone-gothic', bg: '#1a2730', accent: '#c8d0d4' },
  { name: 'py-cluster', owner: 'data-guild', days: '3.1y', cause: 'Maintainer moved on without a word',    stars: '8.1k',  forks: '940',  lang: 'Python',     shape: 'stone-round',  bg: '#1e1a2d', accent: '#d8cbf7' },
  { name: 'go-router',  owner: 'net-folk',   days: '1.8y', cause: 'Dependencies outgrew the project',      stars: '5.6k',  forks: '610',  lang: 'Go',         shape: 'stone-slab',   bg: '#1a2d1a', accent: '#c7f4b2' },
];

const SOUL_ROSTER: SoulState[] = ['idle', 'detective', 'analyst', 'architect', 'resurrection', 'guardian'];

export function LandingExperience({ withClerkAuth = true }: { withClerkAuth?: boolean }) {
  const [selectedSoul, setSelectedSoul] = useState<SoulState>('idle');

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-transparent">
      {/* Atmospheric backdrop (z-0 — behind z-[2] witch and z-10 foreground content) */}
      <div aria-hidden className="fixed inset-0 pointer-events-none z-0">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(153,27,27,0.18) 0%, transparent 60%)' }}
        />
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse 70% 40% at 50% 110%, rgba(249,115,22,0.10) 0%, transparent 65%)' }}
        />
        <div className="absolute inset-0" style={{ backgroundImage: 'var(--grain)', opacity: 0.06, mixBlendMode: 'overlay' }} />
      </div>

      {/* Navbar */}
      <nav className="fixed top-0 inset-x-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/reposoul-icon.svg" alt="REPOSOUL" width={24} height={24} className="w-6 h-6" />
            <div>
              <span className="font-display text-text-primary tracking-widest text-base">REPOSOUL</span>
              <span className="hidden sm:inline text-text-muted ml-2.5 text-[10px] tracking-[0.14em] uppercase">
                Resurrection Workbench
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            <a href="#journey" className="hidden md:block text-xs text-text-secondary hover:text-primary transition-colors">
              The Ritual
            </a>
            <a href="#graveyard" className="hidden md:block text-xs text-text-secondary hover:text-primary transition-colors">
              The Graveyard
            </a>
            <a href="#features" className="hidden md:block text-xs text-text-secondary hover:text-primary transition-colors">
              Workbench
            </a>

            {withClerkAuth ? (
              <>
                <Show when="signed-out">
                  <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
                    <button
                      type="button"
                      onClick={() => triggerHaptic('tap')}
                      className="tactile-btn text-xs px-4 py-2 rounded-pill bg-primary text-[#09090B] font-semibold hover:bg-primary-hover flex items-center gap-1.5"
                    >
                      <span>Sign in with GitHub</span>
                    </button>
                  </SignInButton>
                </Show>
                <Show when="signed-in">
                  <Link
                    href="/dashboard"
                    onClick={() => triggerHaptic('tap')}
                    className="tactile-btn text-xs px-4 py-2 rounded-pill bg-primary text-[#09090B] font-semibold hover:bg-primary-hover"
                  >
                    Enter the Crypt
                  </Link>
                  <UserButton />
                </Show>
              </>
            ) : (
              <Link
                href="/dashboard"
                className="tactile-btn text-xs px-4 py-2 rounded-pill bg-primary text-[#09090B] font-semibold hover:bg-primary-hover"
              >
                Enter the Crypt
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Hero (z-10 foreground content stays cleanly above the z-[2] flying witch) */}
      <section className="relative z-10 pt-28 sm:pt-32 pb-20 px-5 sm:px-6">
        <div className="max-w-5xl mx-auto flex flex-col items-center text-center">
          <div className="mb-5">
            <SoulMascot state="idle" size="hero" priority />
          </div>

          <p className="text-text-muted tracking-[0.28em] uppercase mb-4 text-[11px]">
            Open Source Resurrection Workbench
          </p>

          <h1
            className="font-display text-text-primary leading-[0.95] mb-3"
            style={{
              fontSize: 'clamp(2.8rem, 7.5vw, 5.5rem)',
              letterSpacing: '-0.03em',
              textShadow: '0 0 50px rgba(153,27,27,0.3), 0 0 90px rgba(249,115,22,0.1)',
            }}
          >
            Give abandoned software
          </h1>
          <p
            className="font-display-italic mb-7"
            style={{
              fontSize: 'clamp(1.85rem, 4.5vw, 3.4rem)',
              background: 'linear-gradient(to top right, #F97316 0%, #FB923C 55%, #FCD34D 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: 'drop-shadow(0 0 20px rgba(249,115,22,0.28))',
            }}
          >
            a second life.
          </p>

          <p className="text-text-secondary max-w-2xl mx-auto leading-relaxed mb-9 text-sm sm:text-base">
            Millions of open-source repositories quietly stop breathing. REPOSOUL helps you exhume
            forgotten projects from GitHub, diagnose why they stalled, draft an engineering revival
            blueprint, and rebuild them in a live local workspace.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/discover"
              onClick={() => triggerHaptic('tap')}
              className="tactile-btn inline-flex items-center gap-2 px-7 py-3 rounded-pill font-semibold text-sm bg-phoenix-rise text-[#09090B] shadow-glow"
            >
              <span>Enter the Graveyard</span>
              <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
            <Link
              href="/dashboard"
              onClick={() => triggerHaptic('tap')}
              className="tactile-btn inline-flex items-center gap-2 px-6 py-3 rounded-pill font-medium text-sm border border-border bg-surface text-text-primary hover:border-primary/40 hover:text-primary"
            >
              Open The Crypt
            </Link>
            <Link
              href="/setup"
              onClick={() => triggerHaptic('tap')}
              className="tactile-btn inline-flex items-center gap-2 px-6 py-3 rounded-pill font-medium text-sm border border-border text-text-secondary hover:border-primary/40 hover:text-primary"
            >
              Setup Guide
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-mono text-text-muted uppercase tracking-wider">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" aria-hidden />
              12 MCP Tools
            </span>
            <span>·</span>
            <span>Real GitHub &amp; Git Inspection</span>
            <span>·</span>
            <span>Zero Fabricated Results</span>
          </div>
        </div>
      </section>

      {/* Epitaph marquee */}
      <section className="relative border-y border-border/60 py-6 bg-surface/50 overflow-hidden" aria-label="Sample repository epitaphs">
        <div
          className="flex gap-14 whitespace-nowrap"
          style={{ animation: 'marquee 42s linear infinite', width: 'max-content' }}
        >
          {[...EPITAPHS, ...EPITAPHS, ...EPITAPHS].map((e, i) => (
            <span key={i} className="font-display-italic text-text-muted text-base sm:text-lg">
              {e}
            </span>
          ))}
        </div>
        <style>{`
          @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-33.33%); } }
          @media (prefers-reduced-motion: reduce) { div[style*="marquee"] { animation: none !important; } }
        `}</style>
      </section>

      {/* 6-Stage Ritual */}
      <section id="journey" className="relative py-24 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <RevealSection className="text-center mb-14">
            <p className="section-label mb-3">The Ritual</p>
            <h2 className="font-display text-3xl sm:text-5xl text-text-primary">
              From graveyard to rebirth
            </h2>
            <p className="text-text-secondary mt-3 max-w-xl mx-auto text-sm leading-relaxed">
              Six connected engineering stages — from semantic discovery to real validation and pull request generation.
            </p>
          </RevealSection>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {JOURNEY.map((j, i) => (
              <RevealSection key={j.step} delay={i * 0.04}>
                <div className="tactile-card group relative h-full bg-surface border border-border rounded-lg p-6 overflow-hidden">
                  <span
                    aria-hidden
                    className="absolute -right-2 -top-4 font-display text-text-subtle opacity-20 select-none text-[6.5rem] leading-none"
                  >
                    {j.step}
                  </span>
                  <div className="flex items-baseline gap-3 mb-3 relative">
                    <span className="font-mono text-primary font-bold text-xs">{j.step}</span>
                    <div>
                      <h3 className="font-display text-xl text-text-primary leading-none">{j.title}</h3>
                      <p className="font-display-italic text-primary/80 mt-1 text-xs">{j.ghost}</p>
                    </div>
                  </div>
                  <p className="text-text-secondary text-xs sm:text-sm leading-relaxed relative">{j.desc}</p>
                </div>
              </RevealSection>
            ))}
          </div>
        </div>
      </section>

      {/* Tombstone Showcase */}
      <section id="graveyard" className="relative py-24 px-5 sm:px-6 bg-surface/35 border-y border-border/60">
        <div className="max-w-5xl mx-auto text-center">
          <RevealSection>
            <p className="section-label mb-3">The Graveyard</p>
            <h2 className="font-display text-3xl sm:text-5xl text-text-primary mb-4">
              Every repo tells a story
            </h2>
            <p className="text-text-secondary max-w-xl mx-auto text-sm leading-relaxed mb-14">
              Tombstone cards preserve technical evidence at a glance: stars, forks, commit silence, language, and deterministic cause of death.
            </p>
          </RevealSection>

          <div className="grid gap-x-8 gap-y-14 grid-cols-1 sm:grid-cols-3 max-w-3xl mx-auto">
            {SHOWCASE_TOMBS.map((t, i) => (
              <div key={t.name} className="plot flex flex-col items-center" style={{ '--i': i } as React.CSSProperties}>
                <div className="stone-wrap w-full" style={{ '--tilt': i === 1 ? 1.5 : -1.5 } as React.CSSProperties}>
                  <div
                    className={`${t.shape} relative z-10 flex flex-col items-center text-center border p-5 pt-12 min-h-[235px]`}
                    style={{
                      background: `radial-gradient(ellipse at 30% 10%, rgba(164,173,178,0.14), transparent 70%), ${t.bg}`,
                      borderColor: 'rgba(164,173,178,0.24)',
                    }}
                  >
                    <div className="font-display text-xs tracking-widest mb-1.5 opacity-70" style={{ color: t.accent }}>
                      R.I.P.
                    </div>
                    <div className="font-display text-xl" style={{ color: t.accent }}>{t.name}</div>
                    <div className="text-text-secondary text-xs mt-1 font-mono">{t.owner}</div>
                    <div className="text-xs font-mono tracking-wider mt-1.5 opacity-80" style={{ color: t.accent }}>
                      silent {t.days}
                    </div>
                    <p className="font-display-italic text-xs mt-4 leading-snug" style={{ color: t.accent }}>
                      {t.cause}
                    </p>
                    <div className="flex-1" />
                    <div
                      className="mt-3 rounded-pill px-3 py-1 text-[11px] flex items-center gap-2"
                      style={{ background: 'rgba(164,173,178,0.12)', color: t.accent }}
                    >
                      <span>{t.lang}</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Star className="w-3 h-3" aria-hidden />
                        {t.stars}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <GitFork className="w-3 h-3" aria-hidden />
                        {t.forks}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="stone-mound w-full" aria-hidden />
              </div>
            ))}
          </div>

          <Link
            href="/discover"
            onClick={() => triggerHaptic('tap')}
            className="inline-flex items-center gap-1.5 mt-12 text-primary text-sm font-medium hover:underline"
          >
            <span>Search the live graveyard</span>
            <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative py-24 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <RevealSection className="text-center mb-14">
            <p className="section-label mb-3">The Workbench</p>
            <h2 className="font-display text-3xl sm:text-5xl text-text-primary">
              Serious tooling, haunted identity
            </h2>
            <p className="text-text-secondary mt-3 max-w-xl mx-auto text-sm leading-relaxed">
              Built for developers: structured telemetry, real filesystem validation, and configurable atmosphere presets.
            </p>
          </RevealSection>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ Icon, title, desc }, i) => (
              <RevealSection key={title} delay={i * 0.04}>
                <div className="tactile-card h-full bg-surface border border-border rounded-lg p-6 group">
                  <div className="w-10 h-10 rounded-lg bg-elevated border border-border flex items-center justify-center mb-4 text-primary group-hover:border-primary/40 transition-colors">
                    <Icon className="w-5 h-5" aria-hidden />
                  </div>
                  <h3 className="font-display text-lg text-text-primary mb-2">{title}</h3>
                  <p className="text-text-secondary text-xs sm:text-sm leading-relaxed">{desc}</p>
                </div>
              </RevealSection>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Soul Guide Showcase */}
      <section className="relative py-24 px-5 sm:px-6 border-y border-border/60 bg-surface/35">
        <div className="max-w-4xl mx-auto">
          <RevealSection className="text-center mb-10">
            <p className="section-label mb-3">State-Driven Companion</p>
            <h2 className="font-display text-3xl sm:text-4xl text-text-primary mb-3">
              Meet the Soul Guide
            </h2>
            <p className="text-text-secondary text-sm leading-relaxed max-w-xl mx-auto">
              Every Soul state maps to a real workbench condition — never random decoration. Select a role below to inspect how the mascot responds.
            </p>
          </RevealSection>

          <div className="bg-surface border border-border rounded-xl p-6 sm:p-8 flex flex-col md:flex-row items-center gap-8">
            <SoulMascot
              state={selectedSoul}
              size="lg"
              className="shrink-0"
            />
            <div className="flex-1 min-w-0 text-center md:text-left">
              <div className="text-[11px] font-mono uppercase tracking-widest text-primary">
                {MASCOT_MANIFEST[selectedSoul].name}
              </div>
              <p className="font-display text-2xl text-text-primary mt-1">
                {MASCOT_MANIFEST[selectedSoul].role}
              </p>
              <div className="flex flex-wrap justify-center md:justify-start gap-2 mt-5">
                {SOUL_ROSTER.map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      setSelectedSoul(s);
                    }}
                    className={`tactile-btn px-3 py-1.5 rounded-md text-xs border transition-colors ${
                      selectedSoul === s
                        ? 'border-primary bg-primary/15 text-primary font-semibold'
                        : 'border-border bg-elevated text-text-secondary hover:text-text-primary hover:border-primary/30'
                    }`}
                  >
                    {MASCOT_MANIFEST[s].name.replace('Soul ', '')}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative py-28 px-5 sm:px-6 text-center overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 100%, rgba(153,27,27,0.22) 0%, transparent 70%)' }}
        />
        <RevealSection className="relative max-w-2xl mx-auto">
          <h2
            className="font-display text-4xl sm:text-6xl text-text-primary mb-5"
            style={{ letterSpacing: '-0.02em', textShadow: '0 0 40px rgba(153,27,27,0.35)' }}
          >
            The graveyard is full.
          </h2>
          <p className="font-display-italic text-text-secondary text-lg sm:text-xl mb-9">
            Pick a forgotten repository. Start the resurrection.
          </p>
          <Link
            href="/discover"
            onClick={() => triggerHaptic('tap')}
            className="tactile-btn inline-flex items-center gap-2 px-9 py-3.5 rounded-pill font-semibold text-sm bg-phoenix-rise text-[#09090B] shadow-glow"
          >
            <span>Begin the First Resurrection</span>
            <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </RevealSection>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 py-8 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img src="/reposoul-icon.svg" alt="REPOSOUL" width={20} height={20} className="w-5 h-5" />
            <span className="font-display text-text-primary tracking-widest text-sm">REPOSOUL</span>
          </div>
          <p className="font-display-italic text-text-muted text-xs">Give abandoned software a second life.</p>
          <div className="flex items-center gap-4 text-xs text-text-secondary">
            <Link href="/discover" className="hover:text-primary transition-colors">Graveyard</Link>
            <Link href="/setup" className="hover:text-primary transition-colors">Setup</Link>
            <Link href="/dashboard" className="hover:text-primary transition-colors">Dashboard</Link>
            <a
              href="https://github.com/TejasRawool186/Reposoul"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary transition-colors"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

