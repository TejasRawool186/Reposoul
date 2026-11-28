'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToken } from '@/lib/token-context';

type StepId = 'environment' | 'github' | 'ai' | 'workspace' | 'kiro' | 'ready';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'environment', label: 'Environment' },
  { id: 'github',      label: 'GitHub'      },
  { id: 'ai',          label: 'AI Provider' },
  { id: 'workspace',   label: 'Workspace'   },
  { id: 'kiro',        label: 'Kiro & MCP'  },
  { id: 'ready',       label: 'Ready'       },
];

function StatusDot({ status }: { status: string }) {
  const cls =
    status === 'ok'               ? 'bg-success' :
    status === 'needs-update'     ? 'bg-warning' :
    status === 'missing'          ? 'bg-error'   :
    status === 'optional-missing' ? 'bg-text-muted' : 'bg-text-muted';
  return <span className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${cls}`} />;
}

function CheckRow({ label, status, detail, instructions, required }: {
  label: string; status: string; detail: string; instructions: string; required: boolean;
}) {
  const icon = status === 'ok' ? '✓' : status === 'needs-update' ? '!' : status === 'missing' ? '✗' : '·';
  const color = status === 'ok' ? 'text-success' : status === 'needs-update' ? 'text-warning' :
    status === 'missing' ? 'text-error' : 'text-text-muted';

  return (
    <div className="flex items-start gap-3 py-3 border-b border-border last:border-0">
      <span className={`font-bold text-sm flex-shrink-0 mt-0.5 w-4 ${color}`}>{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-text-primary">{label}</span>
          {!required && <span className="text-xs text-text-muted">(optional)</span>}
        </div>
        <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{detail}</p>
        {status !== 'ok' && (
          <p className="text-xs text-text-muted mt-1 leading-relaxed">{instructions}</p>
        )}
      </div>
    </div>
  );
}

export default function SetupPage() {
  const { token, setToken, hasToken } = useToken();

  const [step, setStep]           = useState<StepId>('environment');
  const [envChecks, setEnvChecks] = useState<any>(null);
  const [envLoading, setEnvLoading] = useState(false);
  const [ghDraft, setGhDraft]     = useState('');
  const [ghTesting, setGhTesting] = useState(false);
  const [ghResult, setGhResult]   = useState<string | null>(null);
  const [groqKey, setGroqKey]     = useState('');
  const [groqDraft, setGroqDraft] = useState('');
  const [wsDir, setWsDir]         = useState('');
  const [wsDraft, setWsDraft]     = useState('');

  useEffect(() => {
    setGroqKey(localStorage.getItem('reposoul:groq-api-key') ?? '');
    setWsDir(localStorage.getItem('reposoul:workspace-dir') ?? '');
  }, []);

  async function runEnvCheck() {
    setEnvLoading(true);
    try {
      const res  = await fetch('/api/setup/check');
      const data = await res.json();
      setEnvChecks(data);
    } catch { setEnvChecks({ error: 'Could not reach /api/setup/check' }); }
    finally { setEnvLoading(false); }
  }

  useEffect(() => { if (step === 'environment') runEnvCheck(); }, [step]);

  async function testGitHub() {
    const t = ghDraft.trim() || token;
    if (!t) return;
    setGhTesting(true); setGhResult(null);
    try {
      const res = await fetch('https://api.github.com/rate_limit', {
        headers: { Authorization: `Bearer ${t}`, 'User-Agent': 'REPOSOUL' },
      });
      if (res.ok) {
        const data = await res.json();
        setGhResult(`Connected — ${data.rate?.remaining ?? '?'} / ${data.rate?.limit ?? '?'} requests remaining`);
        if (ghDraft.trim()) setToken(ghDraft.trim());
      } else {
        setGhResult(`Error ${res.status}: ${res.statusText}`);
      }
    } catch (e: any) {
      setGhResult(`Connection failed: ${e.message}`);
    } finally { setGhTesting(false); }
  }

  function saveGroq() {
    const k = groqDraft.trim();
    if (k) { localStorage.setItem('reposoul:groq-api-key', k); setGroqKey(k); setGroqDraft(''); }
  }

  function saveWsDir() {
    const d = wsDraft.trim();
    localStorage.setItem('reposoul:workspace-dir', d); setWsDir(d); setWsDraft('');
  }

  const stepIdx = STEPS.findIndex(s => s.id === step);

  return (
    <div className="flex flex-col gap-6 max-w-2xl animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-text-primary">Setup Guide</h1>
        <p className="text-xs text-text-muted mt-0.5">
          Configure REPOSOUL step by step. You can revisit any step at any time from <Link href="/settings" className="text-primary hover:underline">Settings</Link>.
        </p>
      </div>

      {/* Step tabs */}
      <div className="flex border-b border-border gap-1 overflow-x-auto">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            onClick={() => setStep(s.id)}
            className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors -mb-px ${
              step === s.id
                ? 'border-primary text-primary'
                : i < stepIdx
                  ? 'border-transparent text-success'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
            }`}
          >
            {i < stepIdx ? '✓ ' : ''}{s.label}
          </button>
        ))}
      </div>

      {/* ── Step 1: Environment ── */}
      {step === 'environment' && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-text-secondary">
            REPOSOUL checks your local environment for required dependencies.
          </p>
          {envLoading && <div className="flex justify-center py-8"><Spinner /></div>}
          {envChecks?.error && (
            <p className="text-sm text-error">{envChecks.error}</p>
          )}
          {envChecks && !envChecks.error && (
            <div className="bg-surface border border-border rounded-lg px-4 divide-y divide-border">
              {envChecks.checks?.map((c: any) => (
                <CheckRow key={c.id} label={c.label} status={c.status} detail={c.detail}
                  instructions={c.instructions} required={c.required} />
              ))}
            </div>
          )}
          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={runEnvCheck} disabled={envLoading}>Re-check</Button>
            <Button size="sm" onClick={() => setStep('github')}>Next: GitHub →</Button>
          </div>
        </div>
      )}

      {/* ── Step 2: GitHub ── */}
      {step === 'github' && (
        <div className="flex flex-col gap-4">
          <div className="bg-elevated border border-border rounded-lg p-4 text-xs text-text-secondary leading-relaxed">
            <p className="font-semibold text-text-primary mb-1">Why GitHub access?</p>
            <p>REPOSOUL uses the GitHub API to search repositories, fetch metadata, check activity, and retrieve dependency information. Without a token you are limited to 60 requests per hour (unauthenticated). With a token, the limit is 5,000 requests per hour.</p>
            <p className="mt-2 font-semibold text-text-primary">Required scope</p>
            <p>Create a classic token with <code className="bg-surface px-1 rounded">public_repo</code> scope (or no scopes for read-only public access). Never grant <code className="bg-surface px-1 rounded">repo:write</code> unless you intend to push branches.</p>
            <p className="mt-2">Create a token at <a href="https://github.com/settings/tokens" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">github.com/settings/tokens</a>.</p>
          </div>

          <div>
            <p className="text-xs font-medium text-text-secondary mb-1.5">Current status</p>
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${hasToken ? 'bg-success' : 'bg-text-muted'}`} />
              <span className="text-sm">{hasToken ? 'Token is set' : 'No token — 60 req/hr limit'}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-text-secondary">Enter token</label>
            <div className="flex gap-2">
              <input type="password" value={ghDraft} onChange={e => setGhDraft(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && testGitHub()}
                placeholder="ghp_... or gho_..."
                className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors" />
              <Button size="sm" onClick={testGitHub} loading={ghTesting} disabled={!ghDraft.trim() && !hasToken}>
                Test & save
              </Button>
            </div>
            {ghResult && (
              <p className={`text-xs mt-1 ${ghResult.startsWith('Connected') ? 'text-success' : 'text-error'}`}>{ghResult}</p>
            )}
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('environment')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('ai')}>Next: AI Provider →</Button>
          </div>
        </div>
      )}

      {/* ── Step 3: AI Provider ── */}
      {step === 'ai' && (
        <div className="flex flex-col gap-4">
          <div className="bg-elevated border border-border rounded-lg p-4 text-xs text-text-secondary leading-relaxed">
            <p className="font-semibold text-text-primary mb-1">AI-powered discovery (optional)</p>
            <p>REPOSOUL uses Groq to interpret natural language search queries and generate text embeddings for semantic ranking. Without a Groq key, deterministic fallback search is used — all features remain functional.</p>
            <p className="mt-2 font-semibold text-text-primary">Credential flow</p>
            <p>Your Groq key is stored in browser <code className="bg-surface px-1 rounded">localStorage</code>. When you run an AI search, it is sent to the REPOSOUL server as a request header, used to call Groq, and is <strong className="text-text-primary">not stored server-side or logged</strong>.</p>
            <p className="mt-2">Get a free key at <a href="https://console.groq.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">console.groq.com</a>.</p>
          </div>

          <div>
            <p className="text-xs font-medium text-text-secondary mb-1.5">Current status</p>
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${groqKey ? 'bg-success' : 'bg-text-muted'}`} />
              <span className="text-sm">{groqKey ? 'Groq key is set — AI features active' : 'No key — deterministic fallback active'}</span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-text-secondary">Groq API key</label>
            <div className="flex gap-2">
              <input type="password" value={groqDraft} onChange={e => setGroqDraft(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveGroq()}
                placeholder="gsk_..."
                className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors" />
              <Button size="sm" onClick={saveGroq} disabled={!groqDraft.trim()}>Save</Button>
            </div>
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('github')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('workspace')}>Next: Workspace →</Button>
          </div>
        </div>
      )}

      {/* ── Step 4: Workspace ── */}
      {step === 'workspace' && (
        <div className="flex flex-col gap-4">
          <div className="bg-elevated border border-border rounded-lg p-4 text-xs text-text-secondary leading-relaxed">
            <p className="font-semibold text-text-primary mb-1">Local workspaces</p>
            <p>When you run <code className="bg-surface px-1 rounded font-mono">reposoul workspace owner/repo</code>, REPOSOUL clones the repository and creates a workspace directory on your local machine. Set a preferred directory here as a reminder — you configure the actual directory via the <code className="bg-surface px-1 rounded font-mono">REPOSOUL_WORKSPACE_DIR</code> environment variable in your shell.</p>
            <p className="mt-2 font-semibold text-text-primary">Architecture note</p>
            <p>REPOSOUL workspaces are local to your machine. The dashboard connects to the same machine where the development server runs. There is no remote file access or cloud workspace sync.</p>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-text-secondary">Preferred workspace directory</label>
            <div className="flex gap-2">
              <input type="text" value={wsDraft || wsDir}
                onChange={e => setWsDraft(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && saveWsDir()}
                placeholder={wsDir || os_homedir_placeholder()}
                className="flex-1 bg-elevated border border-border rounded px-3 py-2 text-xs font-mono text-text-primary placeholder-text-muted focus:outline-none focus:border-primary transition-colors" />
              <Button size="sm" onClick={saveWsDir}>Save</Button>
            </div>
            {wsDir && <p className="text-xs text-success">Saved: {wsDir}</p>}
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('ai')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('kiro')}>Next: Kiro & MCP →</Button>
          </div>
        </div>
      )}

      {/* ── Step 5: Kiro & MCP ── */}
      {step === 'kiro' && (
        <div className="flex flex-col gap-4">
          <div className="bg-elevated border border-border rounded-lg p-4 text-xs text-text-secondary leading-relaxed space-y-2">
            <p className="font-semibold text-text-primary">What is MCP?</p>
            <p>The Model Context Protocol (MCP) is an open protocol that lets AI agents like Kiro call tools in external applications. REPOSOUL exposes 12 MCP tools that Kiro uses to search repositories, manage workspaces, and report task progress.</p>
            <p className="font-semibold text-text-primary mt-2">How to configure</p>
            <p>Add this to <code className="bg-surface px-1 rounded">.kiro/settings/mcp.json</code> in your project (already present in this workspace):</p>
            <pre className="bg-surface border border-border rounded p-3 font-mono text-text-primary overflow-x-auto text-xs mt-1">{mcpConfig}</pre>
            <p className="font-semibold text-text-primary mt-2">How to verify</p>
            <p>Open Kiro and check the MCP server panel. REPOSOUL tools should appear as <code className="bg-surface px-1 rounded">search_repositories</code>, <code className="bg-surface px-1 rounded">analyze_repository</code>, and 10 others.</p>
            <p className="font-semibold text-text-primary mt-2">Opening a workspace</p>
            <p>After running <code className="bg-surface px-1 rounded font-mono">reposoul workspace owner/repo</code>, go to the Workspaces page and click <strong className="text-text-primary">Open in Kiro</strong> to launch the workspace in Kiro IDE.</p>
          </div>

          <div className="flex gap-2 justify-between">
            <Button variant="secondary" size="sm" onClick={() => setStep('workspace')}>← Back</Button>
            <Button size="sm" onClick={() => setStep('ready')}>View readiness report →</Button>
          </div>
        </div>
      )}

      {/* ── Step 6: Ready ── */}
      {step === 'ready' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            <ReadyItem label="Node.js 18+" done={envChecks?.checks?.find((c: any) => c.id === 'node')?.status === 'ok'} />
            <ReadyItem label="Git installed" done={envChecks?.checks?.find((c: any) => c.id === 'git')?.status === 'ok'} />
            <ReadyItem label="GitHub token" done={hasToken} />
            <ReadyItem label="Groq AI key (optional)" done={!!groqKey} optional />
            <ReadyItem label="Workspace directory configured" done={!!wsDir} optional />
            <ReadyItem label="Kiro IDE (optional)" done={envChecks?.checks?.find((c: any) => c.id === 'kiro')?.status === 'ok'} optional />
          </div>

          <div className="bg-success/10 border border-success/30 rounded-lg p-4">
            <p className="text-success font-semibold text-sm">Minimum requirements met</p>
            <p className="text-xs text-text-muted mt-0.5">You can now discover, investigate, and analyse repositories. Workspace features require Git. AI features require a Groq key.</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/"><Button>Start discovering</Button></Link>
            <Link href="/discover"><Button variant="secondary">AI search</Button></Link>
            <Link href="/workspaces"><Button variant="secondary">Workspaces</Button></Link>
            <Link href="/settings"><Button variant="secondary">Settings</Button></Link>
          </div>
        </div>
      )}
    </div>
  );
}

function ReadyItem({ label, done, optional }: { label: string; done?: boolean; optional?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`font-bold ${done ? 'text-success' : optional ? 'text-text-muted' : 'text-warning'}`}>
        {done ? '✓' : optional ? '·' : '○'}
      </span>
      <span className={`text-sm ${done ? 'text-text-primary' : 'text-text-muted'}`}>{label}</span>
      {optional && !done && <span className="text-xs text-text-muted">(optional)</span>}
    </div>
  );
}

function os_homedir_placeholder(): string {
  if (typeof window !== 'undefined') {
    // Can't access os.homedir in the browser — provide a reasonable placeholder
    return '~/reposoul/workspaces';
  }
  return '~/reposoul/workspaces';
}

const mcpConfig = `{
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
