'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Moon, Flame, Skull, Sparkles, Vibrate, Eye, CheckCircle2, Plug, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import {
  useAtmosphere,
  type AtmospherePreset,
  type MotionPreference,
  type CreatureSpeed,
  type CreatureFrequency,
  type CreaturePlacement,
  type SpiderEncounterIntensity,
  type SpiderEncounterFrequency,
} from '@/components/AtmosphereProvider';
import { useToken } from '@/lib/token-context';
import { isVibrationSupported, triggerHaptic } from '@/lib/haptics';

const GROQ_KEY   = 'reposoul:groq-api-key';
const WS_DIR_KEY = 'reposoul:workspace-dir';

function Section({
  id,
  title,
  description,
  children,
}: {
  id?: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="bg-surface border border-border rounded-lg p-5 flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg text-text-primary">{title}</h2>
        <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-medium text-text-secondary">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-text-muted leading-relaxed">{hint}</p>}
    </div>
  );
}

const PRESETS: {
  id: AtmospherePreset;
  name: string;
  Icon: React.ComponentType<{ className?: string }>;
  summary: string;
}[] = [
  {
    id: 'calm',
    name: 'Calm',
    Icon: Moon,
    summary: 'Minimal subtle vignette, zero moving decorations. Ideal for focused engineering.',
  },
  {
    id: 'haunted',
    name: 'Haunted (Default)',
    Icon: Flame,
    summary: 'Corner webs, soft floating embers, and occasional Halloween.js eyes on atmospheric routes.',
  },
  {
    id: 'nightmare',
    name: 'Nightmare',
    Icon: Skull,
    summary: 'Stronger ember & blood glow, dropping spider, tombstones, and higher decoration cadence.',
  },
];

export default function SettingsPage() {
  const { token, setToken, hasToken, tokenFromOAuth } = useToken();
  const {
    preset,
    setPreset,
    effectsEnabled,
    setEffectsEnabled,
    motionMode,
    setMotionMode,
    prefersReducedMotion,
    smoothScrollEnabled,
    setSmoothScrollEnabled,
    hapticsEnabled,
    setHapticsEnabled,
    vibrationEnabled,
    setVibrationEnabled,
    previewInSettings,
    setPreviewInSettings,
    witchConfig,
    setWitchConfig,
    spiderConfig,
    setSpiderConfig,
    approachingSpiderConfig,
    setApproachingSpiderConfig,
    resetCreatureConfigs,
  } = useAtmosphere();

  const [ghDraft, setGhDraft]     = useState('');
  const [ghTestMsg, setGhTestMsg] = useState<string | null>(null);
  const [ghTesting, setGhTesting] = useState(false);
  const [groqKey, setGroqKey]     = useState('');
  const [groqDraft, setGroqDraft] = useState('');
  const [wsDir, setWsDir]         = useState('');
  const [wsDraft, setWsDraft]     = useState('');
  const [saved, setSaved]         = useState<string | null>(null);
  const [vibSupported, setVibSupported] = useState(false);

  useEffect(() => {
    setGroqKey(localStorage.getItem(GROQ_KEY) ?? '');
    setWsDir(localStorage.getItem(WS_DIR_KEY) ?? '');
    setVibSupported(isVibrationSupported());
  }, []);

  function flash(msg: string) {
    setSaved(msg);
    setTimeout(() => setSaved(null), 2800);
  }

  function saveGitHub() {
    const t = ghDraft.trim();
    if (t) {
      setToken(t);
      setGhDraft('');
      setGhTestMsg(null);
      triggerHaptic('success');
      flash('GitHub token saved in sessionStorage');
    }
  }

  async function testGitHubToken() {
    const t = ghDraft.trim() || token;
    if (!t) return;
    setGhTesting(true);
    setGhTestMsg(null);
    try {
      const res = await fetch('https://api.github.com/rate_limit', {
        headers: { Authorization: `Bearer ${t}`, 'User-Agent': 'REPOSOUL' },
      });
      if (res.ok) {
        const d = await res.json();
        triggerHaptic('success');
        setGhTestMsg(`Verified — ${d.rate?.remaining ?? '?'}/${d.rate?.limit ?? '?'} requests remaining`);
      } else {
        triggerHaptic('error');
        setGhTestMsg(`GitHub returned ${res.status} ${res.statusText}`);
      }
    } catch (e: any) {
      triggerHaptic('error');
      setGhTestMsg(`Failed: ${e.message}`);
    } finally {
      setGhTesting(false);
    }
  }

  function clearGitHub() {
    setToken('');
    setGhTestMsg(null);
    flash('GitHub token cleared');
  }

  function saveGroq() {
    const k = groqDraft.trim();
    if (k) {
      localStorage.setItem(GROQ_KEY, k);
      setGroqKey(k);
      setGroqDraft('');
      triggerHaptic('success');
      flash('Groq API key saved');
    }
  }

  function clearGroq() {
    localStorage.removeItem(GROQ_KEY);
    setGroqKey('');
    flash('Groq API key cleared');
  }

  function saveWsDir() {
    const d = wsDraft.trim();
    localStorage.setItem(WS_DIR_KEY, d);
    setWsDir(d);
    setWsDraft('');
    triggerHaptic('success');
    flash('Workspace directory saved');
  }

  function clearAllData() {
    if (!confirm('Reset all REPOSOUL settings, tokens, and preferences stored in this browser?')) return;
    setToken('');
    localStorage.removeItem(GROQ_KEY);
    localStorage.removeItem(WS_DIR_KEY);
    localStorage.removeItem('reposoul:recent-searches');
    localStorage.removeItem('reposoul:atmosphere-preset');
    localStorage.removeItem('reposoul:effects-enabled');
    localStorage.removeItem('reposoul:calm-mode');
    localStorage.removeItem('reposoul:motion-preference');
    localStorage.removeItem('reposoul:smooth-scroll');
    localStorage.removeItem('reposoul:haptics-enabled');
    localStorage.removeItem('reposoul:vibration-enabled');
    resetCreatureConfigs();
    setGroqKey('');
    setWsDir('');
    setPreset('haunted');
    setEffectsEnabled(true);
    setMotionMode('system');
    setSmoothScrollEnabled(true);
    setHapticsEnabled(true);
    setVibrationEnabled(false);
    flash('All browser settings reset to defaults');
  }

  return (
    <PageEnter className="flex flex-col gap-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <SoulMascot state="technician" size="md" priority />
        <div>
          <p className="section-label">Workbench Configuration</p>
          <h1 className="page-title text-4xl sm:text-5xl mt-1">Control Room</h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Manage API credentials, haunted atmosphere presets, motion behavior, and tactile feedback.
          </p>
        </div>
      </div>

      {saved && (
        <div
          role="status"
          className="bg-success/10 border border-success/35 rounded-lg px-4 py-2.5 text-xs text-success flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden />
          <span>{saved}</span>
        </div>
      )}

      {/* Integrations, Security & Devices */}
      <Section
        id="kiro-integration"
        title="Integrations, Security & Devices"
        description="Manage your Kiro IDE OAuth connection, inspect audit logs and active sessions, or prepare paired Local Agents."
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-elevated rounded-lg border border-border">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/15 border border-primary/35 flex items-center justify-center text-primary shrink-0">
              <Plug className="w-4 h-4" aria-hidden />
            </div>
            <div>
              <p className="text-sm font-medium text-text-primary">REPOSOUL Remote MCP for Kiro</p>
              <p className="text-xs text-text-muted mt-0.5">
                One-click Kiro installation, live OAuth connection status, and tool permissions.
              </p>
            </div>
          </div>
          <Link
            href="/settings/integrations/kiro"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary/90 shrink-0"
          >
            <span>Manage Kiro Integration</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <Link
            href="/settings/integrations"
            className="rounded-lg border border-border bg-elevated/60 p-3 text-xs hover:border-primary/40 transition-colors"
          >
            <div className="font-semibold text-text-primary">All Integrations →</div>
            <div className="text-text-muted mt-0.5">Kiro IDE, GitHub OAuth &amp; bridges</div>
          </Link>
          <Link
            href="/settings/security"
            className="rounded-lg border border-border bg-elevated/60 p-3 text-xs hover:border-primary/40 transition-colors"
          >
            <div className="font-semibold text-text-primary">Security &amp; Audit Log →</div>
            <div className="text-text-muted mt-0.5">Active sessions, revocation &amp; logs</div>
          </Link>
          <Link
            href="/settings/devices"
            className="rounded-lg border border-border bg-elevated/60 p-3 text-xs hover:border-primary/40 transition-colors"
          >
            <div className="font-semibold text-text-primary">Connected Devices →</div>
            <div className="text-text-muted mt-0.5">Optional Local Agent pairing</div>
          </Link>
        </div>
      </Section>

      {/* Atmosphere Presets */}
      <Section
        id="atmosphere"
        title="Haunted Atmosphere Engine"
        description="Powered by Halloween.js and GPU-only CSS embers. Control Room stays Calm by default unless Preview is toggled. All effects use pointer-events: none and never block dialogs, code, or forms."
      >
        <div className="flex items-center justify-between gap-3 p-3.5 bg-elevated rounded-lg border border-border">
          <div>
            <p className="text-sm font-medium text-text-primary">Enable atmospheric effects</p>
            <p className="text-xs text-text-muted mt-0.5">
              Master switch — turn off to disable all Halloween.js decorations, corner webs, and embers globally.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={effectsEnabled}
            onClick={() => {
              triggerHaptic('tap');
              setEffectsEnabled(!effectsEnabled);
              flash(!effectsEnabled ? 'Atmospheric effects enabled' : 'All atmospheric effects disabled');
            }}
            className={`tactile-btn px-3.5 py-1.5 rounded-md border text-xs font-semibold min-h-[36px] ${
              effectsEnabled
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-border bg-surface text-text-muted'
            }`}
          >
            {effectsEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {PRESETS.map(({ id, name, Icon, summary }) => {
            const active = preset === id;
            return (
              <button
                key={id}
                type="button"
                disabled={!effectsEnabled}
                onClick={() => {
                  triggerHaptic('card');
                  setPreset(id);
                  flash(`Atmosphere preset set to ${name}`);
                }}
                className={`tactile-btn text-left p-4 rounded-lg border transition-all disabled:opacity-45 ${
                  active
                    ? 'border-primary bg-primary/10 shadow-glow-sm'
                    : 'border-border bg-elevated hover:border-primary/30'
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <Icon className={`w-4 h-4 ${active ? 'text-primary' : 'text-text-muted'}`} aria-hidden />
                  <span className={`text-sm font-semibold ${active ? 'text-primary' : 'text-text-primary'}`}>
                    {name}
                  </span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">{summary}</p>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Eye className="w-3.5 h-3.5" aria-hidden />
            <span>Preview active preset directly inside Control Room</span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setPreviewInSettings(!previewInSettings);
            }}
            className={`tactile-btn text-xs px-3 py-1 rounded border ${
              previewInSettings
                ? 'border-primary/40 text-primary bg-primary/10'
                : 'border-border text-text-secondary bg-elevated'
            }`}
          >
            {previewInSettings ? 'Previewing Preset' : 'Calm Default Active'}
          </button>
        </div>
      </Section>

      {/* Haunted Creatures */}
      <Section
        id="creatures"
        title="Haunted Creatures"
        description="Independently tune opacity, size, speed, frequency, and effects for the Flying Witch, Top-Down Hanging Spider, and Landing Approaching Spider. All settings persist automatically."
      >
        {(preset === 'calm' || !effectsEnabled || prefersReducedMotion) && (
          <div className="bg-warning/10 border border-warning/30 rounded-lg px-3.5 py-2.5 text-xs text-warning flex flex-wrap items-center justify-between gap-2">
            <span>
              {prefersReducedMotion
                ? 'Reduced-motion mode is active — automatic creature animations are paused on live pages.'
                : !effectsEnabled
                  ? 'Atmospheric effects are disabled globally — enable them above to show creatures on pages.'
                  : 'Calm preset is active — switch to Haunted or Nightmare to animate creatures on pages.'}
            </span>
            {preset === 'calm' && effectsEnabled && !prefersReducedMotion && (
              <button
                type="button"
                onClick={() => {
                  setPreset('haunted');
                  flash('Switched atmosphere preset to Haunted');
                }}
                className="underline font-semibold hover:text-text-primary"
              >
                Switch to Haunted
              </button>
            )}
          </div>
        )}

        {/* Live Preview Stage */}
        <div className="relative rounded-lg border border-border bg-background overflow-hidden p-5 min-h-[170px]">
          <div className="flex items-center justify-between mb-3 relative z-10">
            <span className="section-label">Live Creature Visibility Preview</span>
            <span className="text-[11px] font-mono text-text-muted">
              Witch {Math.round(witchConfig.opacity * 100)}% · Spider {Math.round(spiderConfig.opacity * 100)}%
            </span>
          </div>

          {/* Sample foreground UI content — proves readability and z-index layering */}
          <div className="relative z-10 max-w-sm bg-surface/85 border border-border rounded-md p-3.5">
            <p className="font-display text-base text-text-primary">Give abandoned software a second life.</p>
            <p className="text-xs text-text-secondary mt-1">
              Foreground text and buttons always sit above the witch and remain unobstructed by the corner spider.
            </p>
            <span className="inline-block mt-2.5 px-3 py-1 rounded-pill bg-primary text-[#09090B] text-[11px] font-semibold">
              Sample Primary CTA
            </span>
          </div>

          {/* Witch preview (behind sample card z-[2]) */}
          {witchConfig.enabled && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-7 right-16 z-[2]"
              style={{
                width: `${Math.round(witchConfig.scale * 0.62)}px`,
                opacity: witchConfig.opacity,
              }}
            >
              <img
                src={prefersReducedMotion ? '/mascot/static/haunted-witch.png' : '/mascot/haunted-witch.gif'}
                alt=""
                width={437}
                height={399}
                className="w-full h-auto object-contain"
              />
            </div>
          )}

          {/* Spider preview (top edge with CSS web thread z-20) */}
          {spiderConfig.enabled && (
            <div
              aria-hidden
              className={`pointer-events-none absolute top-0 z-20 flex flex-col items-center ${
                spiderConfig.placement === 'left' ? 'left-4' : 'right-4'
              }`}
              style={{ width: `${Math.round(spiderConfig.scale * 0.78)}px` }}
            >
              <div
                className="w-px"
                style={{
                  height: '46px',
                  opacity: spiderConfig.opacity * 0.85,
                  background: 'linear-gradient(to bottom, rgba(226,232,240,0.6), rgba(226,232,240,0.28))',
                }}
              />
              <img
                src={prefersReducedMotion ? '/mascot/static/haunted-spider-topview.png' : '/mascot/haunted-spider-topview.gif'}
                alt=""
                width={437}
                height={399}
                className="w-full h-auto object-contain"
                style={{
                  marginTop: `-${Math.round(spiderConfig.scale * 0.78 * 0.2)}px`,
                  opacity: spiderConfig.opacity,
                }}
              />
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Flying Witch Controls */}
          <div className="bg-elevated border border-border rounded-lg p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Flying Witch</h3>
                <p className="text-[11px] text-text-muted">Left-to-right background broom flight</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={witchConfig.enabled}
                onClick={() => {
                  triggerHaptic('tap');
                  setWitchConfig({ enabled: !witchConfig.enabled });
                }}
                className={`tactile-btn px-3 py-1 rounded border text-xs font-semibold ${
                  witchConfig.enabled
                    ? 'border-primary/40 bg-primary/15 text-primary'
                    : 'border-border bg-surface text-text-muted'
                }`}
              >
                {witchConfig.enabled ? 'On' : 'Off'}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="witch-opacity" className="text-text-secondary">Opacity (10–75%)</label>
                <span className="font-mono text-text-primary">{Math.round(witchConfig.opacity * 100)}%</span>
              </div>
              <input
                id="witch-opacity"
                type="range"
                min={10}
                max={75}
                step={1}
                value={Math.round(witchConfig.opacity * 100)}
                onChange={e => setWitchConfig({ opacity: Number(e.target.value) / 100 })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="witch-size" className="text-text-secondary">Desktop size</label>
                <span className="font-mono text-text-primary">{witchConfig.scale}px</span>
              </div>
              <input
                id="witch-size"
                type="range"
                min={90}
                max={200}
                step={5}
                value={witchConfig.scale}
                onChange={e => setWitchConfig({ scale: Number(e.target.value) })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label htmlFor="witch-speed" className="text-text-secondary block mb-1">Flight speed</label>
                <select
                  id="witch-speed"
                  value={witchConfig.speed}
                  onChange={e => setWitchConfig({ speed: e.target.value as CreatureSpeed })}
                  className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="slow">Slow (12s)</option>
                  <option value="normal">Normal (10s)</option>
                  <option value="fast">Fast (8s)</option>
                </select>
              </div>
              <div>
                <label htmlFor="witch-freq" className="text-text-secondary block mb-1">Frequency</label>
                <select
                  id="witch-freq"
                  value={witchConfig.frequency}
                  onChange={e => setWitchConfig({ frequency: e.target.value as CreatureFrequency })}
                  className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="rare">Rare</option>
                  <option value="normal">Normal</option>
                  <option value="frequent">Frequent</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 pt-1 text-xs cursor-pointer">
              <span className="text-text-secondary">Landing page only</span>
              <input
                type="checkbox"
                checked={witchConfig.landingOnly ?? true}
                onChange={e => setWitchConfig({ landingOnly: e.target.checked })}
                className="accent-primary h-4 w-4 cursor-pointer"
              />
            </label>
          </div>

          {/* Hanging Spider Controls */}
          <div className="bg-elevated border border-border rounded-lg p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Hanging Spider (Top-Down)</h3>
                <p className="text-[11px] text-text-muted">Vertical web thread descent &amp; retract</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={spiderConfig.enabled}
                onClick={() => {
                  triggerHaptic('tap');
                  setSpiderConfig({ enabled: !spiderConfig.enabled });
                }}
                className={`tactile-btn px-3 py-1 rounded border text-xs font-semibold ${
                  spiderConfig.enabled
                    ? 'border-primary/40 bg-primary/15 text-primary'
                    : 'border-border bg-surface text-text-muted'
                }`}
              >
                {spiderConfig.enabled ? 'On' : 'Off'}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="spider-opacity" className="text-text-secondary">Opacity (10–70%)</label>
                <span className="font-mono text-text-primary">{Math.round(spiderConfig.opacity * 100)}%</span>
              </div>
              <input
                id="spider-opacity"
                type="range"
                min={10}
                max={70}
                step={1}
                value={Math.round(spiderConfig.opacity * 100)}
                onChange={e => setSpiderConfig({ opacity: Number(e.target.value) / 100 })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="spider-size" className="text-text-secondary">Desktop size</label>
                <span className="font-mono text-text-primary">{spiderConfig.scale}px</span>
              </div>
              <input
                id="spider-size"
                type="range"
                min={40}
                max={96}
                step={2}
                value={spiderConfig.scale}
                onChange={e => setSpiderConfig({ scale: Number(e.target.value) })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label htmlFor="spider-speed" className="text-text-secondary block mb-1">Descent speed</label>
                <select
                  id="spider-speed"
                  value={spiderConfig.speed}
                  onChange={e => setSpiderConfig({ speed: e.target.value as CreatureSpeed })}
                  className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="slow">Slow</option>
                  <option value="normal">Normal</option>
                  <option value="fast">Fast</option>
                </select>
              </div>
              <div>
                <label htmlFor="spider-freq" className="text-text-secondary block mb-1">Frequency</label>
                <select
                  id="spider-freq"
                  value={spiderConfig.frequency}
                  onChange={e => setSpiderConfig({ frequency: e.target.value as CreatureFrequency })}
                  className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="rare">Rare</option>
                  <option value="normal">Normal</option>
                  <option value="frequent">Frequent</option>
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label htmlFor="spider-placement" className="text-text-secondary block mb-1">Corner placement</label>
              <select
                id="spider-placement"
                value={spiderConfig.placement}
                onChange={e => setSpiderConfig({ placement: e.target.value as CreaturePlacement })}
                className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
              >
                <option value="alternating">Alternating (Top-Left / Top-Right)</option>
                <option value="left">Top-Left</option>
                <option value="right">Top-Right</option>
              </select>
            </div>
          </div>
        </div>

        {/* Approaching Spider Controls (Landing page only) */}
        <div className="bg-elevated border border-border rounded-lg p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={prefersReducedMotion ? '/mascot/static/haunted-spider.png' : '/mascot/haunted-spider.gif'}
                alt=""
                aria-hidden
                width={36}
                height={33}
                className="w-9 h-8 object-contain shrink-0 opacity-90"
              />
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Approaching Spider</h3>
                <p className="text-[11px] text-text-muted">
                  Landing page only — 3D depth approach &amp; ember particle dissolve
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={approachingSpiderConfig.enabled}
              onClick={() => {
                triggerHaptic('tap');
                setApproachingSpiderConfig({ enabled: !approachingSpiderConfig.enabled });
              }}
              className={`tactile-btn px-3 py-1 rounded border text-xs font-semibold ${
                approachingSpiderConfig.enabled
                  ? 'border-primary/40 bg-primary/15 text-primary'
                  : 'border-border bg-surface text-text-muted'
              }`}
            >
              {approachingSpiderConfig.enabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="approach-max-scale" className="text-text-secondary">
                  Maximum scale (1.2x–1.9x)
                </label>
                <span className="font-mono text-text-primary">
                  {approachingSpiderConfig.maxScale.toFixed(2)}x
                </span>
              </div>
              <input
                id="approach-max-scale"
                type="range"
                min={120}
                max={190}
                step={5}
                value={Math.round(approachingSpiderConfig.maxScale * 100)}
                onChange={e =>
                  setApproachingSpiderConfig({ maxScale: Number(e.target.value) / 100 })
                }
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label htmlFor="approach-intensity" className="text-text-secondary block mb-1">
                  Animation intensity
                </label>
                <select
                  id="approach-intensity"
                  value={approachingSpiderConfig.intensity}
                  onChange={e =>
                    setApproachingSpiderConfig({
                      intensity: e.target.value as SpiderEncounterIntensity,
                    })
                  }
                  className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="subtle">Subtle</option>
                  <option value="normal">Normal</option>
                  <option value="cinematic">Cinematic</option>
                </select>
              </div>
              <div>
                <label htmlFor="approach-frequency" className="text-text-secondary block mb-1">
                  Frequency
                </label>
                <select
                  id="approach-frequency"
                  value={approachingSpiderConfig.frequency}
                  onChange={e =>
                    setApproachingSpiderConfig({
                      frequency: e.target.value as SpiderEncounterFrequency,
                    })
                  }
                  className="w-full bg-surface border border-border rounded px-2.5 py-1.5 text-text-primary focus:outline-none focus:border-primary"
                >
                  <option value="once">Once per visit</option>
                  <option value="normal">Long cooldown</option>
                  <option value="frequent">Frequent replay</option>
                </select>
              </div>
            </div>
          </div>

          <label className="flex items-center justify-between gap-2 pt-1 text-xs cursor-pointer">
            <span className="text-text-secondary">Ember &amp; purple particle dissolve effect</span>
            <input
              type="checkbox"
              checked={approachingSpiderConfig.dissolveEnabled}
              onChange={e => setApproachingSpiderConfig({ dissolveEnabled: e.target.checked })}
              className="accent-primary h-4 w-4 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              resetCreatureConfigs();
              flash('Creature visibility defaults restored');
            }}
          >
            Reset creature defaults
          </Button>
        </div>
      </Section>

      {/* Motion & Smooth Scroll */}
      <Section
        title="Motion & Smooth Scrolling"
        description="Configure Framer Motion transitions, animated Soul mascot GIFs, and Lenis smooth scrolling on editorial pages."
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {([
            { id: 'system', label: 'System Default', desc: 'Follow OS prefers-reduced-motion' },
            { id: 'reduce', label: 'Reduced Motion', desc: 'Static Soul PNGs & minimal transitions' },
            { id: 'full',   label: 'Full Motion',    desc: 'Animated Soul GIFs & transitions' },
          ] as { id: MotionPreference; label: string; desc: string }[]).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setMotionMode(opt.id);
                flash(`Motion preference: ${opt.label}`);
              }}
              className={`tactile-btn text-left p-3 rounded-lg border text-xs ${
                motionMode === opt.id
                  ? 'border-primary bg-primary/10 text-text-primary'
                  : 'border-border bg-elevated text-text-secondary hover:border-primary/30'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                <Sparkles className={`w-3.5 h-3.5 ${motionMode === opt.id ? 'text-primary' : 'text-text-muted'}`} aria-hidden />
                <span>{opt.label}</span>
              </div>
              <p className="text-text-muted mt-1">{opt.desc}</p>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 p-3.5 bg-elevated rounded-lg border border-border">
          <div>
            <p className="text-sm font-medium text-text-primary">Lenis Smooth Scrolling (Editorial Routes)</p>
            <p className="text-xs text-text-muted mt-0.5">
              Applies to Landing and Setup pages only. Disabled automatically when reduced-motion is active ({prefersReducedMotion ? 'currently reduced' : 'active'}).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={smoothScrollEnabled}
            onClick={() => {
              triggerHaptic('tap');
              setSmoothScrollEnabled(!smoothScrollEnabled);
              flash(!smoothScrollEnabled ? 'Smooth scrolling enabled' : 'Smooth scrolling disabled');
            }}
            className={`tactile-btn px-3.5 py-1.5 rounded-md border text-xs font-semibold min-h-[36px] ${
              smoothScrollEnabled
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-border bg-surface text-text-muted'
            }`}
          >
            {smoothScrollEnabled ? 'On' : 'Off'}
          </button>
        </div>
      </Section>

      {/* Tactile & Web Haptics */}
      <Section
        title="Tactile Interaction & Web Haptics"
        description="Configure subtle tactile press feedback and optional Web Vibration API pulses on supported devices."
      >
        <div className="flex items-center justify-between gap-3 p-3.5 bg-elevated rounded-lg border border-border">
          <div>
            <p className="text-sm font-medium text-text-primary">Visual tactile press feedback</p>
            <p className="text-xs text-text-muted mt-0.5">Subtle scale and elevation shifts on buttons and cards.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hapticsEnabled}
            onClick={() => {
              setHapticsEnabled(!hapticsEnabled);
              flash(!hapticsEnabled ? 'Visual tactile feedback enabled' : 'Visual tactile feedback disabled');
            }}
            className={`tactile-btn px-3.5 py-1.5 rounded-md border text-xs font-semibold min-h-[36px] ${
              hapticsEnabled
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-border bg-surface text-text-muted'
            }`}
          >
            {hapticsEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-elevated rounded-lg border border-border">
          <div>
            <div className="flex items-center gap-2">
              <Vibrate className="w-4 h-4 text-primary" aria-hidden />
              <p className="text-sm font-medium text-text-primary">Web Vibration API (Opt-in)</p>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-border text-text-muted">
                {vibSupported ? 'Supported by browser' : 'Not supported in this browser'}
              </span>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              Never triggers automatically on load. Fires subtle 8–20ms pulses on actions when enabled.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            disabled={!vibSupported}
            aria-checked={vibrationEnabled}
            onClick={() => {
              const next = !vibrationEnabled;
              setVibrationEnabled(next);
              if (next && typeof navigator !== 'undefined' && navigator.vibrate) {
                navigator.vibrate(12);
              }
              flash(next ? 'Web vibration haptics enabled' : 'Web vibration haptics disabled');
            }}
            className={`tactile-btn px-3.5 py-1.5 rounded-md border text-xs font-semibold min-h-[36px] disabled:opacity-40 ${
              vibrationEnabled && vibSupported
                ? 'border-primary/40 bg-primary/15 text-primary'
                : 'border-border bg-surface text-text-muted'
            }`}
          >
            {vibrationEnabled && vibSupported ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </Section>

      {/* GitHub Token */}
      <Section
        title="GitHub Credentials"
        description="Raises GitHub API quota from 60 to 5,000 requests/hour. Manual tokens stay in sessionStorage (cleared when the tab closes)."
      >
        <div className="flex items-center gap-2 text-sm">
          <span className={`h-2.5 w-2.5 rounded-full ${hasToken ? 'bg-success' : 'bg-text-muted'}`} aria-hidden />
          <span className="text-text-primary">
            {hasToken
              ? tokenFromOAuth
                ? 'Connected via Clerk GitHub OAuth'
                : 'Manual token active (hidden)'
              : 'No token configured'}
          </span>
        </div>

        <Field
          label="Set or replace personal access token"
          htmlFor="settings-gh-token"
          hint="Create a token at github.com/settings/tokens. Public read-only or public_repo scope is enough."
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="settings-gh-token"
              type="password"
              value={ghDraft}
              onChange={e => setGhDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveGitHub()}
              placeholder="ghp_... or gho_..."
              className="flex-1 bg-elevated border border-border rounded-md px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary min-h-[40px]"
            />
            <Button size="sm" onClick={saveGitHub} disabled={!ghDraft.trim()}>Save</Button>
            <Button size="sm" variant="secondary" onClick={testGitHubToken} loading={ghTesting} disabled={!ghDraft.trim() && !hasToken}>
              Test
            </Button>
            {hasToken && <Button size="sm" variant="ghost" onClick={clearGitHub}>Clear</Button>}
          </div>
          {ghTestMsg && <p className="text-xs font-mono text-text-secondary mt-1">{ghTestMsg}</p>}
        </Field>
      </Section>

      {/* Groq API Key */}
      <Section
        title="AI Provider (Groq)"
        description="Enables natural-language query parsing in The Graveyard. Embeddings always run deterministically on the server. Key stays in browser localStorage."
      >
        <div className="flex items-center gap-2 text-sm">
          <span className={`h-2.5 w-2.5 rounded-full ${groqKey ? 'bg-success' : 'bg-text-muted'}`} aria-hidden />
          <span className="text-text-primary">
            {groqKey ? 'Groq API key active' : 'No Groq key — deterministic fallback active'}
          </span>
        </div>

        <Field
          label="Set or replace Groq API key"
          htmlFor="settings-groq-key"
          hint="Get a key at console.groq.com. Forwarded only per AI search request and never written to disk or logs."
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="settings-groq-key"
              type="password"
              value={groqDraft}
              onChange={e => setGroqDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveGroq()}
              placeholder="gsk_..."
              className="flex-1 bg-elevated border border-border rounded-md px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary min-h-[40px]"
            />
            <Button size="sm" onClick={saveGroq} disabled={!groqDraft.trim()}>Save</Button>
            {groqKey && <Button size="sm" variant="secondary" onClick={clearGroq}>Clear</Button>}
          </div>
        </Field>
      </Section>

      {/* Workspace directory */}
      <Section
        title="Workspace Directory"
        description="Default base path used by the web UI when creating Resurrection Chambers. For CLI commands, also set REPOSOUL_WORKSPACE_DIR."
      >
        <Field
          label="Directory path"
          htmlFor="settings-ws-dir"
          hint="Example: C:\ReposoulWorkspaces or ~/reposoul/workspaces"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="settings-ws-dir"
              type="text"
              value={wsDraft || wsDir}
              onChange={e => setWsDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveWsDir()}
              placeholder={wsDir || '~/reposoul/workspaces'}
              className="flex-1 bg-elevated border border-border rounded-md px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary min-h-[40px]"
            />
            <Button size="sm" onClick={saveWsDir}>Save</Button>
          </div>
        </Field>
      </Section>

      {/* Data & Privacy */}
      <Section
        title="Data, Privacy & Reset"
        description="All UI preferences and API keys stay local to your browser. No credentials are written to disk by the Next.js server."
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-elevated rounded-lg border border-border">
          <div>
            <p className="text-sm font-medium text-text-primary">Reset all browser settings</p>
            <p className="text-xs text-text-muted mt-0.5">
              Clears tokens, Groq key, workspace directory, search history, and atmosphere/motion preferences.
            </p>
          </div>
          <Button size="sm" variant="danger" onClick={clearAllData}>
            Reset All Settings
          </Button>
        </div>
      </Section>
    </PageEnter>
  );
}
