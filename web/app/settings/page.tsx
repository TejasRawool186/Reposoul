'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { useToken } from '@/lib/token-context';

const GROQ_KEY   = 'reposoul:groq-api-key';
const WS_DIR_KEY = 'reposoul:workspace-dir';

function Section({ title, description, children }: {
  title: string; description: string; children: React.ReactNode;
}) {
  return (
    <section className="bg-surface border border-border rounded-lg p-5 flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
        <p className="text-xs text-text-muted mt-0.5">{description}</p>
      </div>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-text-secondary">{label}</label>
      {children}
      {hint && <p className="text-xs text-text-muted leading-relaxed">{hint}</p>}
    </div>
  );
}

export default function SettingsPage() {
  const { token, setToken, hasToken } = useToken();

  const [ghDraft,   setGhDraft]   = useState('');
  const [groqKey,   setGroqKey]   = useState('');
  const [groqDraft, setGroqDraft] = useState('');
  const [wsDir,     setWsDir]     = useState('');
  const [wsDraft,   setWsDraft]   = useState('');
  const [saved,     setSaved]     = useState<string | null>(null);
  const [calmMode,  setCalmMode]  = useState(false);

  useEffect(() => {
    setGroqKey(localStorage.getItem(GROQ_KEY) ?? '');
    setWsDir(localStorage.getItem(WS_DIR_KEY) ?? '');
    setCalmMode(localStorage.getItem('reposoul:calm-mode') === 'true');
  }, []);

  function saveGitHub() {
    const t = ghDraft.trim();
    if (t) { setToken(t); setGhDraft(''); flash('GitHub token saved'); }
  }

  function clearGitHub() { setToken(''); flash('GitHub token cleared'); }

  function saveGroq() {
    const k = groqDraft.trim();
    if (k) {
      localStorage.setItem(GROQ_KEY, k);
      setGroqKey(k);
      setGroqDraft('');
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
    flash('Workspace directory saved');
  }

  function clearAllData() {
    if (!confirm('Clear all REPOSOUL settings stored in this browser? This cannot be undone.')) return;
    setToken('');
    localStorage.removeItem(GROQ_KEY);
    localStorage.removeItem(WS_DIR_KEY);
    localStorage.removeItem('reposoul:recent-searches');
    setGroqKey(''); setWsDir('');
    flash('All browser settings cleared');
  }

  function CalmModeToggle() {
    function toggle() {
      const next = !calmMode;
      localStorage.setItem('reposoul:calm-mode', String(next));
      setCalmMode(next);
      flash(next ? 'Calm mode on — effects disabled' : 'Atmosphere restored');
      window.location.reload();
    }
    return (
      <div className="flex items-center justify-between p-3 bg-elevated rounded-lg">
        <div>
          <p className="text-xs font-medium text-text-primary">Calm mode</p>
          <p className="text-xs text-text-muted mt-0.5">
            {calmMode ? 'All atmospheric effects disabled' : 'CRT scanlines and vignette active (subtle, non-interactive)'}
          </p>
        </div>
        <button onClick={toggle}
          className={`text-xs px-3 py-1.5 rounded border transition-colors ${
            calmMode
              ? 'border-success/40 text-success hover:bg-success/10'
              : 'border-primary/40 text-primary hover:bg-primary/10'
          }`}>
          {calmMode ? 'Restore atmosphere' : 'Enable calm mode'}
        </button>
      </div>
    );
  }

  function flash(msg: string) {
    setSaved(msg);
    setTimeout(() => setSaved(null), 2500);
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl animate-fade-in">
      <div>
        <h1 className="text-xl font-bold text-text-primary">Settings</h1>
        <p className="text-xs text-text-muted mt-0.5">
          GitHub tokens and the workspace directory are stored only in your browser. The Groq API key is sent to the application server per AI search request (not stored server-side, not logged). No credentials are written to disk by the web application.
        </p>
      </div>

      {saved && (
        <div className="bg-success/10 border border-success/30 rounded-lg px-4 py-2 text-xs text-success">
          {saved}
        </div>
      )}

      {/* GitHub Token */}
      <Section title="GitHub Token"
        description="Increases the GitHub API rate limit from 60 to 5000 requests per hour. Stored in sessionStorage — cleared when the tab closes.">
        <Field label="Current status">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${hasToken ? 'bg-success' : 'bg-text-muted'}`} />
            <span className="text-sm text-text-primary">
              {hasToken ? 'Token is set (value hidden)' : 'No token set'}
            </span>
          </div>
        </Field>
        <Field label="New token"
          hint="Create a token at github.com/settings/tokens. Minimum scope: public_repo (or no scopes for public-only access).">
          <div className="flex gap-2">
            <input
              type="password"
              value={ghDraft}
              onChange={e => setGhDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveGitHub()}
              placeholder="ghp_... or gho_..."
              className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors"
            />
            <Button size="sm" onClick={saveGitHub} disabled={!ghDraft.trim()}>Save</Button>
            {hasToken && <Button size="sm" variant="secondary" onClick={clearGitHub}>Clear</Button>}
          </div>
        </Field>
      </Section>

      {/* Groq API Key */}
      <Section title="Groq API Key"
        description="Powers AI query understanding for natural language search. The Groq key enables the openai/gpt-oss-20b model to interpret your search queries. Text embeddings always use the built-in deterministic fallback — Groq removed embedding support in 2026. Stored in localStorage.">
        <Field label="Current status">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${groqKey ? 'bg-success' : 'bg-text-muted'}`} />
            <span className="text-sm text-text-primary">
              {groqKey ? 'Groq key is set — AI query understanding active (openai/gpt-oss-20b)' : 'No key set — deterministic fallback active for all AI features'}
            </span>
          </div>
        </Field>
        <Field label="New key"
          hint="Get a free key at console.groq.com. Used for query understanding only — embeddings always use the built-in deterministic model.">
          <div className="flex gap-2">
            <input
              type="password"
              value={groqDraft}
              onChange={e => setGroqDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveGroq()}
              placeholder="gsk_..."
              className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors"
            />
            <Button size="sm" onClick={saveGroq} disabled={!groqDraft.trim()}>Save</Button>
            {groqKey && <Button size="sm" variant="secondary" onClick={clearGroq}>Clear</Button>}
          </div>
        </Field>
      </Section>

      {/* Workspace directory */}
      <Section title="Default Workspace Directory"
        description="When running reposoul workspace from the CLI, workspaces are created in this directory. This is a hint shown in the UI — the CLI reads REPOSOUL_WORKSPACE_DIR from your environment.">
        <Field label="Directory path"
          hint="Example: C:\Users\You\revival or ~/revival. Set REPOSOUL_WORKSPACE_DIR in your shell profile to apply it to the CLI.">
          <div className="flex gap-2">
            <input
              type="text"
              value={wsDraft || wsDir}
              onChange={e => setWsDraft(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveWsDir()}
              placeholder={wsDir || '~/reposoul/workspaces'}
              className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors"
            />
            <Button size="sm" onClick={saveWsDir}>Save</Button>
          </div>
        </Field>
      </Section>

      {/* Atmosphere control */}
      <Section title="Atmosphere & Effects"
        description="Control the visual atmosphere. Calm mode disables all atmospheric overlays (CRT scanlines, vignette). Effects are always non-interactive and never touch code or diffs.">
        <CalmModeToggle />
      </Section>

      {/* Data & Privacy */}
      <Section title="Data & Privacy"
        description="Manage locally stored data. No data is ever sent to REPOSOUL servers.">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between p-3 bg-elevated rounded-lg">
            <div>
              <p className="text-xs font-medium text-text-primary">Clear all browser settings</p>
              <p className="text-xs text-text-muted mt-0.5">Removes GitHub token, Groq key, workspace dir, and recent searches</p>
            </div>
            <button onClick={clearAllData}
              className="text-xs px-3 py-1.5 rounded border border-error/40 text-error hover:bg-error/10 transition-colors">
              Clear all
            </button>
          </div>
        </div>
      </Section>

      {/* About */}
      <div className="text-xs text-text-muted border-t border-border pt-4 leading-relaxed">
        <p><strong className="text-text-secondary">REPOSOUL</strong> — Open Source Resurrection Workbench</p>
        <p className="mt-1">GitHub tokens are stored in <code className="bg-elevated px-1 rounded">sessionStorage</code> (tab-scoped, cleared when the tab closes). The workspace directory preference is stored in <code className="bg-elevated px-1 rounded">localStorage</code> (browser-persisted).</p>
        <p className="mt-1">The Groq API key is stored in <code className="bg-elevated px-1 rounded">localStorage</code> and is sent to the Next.js application server on each AI search request so the server can call the Groq API on your behalf. It is not stored server-side, is not logged, and is not shared with any third party other than Groq.</p>
      </div>
    </div>
  );
}
