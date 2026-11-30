'use client';

import React from 'react';
import Link from 'next/link';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';

/* ─────────────────────────────────────────────────────────────────────────────
 * REPOSOUL — Horror Landing Page  (served at /)
 * "The Haunted Developer Workbench"
 * ──────────────────────────────────────────────────────────────────────────── */

const JOURNEY = [
  { step: '01', title: 'Discover',    ghost: 'The Graveyard',   desc: 'Search the graveyard of abandoned open-source. Natural language, real GitHub data, AI query understanding.' },
  { step: '02', title: 'Investigate', ghost: 'The Autopsy',     desc: 'Examine the cause of death. Dependency health, fork activity, security findings — every claim backed by evidence.' },
  { step: '03', title: 'Plan',        ghost: 'The Blueprint',   desc: 'A resurrection plan with prioritized tasks, effort estimates, and acceptance criteria.' },
  { step: '04', title: 'Initialize',  ghost: 'The Chamber',     desc: 'Clone into an isolated workspace. Open in Kiro IDE. Watch changes appear live.' },
  { step: '05', title: 'Resurrect',   ghost: 'The Ritual',      desc: 'Kiro implements the revival. MCP tools report every task. The dashboard shows real file changes.' },
  { step: '06', title: 'Release',     ghost: 'The Grave Opens', desc: 'Validation, contribution report, PR draft. Your revival returns to the world.' },
];

const FEATURES = [
  { icon: '🪦', title: 'Graveyard Discovery',  desc: 'Abandoned repositories as tombstones — each with its cause of death, mourners count, and years silent.' },
  { icon: '🧬', title: 'Autopsy Reports',      desc: 'Evidence-backed analysis across 5 ecosystems. Dependency health, vulnerability data, fork divergence.' },
  { icon: '📜', title: 'Resurrection Plans',   desc: 'Structured blueprints with risk registers, action items, and dependency upgrade paths.' },
  { icon: '🔮', title: 'Live Chambers',        desc: 'SSE-powered workspace monitoring. See file changes, git diffs, and Kiro task progress in real time.' },
  { icon: '👁', title: 'The Soul Guide',       desc: 'A watchful companion that knows the state of your resurrections and guides you through the ritual.' },
  { icon: '🔥', title: 'Trial by Fire',        desc: 'Real validation: build, test, lint, security scans. Server-enforced approval. No fake results.' },
];

const EPITAPHS = [
  '"Here lies a state manager, beloved by 40,000, silenced by a rewrite."',
  '"A charting library that drew its last bar in 2021. The issues remain open."',
  '"Promising. Version 0.3.0. Last commit: three winters ago."',
  '"It solved exactly one problem, beautifully. Then the maintainer graduated."',
];

function GhostSVG({ className = '', size = 120 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 60 80" fill="none" className={className} aria-hidden>
      <ellipse cx="30" cy="35" rx="22" ry="28" fill="#E7E5E4" fillOpacity="0.55"/>
      <circle cx="22" cy="30" r="4" fill="#09090B"/>
      <circle cx="38" cy="30" r="4" fill="#09090B"/>
      <circle cx="23.2" cy="28.8" r="1.2" fill="#fff" fillOpacity="0.9"/>
      <circle cx="39.2" cy="28.8" r="1.2" fill="#fff" fillOpacity="0.9"/>
      <path d="M20 50 Q22 54 26 50 Q30 46 34 50 Q38 54 40 50" stroke="#09090B" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
      <path d="M8 63 Q14 70 22 63 Q30 56 38 63 Q46 70 52 63 L52 80 L8 80 Z" fill="#E7E5E4" fillOpacity="0.55"/>
    </svg>
  );
}

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background">

      {/* ═══ Atmospheric background layers ═══ */}
      <div aria-hidden className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(153,27,27,0.18) 0%, transparent 60%)' }} />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 40% at 50% 110%, rgba(249,115,22,0.10) 0%, transparent 65%)' }} />
        <div className="absolute inset-0" style={{ backgroundImage: 'var(--grain)', opacity: 0.07, mixBlendMode: 'overlay' }} />
        <div className="absolute bottom-0 inset-x-0 h-64 opacity-[0.05]"
          style={{
            backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 80px, #a4adb2 80px 82px, transparent 82px 160px)',
            maskImage: 'linear-gradient(to top, black, transparent)',
            WebkitMaskImage: 'linear-gradient(to top, black, transparent)',
          }} />
      </div>

      {/* ═══════════ NAVBAR ═══════════ */}
      <nav className="fixed top-0 inset-x-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-xl animate-flicker" aria-hidden>🔥</span>
            <div>
              <span className="font-display text-text-primary tracking-widest" style={{ fontSize: '15px' }}>REPOSOUL</span>
              <span className="hidden sm:inline text-text-muted ml-2" style={{ fontSize: '9px', letterSpacing: '0.1em' }}>
                RESURRECTION WORKBENCH
              </span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <a href="#journey" className="hidden sm:block text-xs text-text-muted hover:text-primary transition-colors">The Ritual</a>
            <a href="#features" className="hidden sm:block text-xs text-text-muted hover:text-primary transition-colors">Features</a>
            <Show when="signed-out">
              <SignInButton mode="redirect" forceRedirectUrl="/dashboard">
                <button className="text-xs px-4 py-1.5 rounded-pill bg-primary text-background font-semibold hover:bg-primary-hover transition-colors flex items-center gap-1.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
                  Sign in with GitHub
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link href="/dashboard"
                className="text-xs px-4 py-1.5 rounded-pill bg-primary text-background font-semibold hover:bg-primary-hover transition-colors">
                Enter the Crypt
              </Link>
              <UserButton />
            </Show>
          </div>
        </div>
      </nav>

      {/* ═══════════ HERO ═══════════ */}
      <section className="relative pt-36 pb-24 px-6 text-center">
        <GhostSVG className="absolute left-[8%] top-40 animate-float opacity-30 hidden md:block" size={70} />
        <GhostSVG className="absolute right-[10%] top-56 animate-float opacity-20 hidden md:block" size={50} />
        <GhostSVG className="absolute right-[18%] top-36 animate-float opacity-15 hidden lg:block" size={90} />

        <div style={{ '--i': 0 } as React.CSSProperties} className="plot">
          <p className="text-text-muted tracking-[0.35em] uppercase mb-6" style={{ fontSize: '11px' }}>
            Open Source Resurrection Workbench
          </p>

          <h1 className="font-display text-text-primary leading-[0.95] mb-4"
            style={{ fontSize: 'clamp(3.5rem, 9vw, 7rem)', letterSpacing: '-0.03em', textShadow: '0 0 60px rgba(153,27,27,0.35), 0 0 120px rgba(249,115,22,0.12)' }}>
            Give abandoned software
          </h1>
          <h2 className="font-display-italic mb-8"
            style={{
              fontSize: 'clamp(2rem, 5vw, 4rem)',
              background: 'linear-gradient(to top right, #F97316 0%, #FB923C 55%, #FCD34D 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: 'drop-shadow(0 0 25px rgba(249,115,22,0.35))',
            }}>
            a second life.
          </h2>

          <p className="text-text-secondary max-w-2xl mx-auto leading-relaxed mb-10 text-base sm:text-lg">
            Millions of open-source repositories die every year. Projects that once solved real
            problems, with real communities, quietly stop breathing. REPOSOUL finds them in the
            graveyard, performs the autopsy, and hands you the resurrection plan.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/discover"
              className="px-8 py-3 rounded-pill font-semibold text-sm transition-all hover:scale-105"
              style={{
                background: 'linear-gradient(to top right, #F97316 0%, #FB923C 60%, #FCD34D 100%)',
                color: '#09090B',
                boxShadow: '0 0 30px rgba(249,115,22,0.35), 0 0 80px rgba(249,115,22,0.12)',
              }}>
              Enter the Graveyard →
            </Link>
            <Link href="/setup"
              className="px-8 py-3 rounded-pill font-medium text-sm border border-border text-text-secondary
                         hover:border-primary/40 hover:text-primary transition-all">
              Setup Guide
            </Link>
          </div>

          <p className="text-text-muted mt-8" style={{ fontSize: '10px', letterSpacing: '0.15em' }}>
            489 TESTS PASSING · 12 MCP TOOLS · NO FAKED DATA
          </p>
        </div>
      </section>

      {/* ═══════════ EPITAPH MARQUEE ═══════════ */}
      <section className="relative border-y border-border/40 py-8 bg-surface/50 overflow-hidden">
        <div className="flex gap-16 whitespace-nowrap"
          style={{ animation: 'marquee 40s linear infinite', width: 'max-content' }}>
          {[...EPITAPHS, ...EPITAPHS, ...EPITAPHS].map((e, i) => (
            <span key={i} className="font-display-italic text-text-muted text-lg">{e}</span>
          ))}
        </div>
        <style>{`
          @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-33.33%); } }
          @media (prefers-reduced-motion: reduce) { div[style*="marquee"] { animation: none !important; } }
        `}</style>
      </section>

      {/* ═══════════ THE JOURNEY ═══════════ */}
      <section id="journey" className="relative py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-text-muted tracking-[0.3em] uppercase mb-3" style={{ fontSize: '10px' }}>The Ritual</p>
            <h3 className="font-display text-4xl sm:text-5xl text-text-primary" style={{ letterSpacing: '-0.02em' }}>
              From graveyard to rebirth
            </h3>
            <p className="text-text-secondary mt-4 max-w-xl mx-auto text-sm leading-relaxed">
              Six stages. Every one connected to the next through real functionality.
              No mockups, no dead buttons.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {JOURNEY.map((j, i) => (
              <div key={j.step}
                className="plot group relative bg-surface border border-border rounded-lg p-6 overflow-hidden hover:border-primary/30 transition-colors"
                style={{ '--i': i, '--tilt': ((i * 3) % 4) - 1.5 } as React.CSSProperties}>
                <span aria-hidden className="absolute -right-2 -top-4 font-display text-text-muted opacity-[0.07] select-none" style={{ fontSize: '7rem' }}>
                  {j.step}
                </span>
                <div className="flex items-baseline gap-3 mb-3">
                  <span className="font-mono text-primary font-bold" style={{ fontSize: '11px' }}>{j.step}</span>
                  <div>
                    <h4 className="font-display text-xl text-text-primary leading-none">{j.title}</h4>
                    <p className="font-display-italic text-primary/70 mt-1" style={{ fontSize: '13px' }}>{j.ghost}</p>
                  </div>
                </div>
                <p className="text-text-secondary text-xs leading-relaxed">{j.desc}</p>
                <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ TOMBSTONE SHOWCASE ═══════════ */}
      <section className="relative py-28 px-6 bg-surface/30 border-y border-border/40">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-text-muted tracking-[0.3em] uppercase mb-3" style={{ fontSize: '10px' }}>The Graveyard</p>
          <h3 className="font-display text-4xl sm:text-5xl text-text-primary mb-4" style={{ letterSpacing: '-0.02em' }}>
            Every repo is a tombstone
          </h3>
          <p className="text-text-secondary max-w-xl mx-auto text-sm leading-relaxed mb-16">
            Each card tells the story of a real abandoned project — its name, its mourners,
            how long it has been silent, and its cause of death.
          </p>

          <div className="grid gap-x-8 gap-y-16 grid-cols-1 sm:grid-cols-3 max-w-3xl mx-auto">
            {[
              { name: 'flux-store',  owner: 'acme-labs',  days: '2.4y', cause: 'Replaced by its own sequel',           stars: '12.4k', lang: 'TypeScript', shape: 'stone-gothic', tint: 0 },
              { name: 'py-cluster', owner: 'data-guild', days: '3.1y', cause: 'The maintainer moved on without a word', stars: '8.1k',  lang: 'Python',     shape: 'stone-round',  tint: 4 },
              { name: 'go-router',  owner: 'net-folk',   days: '1.8y', cause: 'Dependencies outgrew the project',       stars: '5.6k',  lang: 'Go',         shape: 'stone-slab',   tint: 1 },
            ].map((t, i) => (
              <div key={t.name} className="plot" style={{ '--i': i + 2 } as React.CSSProperties}>
                <div className="stone-wrap" style={{ '--tilt': i === 1 ? 1.5 : -1.5 } as React.CSSProperties}>
                  <div className="stone-peeker"><GhostSVG size={50} /></div>
                  <div className={`${t.shape} relative z-10 flex flex-col items-center text-center border p-5 pt-14 min-h-[240px]`}
                    style={{
                      background: `radial-gradient(ellipse at 30% 10%, rgba(164,173,178,0.15), transparent 70%), ${['#1a2730','#1a2d1a','#1f1e18','#1e1a2d'][t.tint]}`,
                      borderColor: 'rgba(164,173,178,0.25)',
                    }}>
                    <div className="font-display text-xs tracking-widest mb-2 opacity-60 text-tomb-mist">R.I.P.</div>
                    <div className="font-display text-xl text-tomb-mist">{t.name}</div>
                    <div className="text-text-muted text-xs mt-1 font-mono">{t.owner}</div>
                    <div className="text-xs font-mono tracking-wider mt-1.5 opacity-70 text-tomb-mist">silent {t.days}</div>
                    <p className="font-display-italic text-sm mt-4 text-tomb-mist" style={{ fontSize: '12px' }}>{t.cause}</p>
                    <div className="flex-1" />
                    <div className="mt-3 rounded-pill px-3 py-1 text-xs text-tomb-mist" style={{ background: 'rgba(164,173,178,0.12)' }}>
                      {t.lang} · ⭐ {t.stars}
                    </div>
                  </div>
                </div>
                <div className="stone-mound" />
              </div>
            ))}
          </div>

          <Link href="/discover" className="inline-block mt-14 text-primary text-sm hover:underline">
            Search the real graveyard →
          </Link>
        </div>
      </section>

      {/* ═══════════ FEATURES ═══════════ */}
      <section id="features" className="relative py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-text-muted tracking-[0.3em] uppercase mb-3" style={{ fontSize: '10px' }}>The Workbench</p>
            <h3 className="font-display text-4xl sm:text-5xl text-text-primary" style={{ letterSpacing: '-0.02em' }}>
              A serious tool, wearing the dark
            </h3>
            <p className="text-text-secondary mt-4 max-w-xl mx-auto text-sm leading-relaxed">
              Beneath the atmosphere is a production-grade engineering platform:
              24 services, 489 tests, real validation, zero fabricated results.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <div key={f.title}
                className="plot bg-surface border border-border rounded-lg p-6 hover:border-primary/25 transition-colors group"
                style={{ '--i': i + 3 } as React.CSSProperties}>
                <div className="text-3xl mb-4 opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all" aria-hidden>{f.icon}</div>
                <h4 className="font-display text-lg text-text-primary mb-2">{f.title}</h4>
                <p className="text-text-secondary text-xs leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ SOUL GUIDE SECTION ═══════════ */}
      <section className="relative py-24 px-6 border-y border-border/40 bg-surface/30">
        <div className="max-w-3xl mx-auto text-center">
          <div className="mx-auto w-20 mb-6 animate-soul-bob" style={{ filter: 'drop-shadow(0 0 15px rgba(249,115,22,0.35))' }}>
            <GhostSVG size={80} />
          </div>
          <h3 className="font-display text-3xl text-text-primary mb-3">The Soul Guide</h3>
          <p className="text-text-secondary text-sm leading-relaxed max-w-xl mx-auto mb-8">
            A watchful companion living in the sidebar. It knows the true state of your
            resurrections — never claims success when something failed.
          </p>
          <div className="bg-background/60 border border-border rounded-lg p-6 max-w-md mx-auto text-left">
            <div className="text-text-muted uppercase tracking-widest mb-3" style={{ fontSize: '9px' }}>SOUL GUIDE</div>
            <p className="font-display-italic text-text-primary text-sm leading-relaxed">
              "Welcome, explorer. There are projects waiting below."
            </p>
            <div className="mt-4 pt-4 border-t border-border/60 space-y-2.5">
              <p className="text-text-secondary text-xs italic">"Something is stirring in the graveyard."</p>
              <p className="text-success text-xs italic">"It's breathing again."</p>
              <p className="text-warning text-xs italic">"Not quite alive yet. Let's inspect the damage."</p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════ FINAL CTA ═══════════ */}
      <section className="relative py-32 px-6 text-center overflow-hidden">
        <div aria-hidden className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 60% 50% at 50% 100%, rgba(153,27,27,0.25) 0%, transparent 70%)' }} />
        <div className="relative">
          <h3 className="font-display text-4xl sm:text-6xl text-text-primary mb-6"
            style={{ letterSpacing: '-0.02em', textShadow: '0 0 50px rgba(153,27,27,0.4)' }}>
            The graveyard is full.
          </h3>
          <p className="font-display-italic text-text-secondary text-xl mb-10 max-w-lg mx-auto">
            Pick a grave. Start digging.
          </p>
          <Link href="/discover"
            className="inline-block px-10 py-4 rounded-pill font-semibold transition-all hover:scale-105"
            style={{
              background: 'linear-gradient(to top right, #F97316 0%, #FB923C 60%, #FCD34D 100%)',
              color: '#09090B',
              boxShadow: '0 0 40px rgba(249,115,22,0.4), 0 0 100px rgba(249,115,22,0.15)',
              fontSize: '15px',
            }}>
            Begin the First Resurrection
          </Link>
        </div>
      </section>

      {/* ═══════════ FOOTER ═══════════ */}
      <footer className="border-t border-border/40 py-10 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="text-lg animate-flicker" aria-hidden>🔥</span>
            <span className="font-display text-text-primary tracking-widest" style={{ fontSize: '13px' }}>REPOSOUL</span>
          </div>
          <p className="font-display-italic text-text-muted text-xs">Give abandoned software a second life.</p>
          <div className="flex items-center gap-4 text-xs text-text-muted">
            <Link href="/discover" className="hover:text-primary transition-colors">Graveyard</Link>
            <Link href="/setup"    className="hover:text-primary transition-colors">Setup</Link>
            <Link href="/dashboard" className="hover:text-primary transition-colors">Dashboard</Link>
            <a href="https://github.com/TejasRawool186/Reposoul" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">GitHub</a>
          </div>
        </div>
      </footer>

      <div aria-hidden className="pointer-events-none fixed inset-0 z-[1] opacity-[0.04]">
        <GhostSVG className="absolute left-[15%] bottom-[10%] animate-float" size={40} />
        <GhostSVG className="absolute right-[25%] bottom-[20%] animate-float" size={55} />
      </div>
    </div>
  );
}
