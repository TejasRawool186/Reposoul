'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { triggerHaptic } from '@/lib/haptics';

type StepId = 'environment' | 'github' | 'ai' | 'workspace' | 'kiro' | 'ready';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'environment', label: '1. Environment' },
  { id: 'github',      label: '2. GitHub'      },
  { id: 'ai',          label: '3. AI Provider' },
  { id: 'workspace',   label: '4. Workspace'   },
  { id: 'kiro',        label: '5. Kiro & MCP'  },
  { id: 'ready',       label: '6. Readiness'   },
];

const MCP_CONFIG = `{
  "mcpServers": {
    "reposoul": {
      "command": "node",
      "args": ["dist/mcp/server.js"],
      "env": {
        "GITHUB_TOKEN": "\${env:GITHUB_TOKEN}"
      }
    }
  }
}`;

function StepContextCard({
  configures,
  whyRequired,
  needed,
  howToObtain,
  ifFails,
}: {
  configures: string;
  whyRequired: string;
  needed: string;
  howToObtain: string;
  ifFails: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-elevated/80 border border-border rounded-lg p-4 text-xs space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <span className="text-text-muted uppercase tracking-wider text-[10px]">What this configures</span>
          <p className="text-text-primary mt-0.5 leading-relaxed">{configures}</p>
        </div>
        <div>
          <span className="text-text-muted uppercase tracking-wider text-[10px]">Why it is required</span>
          <p className="text-text-secondary mt-0.5 leading-relaxed">{whyRequired}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          triggerHaptic('tap');
          setOpen(o => !o);
        }}
        className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium pt-1"
        aria-expanded={open}
      >
        <span>{open ? 'Hide detailed instructions & recovery' : 'Show how to obtain & troubleshooting'}</span>
        {open ? <ChevronUp className="w-3.5 h-3.5" aria-hidden /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden />}
      </button>

      {open && (
        <div className="pt-2 border-t border-border/70 space-y-2 text-text-secondary leading-relaxed">
          <p><strong className="text-text-primary">What you need:</strong> {needed}</p>
          <p><strong className="text-text-primary">How to obtain it:</strong> {howToObtain}</p>
          <p><strong className="text-warning">If it fails:</strong> {ifFails}</p>
        </div>
      )}
    </div>
  );
}

function CheckRow({
  label,
  status,
  detail,
  instructions,
  required,
}: {
  label: string;
  status: string;
  detail: string;
  instructions: string;
  required: boolean;
}) {
  const ok = status === 'ok';
  const warn = status === 'needs-update';
  const missing = status === 'missing';

  return (
    <div className="flex items-start gap-3 py-3.5 border-b border-border last:border-0">
      {ok ? (
        <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-label="Ready" />
      ) : warn ? (
        <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-label="Needs update" />
      ) : missing ? (
        <XCircle className="w-4 h-4 text-error shrink-0 mt-0.5" aria-label="Missing" />
      ) : (
        <AlertTriangle className="w-4 h-4 text-text-muted shrink-0 mt-0.5" aria-label="Optional missing" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-text-primary">{label}</span>
          <span className="text-[11px] font-mono text-text-muted">
            ({required ? 'required' : 'optional'})
          </span>
        </div>
        <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{detail}</p>
        {!ok && (
          <p className="text-xs text-text-muted mt-1 leading-relaxed">{instructions}</p>
        )}
      </div>
    </div>
  );
}

export default function SetupPage() {
  const { token, setToken, hasToken } = useToken();

  const [step, setStep]             = useState<StepId>('environment');
  const [envChecks, setEnvChecks]   = useState<any>(null);
  const [envLoading, setEnvLoading] = useState(false);

  const [ghDraft, setGhDraft]       = useState('');
  const [ghTesting, setGhTesting]   = useState(false);
  const [ghResult, setGhResult]     = useState<{ ok: boolean; msg: string } | null>(null);

  const [groqKey, setGroqKey]       = useState('');
  const [groqDraft, setGroqDraft]   = useState('');
  const [groqStatus, setGroqStatus] = useState<string | null>(null);

  const [wsDir, setWsDir]           = useState('');
  const [wsDraft, setWsDraft]       = useState('');
  const [wsSavedMsg, setWsSavedMsg] = useState(false);
  const [copiedMcp, setCopiedMcp]   = useState(false);

  useEffect(() => {
    setGroqKey(localStorage.getItem('reposoul:groq-api-key') ?? '');
    setWsDir(localStorage.getItem('reposoul:workspace-dir') ?? '');
  }, []);

  const runEnvCheck = useCallback(async () => {
    setEnvLoading(true);
    try {
      const res = await fetch('/api/setup/check');
      const data = await res.json();
      setEnvChecks(data);
    } catch {
      setEnvChecks({ error: 'Could not reach /api/setup/check on the local Next.js server.' });
    } finally {
      setEnvLoading(false);
    }
  }, []);

  useEffect(() => {
    if (step === 'environment' || step === 'ready') {
      runEnvCheck();
    }
  }, [step, runEnvCheck]);

  async function testGitHub() {
    const t = ghDraft.trim() || token;
    if (!t) return;
    setGhTesting(true);
    setGhResult(null);
    try {
      const res = await fetch('https://api.github.com/rate_limit', {
        headers: { Authorization: `Bearer ${t}`, 'User-Agent': 'REPOSOUL' },
      });
      if (res.ok) {
        const data = await res.json();
        if (ghDraft.trim()) {
          setToken(ghDraft.trim());
          setGhDraft('');
        }
        triggerHaptic('success');
        setGhResult({
          ok: true,
          msg: `Verified — ${data.rate?.remaining ?? '?'} / ${data.rate?.limit ?? '?'} API requests remaining`,
        });
      } else {
        triggerHaptic('error');
        setGhResult({
          ok: false,
          msg: `GitHub rejected token (${res.status} ${res.statusText}). Verify token expiry and scopes.`,
        });
      }
    } catch (e: any) {
      triggerHaptic('error');
      setGhResult({ ok: false, msg: `Network error reaching GitHub API: ${e.message}` });
    } finally {
      setGhTesting(false);
    }
  }

  function saveGroq() {
    const k = groqDraft.trim();
    if (!k) return;
    if (!k.startsWith('gsk_')) {
      triggerHaptic('warning');
      setGroqStatus('Warning: Groq API keys typically start with "gsk_". Saved anyway — test in The Graveyard.');
    } else {
      triggerHaptic('success');
      setGroqStatus('Groq API key saved in browser localStorage.');
    }
    localStorage.setItem('reposoul:groq-api-key', k);
    setGroqKey(k);
    setGroqDraft('');
  }

  function saveWsDir() {
    const d = wsDraft.trim();
    localStorage.setItem('reposoul:workspace-dir', d);
    setWsDir(d);
    setWsDraft('');
    setWsSavedMsg(true);
    triggerHaptic('success');
    setTimeout(() => setWsSavedMsg(false), 2500);
  }

  async function copyMcpConfig() {
    await navigator.clipboard.writeText(MCP_CONFIG);
    triggerHaptic('success');
    setCopiedMcp(true);
    setTimeout(() => setCopiedMcp(false), 2000);
  }

  const stepIdx = STEPS.findIndex(s => s.id === step);
  const nodeOk = envChecks?.checks?.find((c: any) => c.id === 'node')?.status === 'ok';
  const gitOk  = envChecks?.checks?.find((c: any) => c.id === 'git')?.status === 'ok';
  const kiroOk = envChecks?.checks?.find((c: any) => c.id === 'kiro')?.status === 'ok';
  const requiredMet = Boolean(envChecks && !envChecks.error && nodeOk && gitOk);

  const mascotState =
    step === 'ready'
      ? envChecks
        ? requiredMet
          ? 'victory'
          : 'broken'
        : 'technician'
      : 'technician';

  return (
    <PageEnter className="flex flex-col gap-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <SoulMascot state={mascotState} size="md" priority />
        <div>
          <p className="section-label">Guided Configuration</p>
          <h1 className="page-title text-4xl sm:text-5xl mt-1">The Ritual</h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Verify local tooling, connect credentials, and test readiness before exhuming repositories.
          </p>
        </div>
      </div>

      {/* Step tabs */}
      <div className="flex border-b border-border gap-1 overflow-x-auto" role="tablist" aria-label="Setup steps">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={step === s.id}
            onClick={() => {
              triggerHaptic('tap');
              setStep(s.id);
            }}
            className={`tactile-btn px-3.5 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${
              step === s.id
                ? 'border-primary text-primary'
                : i < stepIdx
                  ? 'border-transparent text-success'
                  : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Step 1: Environment */}
      {step === 'environment' && (
        <div className="flex flex-col gap-4">
          <StepContextCard
            configures="Verifies local Node.js (v18+), Git CLI, Kiro IDE, and VS Code binaries on your system PATH."
            whyRequired="Node.js powers the REPOSOUL server and MCP tools; Git is required to clone and inspect repository diffs."
            needed="Node.js 18+ and Git installed locally. Kiro IDE is optional for automated workspace launches."
            howToObtain="Install Node.js LTS from nodejs.org and Git from git-scm.com, then restart your terminal/dev server."
            ifFails="Ensure node and git binaries are on your system PATH, then click Re-check."
          />

          {envLoading && <div className="flex justify-center py-8"><Spinner /></div>}
          {envChecks?.error && (
            <div className="bg-error/10 border border-error/35 rounded-lg p-4 text-xs text-error">
              {envChecks.error}
            </div>
          )}
          {envChecks && !envChecks.error && (
            <div className="bg-surface border border-border rounded-lg px-4">
              {envChecks.checks?.map((c: any) => (
                <CheckRow
                  key={c.id}
                  label={c.label}
                  status={c.status}
                  detail={c.detail}
                  instructions={c.instructions}
                  required={c.required}
                />
              ))}
            </div>
          )}

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={runEnvCheck} disabled={envLoading}>
              <RefreshCw className={`w-3.5 h-3.5 ${envLoading ? 'animate-spin' : ''}`} aria-hidden />
              <span>Re-check Environment</span>
            </Button>
            <Button size="sm" onClick={() => setStep('github')}>Next: GitHub →</Button>
          </div>
        </div>
      )}

      {/* Step 2: GitHub */}
      {step === 'github' && (
        <div className="flex flex-col gap-4">
          <StepContextCard
            configures="GitHub API authentication token (stored in browser sessionStorage or supplied automatically via Clerk GitHub OAuth)."
            whyRequired="Unauthenticated GitHub API requests are capped at 60/hour. Authentication raises the quota to 5,000/hour."
            needed="A GitHub Personal Access Token (classic public_repo or read-only fine-grained PAT)."
            howToObtain="Visit github.com/settings/tokens → Generate new token → select public_repo (read-only is sufficient unless pushing)."
            ifFails="Check for leading/trailing spaces, expired tokens, or corporate proxy restrictions, then test again."
          />

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm">
              {hasToken ? (
                <CheckCircle2 className="w-4 h-4 text-success" aria-hidden />
              ) : (
                <AlertTriangle className="w-4 h-4 text-warning" aria-hidden />
              )}
              <span className="font-medium text-text-primary">
                {hasToken ? 'GitHub token currently loaded in session' : 'No token loaded — 60 req/hr unauthenticated limit'}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="setup-gh-token" className="text-xs font-medium text-text-secondary">
                Personal Access Token (ghp_ / gho_)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="setup-gh-token"
                  type="password"
                  value={ghDraft}
                  onChange={e => setGhDraft(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && testGitHub()}
                  placeholder="ghp_... or gho_..."
                  className="flex-1 bg-elevated border border-border rounded-md px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary min-h-[40px]"
                />
                <Button size="sm" onClick={testGitHub} loading={ghTesting} disabled={!ghDraft.trim() && !hasToken}>
                  Test &amp; Save
                </Button>
              </div>
              {ghResult && (
                <p className={`text-xs font-mono mt-1 ${ghResult.ok ? 'text-success' : 'text-error'}`}>
                  {ghResult.msg}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('environment')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('ai')}>Next: AI Provider →</Button>
          </div>
        </div>
      )}

      {/* Step 3: AI Provider */}
      {step === 'ai' && (
        <div className="flex flex-col gap-4">
          <StepContextCard
            configures="Optional Groq API key for natural-language query parsing in The Graveyard."
            whyRequired="Optional — without it, REPOSOUL uses its built-in deterministic parser and embeddings so search still works."
            needed="A Groq API key (gsk_...)."
            howToObtain="Sign in at console.groq.com → API Keys → Create API Key. Stored only in your browser localStorage."
            ifFails="If AI search reports an auth error, regenerate the key at console.groq.com or clear it to fall back to deterministic mode."
          />

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm">
              {groqKey ? (
                <CheckCircle2 className="w-4 h-4 text-success" aria-hidden />
              ) : (
                <AlertTriangle className="w-4 h-4 text-text-muted" aria-hidden />
              )}
              <span className="font-medium text-text-primary">
                {groqKey ? 'Groq API key saved — AI query parsing enabled' : 'No Groq key — deterministic fallback active'}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="setup-groq-key" className="text-xs font-medium text-text-secondary">
                Groq API Key (optional)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="setup-groq-key"
                  type="password"
                  value={groqDraft}
                  onChange={e => setGroqDraft(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && saveGroq()}
                  placeholder="gsk_..."
                  className="flex-1 bg-elevated border border-border rounded-md px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary min-h-[40px]"
                />
                <Button size="sm" onClick={saveGroq} disabled={!groqDraft.trim()}>
                  Save Key
                </Button>
              </div>
              {groqStatus && <p className="text-xs text-text-secondary mt-1">{groqStatus}</p>}
            </div>
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('github')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('workspace')}>Next: Workspace →</Button>
          </div>
        </div>
      )}

      {/* Step 4: Workspace */}
      {step === 'workspace' && (
        <div className="flex flex-col gap-4">
          <StepContextCard
            configures="Default parent directory used when initializing Resurrection Chambers from the web UI."
            whyRequired="Workspaces clone abandoned repositories onto your local disk so diffs, git status, and validation run on real code."
            needed="An absolute local folder path with write permissions (e.g. C:\\ReposoulWorkspaces or ~/reposoul/workspaces)."
            howToObtain="Choose or create any writable local directory. For the CLI, also export REPOSOUL_WORKSPACE_DIR in your shell."
            ifFails="Verify the directory path has no illegal characters and that the local Next.js server user has write access."
          />

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <label htmlFor="setup-ws-dir" className="text-xs font-medium text-text-secondary block">
              Preferred workspace directory
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="setup-ws-dir"
                type="text"
                value={wsDraft || wsDir}
                onChange={e => setWsDraft(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveWsDir()}
                placeholder="C:\ReposoulWorkspaces or ~/reposoul/workspaces"
                className="flex-1 bg-elevated border border-border rounded-md px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary min-h-[40px]"
              />
              <Button size="sm" onClick={saveWsDir}>Save Path</Button>
            </div>
            {(wsSavedMsg || wsDir) && (
              <p className="text-xs font-mono text-success">
                Active directory preference: {wsDir || '(default)'}
              </p>
            )}
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('ai')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('kiro')}>Next: Kiro &amp; MCP →</Button>
          </div>
        </div>
      )}

      {/* Step 5: Kiro & MCP */}
      {step === 'kiro' && (
        <div className="flex flex-col gap-4">
          <StepContextCard
            configures="Model Context Protocol (MCP) server configuration linking Kiro IDE to REPOSOUL's 12 resurrection tools."
            whyRequired="Optional — enables AI agents inside Kiro IDE to search repositories, run autopsies, and report live task progress to the dashboard."
            needed="Compiled dist/mcp/server.js (via npm run build at repo root) and .kiro/settings/mcp.json."
            howToObtain="Run npm run build in the REPOSOUL root directory and ensure .kiro/settings/mcp.json contains the snippet below."
            ifFails="Confirm dist/mcp/server.js exists and GITHUB_TOKEN is exported in your environment before opening Kiro."
          />

          <div className="bg-surface border border-primary/35 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-text-primary">One-Click Remote MCP Setup (Recommended)</p>
              <p className="text-xs text-text-secondary mt-0.5">
                Skip manual JSON editing — install REPOSOUL into Kiro IDE via OAuth 2.1 + PKCE.
              </p>
            </div>
            <Link
              href="/settings/integrations/kiro"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary/90 shrink-0"
            >
              Open Kiro Integration →
            </Link>
          </div>

          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-text-secondary">Local stdio fallback (.kiro/settings/mcp.json)</span>
              <Button size="sm" variant="secondary" onClick={copyMcpConfig}>
                {copiedMcp ? <Check className="w-3.5 h-3.5 text-success" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
                <span>{copiedMcp ? 'Copied' : 'Copy JSON'}</span>
              </Button>
            </div>
            <pre className="bg-elevated border border-border rounded-md p-3.5 font-mono text-text-primary overflow-x-auto text-xs leading-relaxed" data-lenis-prevent>
              {MCP_CONFIG}
            </pre>
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('workspace')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('ready')}>View Readiness Report →</Button>
          </div>
        </div>
      )}

      {/* Step 6: Readiness */}
      {step === 'ready' && (
        <div className="flex flex-col gap-4">
          <div className="bg-surface border border-border rounded-lg p-5 space-y-3">
            <ReadyItem label="Node.js 18+ runtime" done={nodeOk} loading={envLoading} />
            <ReadyItem label="Git CLI available" done={gitOk} loading={envLoading} />
            <ReadyItem label="GitHub token configured" done={hasToken} optional />
            <ReadyItem label="Groq AI key (natural-language intent)" done={!!groqKey} optional />
            <ReadyItem label="Workspace directory preference" done={!!wsDir} optional />
            <ReadyItem label="Kiro IDE detected" done={kiroOk} optional loading={envLoading} />
          </div>

          {envLoading ? (
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <Spinner size="sm" />
              <span>Verifying environment checks…</span>
            </div>
          ) : requiredMet ? (
            <div className="bg-success/10 border border-success/35 rounded-lg p-4">
              <p className="text-success font-semibold text-sm">Minimum workbench requirements verified</p>
              <p className="text-xs text-text-secondary mt-1">
                Node.js and Git checks passed. You can discover repositories, perform autopsies, draft blueprints, and manage local workspaces.
              </p>
            </div>
          ) : (
            <div className="bg-error/10 border border-error/35 rounded-lg p-4">
              <p className="text-error font-semibold text-sm">Required local dependencies are missing or unreachable</p>
              <p className="text-xs text-text-secondary mt-1">
                Return to Step 1 (Environment) to inspect which required check failed before creating local workspaces.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <Link href="/dashboard"><Button size="sm">Open The Crypt</Button></Link>
            <Link href="/discover"><Button size="sm" variant="secondary">The Graveyard</Button></Link>
            <Link href="/workspaces"><Button size="sm" variant="secondary">Workspaces</Button></Link>
            <Link href="/settings"><Button size="sm" variant="ghost">Control Room</Button></Link>
          </div>
        </div>
      )}
    </PageEnter>
  );
}

function ReadyItem({
  label,
  done,
  optional,
  loading,
}: {
  label: string;
  done?: boolean;
  optional?: boolean;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      {loading ? (
        <Spinner size="sm" />
      ) : done ? (
        <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden />
      ) : optional ? (
        <AlertTriangle className="w-4 h-4 text-text-muted shrink-0" aria-hidden />
      ) : (
        <XCircle className="w-4 h-4 text-error shrink-0" aria-hidden />
      )}
      <span className={done ? 'text-text-primary font-medium' : 'text-text-secondary'}>{label}</span>
      {optional && !done && <span className="text-xs text-text-muted">(optional)</span>}
    </div>
  );
}
