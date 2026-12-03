'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  Plug,
  RefreshCw,
  ShieldCheck,
  Unplug,
  Wrench,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageEnter } from '@/components/MotionPrimitives';
import { SoulMascot } from '@/components/SoulMascot';
import type {
  KiroConnectionSnapshot,
  KiroConnectionState,
} from '@/lib/mcp/connection-state';
import type { KiroInstallLinks } from '@/lib/kiro-install';
import { triggerHaptic } from '@/lib/haptics';

interface McpConnectionResponse extends KiroConnectionSnapshot {
  install: KiroInstallLinks;
}

interface RecentAuditItem {
  id:             string;
  tool_name:      string;
  result_summary: string | null;
  duration_ms:    number | null;
  created_at:     string;
}

const STATE_BADGE: Record<
  KiroConnectionState,
  { label: string; badgeClass: string; dotClass: string; headline: string; detail: string }
> = {
  not_connected: {
    label:      'Not Connected',
    badgeClass: 'bg-elevated border-border text-text-secondary',
    dotClass:   'bg-text-muted',
    headline:   'Connect REPOSOUL to Kiro IDE in one click',
    detail:     'No manual mcp.json editing or GitHub PAT copying required. Kiro will authenticate securely with OAuth 2.1 + PKCE.',
  },
  link_opened: {
    label:      'Waiting for Kiro…',
    badgeClass: 'bg-primary/10 border-primary/35 text-primary',
    dotClass:   'bg-primary animate-pulse',
    headline:   'Waiting for Kiro to confirm…',
    detail:     'Confirm adding REPOSOUL in the Kiro dialog. Kiro will open your browser to complete OAuth authorization.',
  },
  oauth_pending: {
    label:      'OAuth Pending',
    badgeClass: 'bg-warning/10 border-warning/35 text-warning',
    dotClass:   'bg-warning animate-pulse',
    headline:   'Authorize REPOSOUL in the browser window',
    detail:     'Approve the requested MCP scopes on the consent screen. This page updates automatically once granted.',
  },
  connected: {
    label:      'Connected',
    badgeClass: 'bg-success/10 border-success/35 text-success',
    dotClass:   'bg-success',
    headline:   'REPOSOUL Remote MCP is active in Kiro',
    detail:     'Your Kiro IDE session is authenticated with a per-user OAuth 2.1 JWT and scoped tool permissions.',
  },
  expired: {
    label:      'Session Expired',
    badgeClass: 'bg-warning/10 border-warning/35 text-warning',
    dotClass:   'bg-warning',
    headline:   'Session expired — Reconnect',
    detail:     'Your previous OAuth session expired. Click below to re-authorize REPOSOUL in Kiro.',
  },
  revoked: {
    label:      'Disconnected',
    badgeClass: 'bg-elevated border-border text-text-muted',
    dotClass:   'bg-text-muted',
    headline:   'Disconnected — Access revoked',
    detail:     'Previous Kiro tokens have been invalidated. You can reconnect at any time.',
  },
  error: {
    label:      'Connection Error',
    badgeClass: 'bg-red-950/40 border-red-500/40 text-red-300',
    dotClass:   'bg-red-400',
    headline:   'Unable to complete Kiro connection',
    detail:     'Review the error below and retry or check troubleshooting steps.',
  },
};

function formatTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

export default function KiroIntegrationPage() {
  const [data, setData]               = useState<McpConnectionResponse | null>(null);
  const [loading, setLoading]         = useState(true);
  const [busy, setBusy]               = useState(false);
  const [fetchError, setFetchError]   = useState<string | null>(null);
  const [copiedJson, setCopiedJson]   = useState(false);
  const [showManual, setShowManual]   = useState(false);
  const [recentLogs, setRecentLogs]   = useState<RecentAuditItem[]>([]);

  const loadStatus = useCallback(async () => {
    try {
      const [res, logsRes] = await Promise.all([
        fetch('/api/mcp-connection', { cache: 'no-store' }),
        fetch('/api/mcp-audit-logs?limit=8', { cache: 'no-store' }).catch(() => null),
      ]);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }
      const json = (await res.json()) as McpConnectionResponse;
      setData(json);
      setFetchError(null);
      if (logsRes && logsRes.ok) {
        const logsJson = await logsRes.json().catch(() => ({}));
        setRecentLogs(logsJson.logs ?? []);
      }
    } catch (err: any) {
      setFetchError(err?.message ?? 'Failed to load Kiro connection state');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Poll automatically while waiting for Kiro confirmation or OAuth approval
  useEffect(() => {
    const state = data?.state;
    if (state !== 'link_opened' && state !== 'oauth_pending') return;

    const timer = setInterval(() => {
      loadStatus();
    }, 2000);
    return () => clearInterval(timer);
  }, [data?.state, loadStatus]);

  async function handleAddToKiro(scheme: 'https' | 'kiro' = 'https') {
    if (!data?.install) return;
    setBusy(true);
    triggerHaptic('tap');

    const targetUrl = scheme === 'kiro' ? data.install.deepLinkUrl : data.install.installUrl;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');

    try {
      const res = await fetch('/api/mcp-connection', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ action: 'link_opened' }),
      });
      if (res.ok) {
        const updated = (await res.json()) as McpConnectionResponse;
        setData(updated);
      }
    } catch {
      // Non-fatal: polling will continue to refresh status
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    triggerHaptic('tap');
    try {
      const res = await fetch('/api/mcp-connection', {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Failed to disconnect');
      }
      const updated = (await res.json()) as McpConnectionResponse;
      setData(updated);
      triggerHaptic('success');
    } catch (err: any) {
      triggerHaptic('error');
      setFetchError(err?.message ?? 'Failed to revoke access');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetError() {
    setBusy(true);
    try {
      const res = await fetch('/api/mcp-connection', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ action: 'reset' }),
      });
      if (res.ok) {
        setData((await res.json()) as McpConnectionResponse);
      }
    } finally {
      setBusy(false);
    }
  }

  function copyManualConfig() {
    if (!data?.install) return;
    const snippet = JSON.stringify(
      {
        mcpServers: {
          [data.install.serverName.toLowerCase()]: data.install.config,
        },
      },
      null,
      2,
    );
    navigator.clipboard.writeText(snippet);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  }

  const state: KiroConnectionState = data?.state ?? 'not_connected';
  const meta = STATE_BADGE[state];

  const primaryLabel =
    state === 'expired'
      ? 'Session expired — Reconnect'
      : state === 'link_opened'
        ? 'Re-open Kiro Install Link'
        : 'Add RepoSoul to Kiro';

  return (
    <PageEnter className="flex flex-col gap-6 max-w-4xl">
      {/* Back + Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 text-xs text-text-muted">
          <Link
            href="/settings/integrations"
            className="inline-flex items-center gap-1.5 hover:text-text-primary"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
            <span>Integrations</span>
          </Link>
          <span>/</span>
          <span className="text-text-primary">Kiro IDE</span>
          <span className="ml-auto">
            <Link href="/settings/security" className="text-primary hover:underline">
              Security &amp; Audit Log →
            </Link>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <SoulMascot state={state === 'connected' ? 'idle' : 'technician'} size="md" priority />
          <div>
            <p className="section-label">IDE Integration</p>
            <h1 className="page-title text-3xl sm:text-4xl mt-1">Kiro IDE Remote MCP</h1>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              Connect Kiro IDE directly to REPOSOUL&apos;s cloud MCP server with zero manual configuration or tokens in URLs.
            </p>
          </div>
        </div>
      </div>

      {fetchError && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" aria-hidden />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Connection Status Card */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-xs font-medium ${meta.badgeClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} aria-hidden />
                {meta.label}
              </span>
              {data?.lastVerifiedAt && (
                <span className="inline-flex items-center gap-1 text-xs text-text-muted">
                  <Clock className="w-3.5 h-3.5" aria-hidden />
                  Last verified: {formatTime(data.lastVerifiedAt)}
                </span>
              )}
            </div>
            <h2 className="font-display text-xl text-text-primary pt-1">
              {loading ? 'Checking Kiro connection status…' : meta.headline}
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {state === 'error' && data?.errorMessage ? data.errorMessage : meta.detail}
            </p>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => loadStatus()}
            disabled={loading || busy}
            aria-label="Refresh connection status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            Refresh
          </Button>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {state !== 'connected' && (
            <>
              <Button
                size="md"
                onClick={() => handleAddToKiro('https')}
                loading={busy}
                disabled={loading || !data?.install}
              >
                <Plug className="w-4 h-4" aria-hidden />
                {primaryLabel}
                <ExternalLink className="w-3.5 h-3.5 opacity-80" aria-hidden />
              </Button>

              {data?.install && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleAddToKiro('kiro')}
                  disabled={busy}
                >
                  Open Desktop App (`kiro://`)
                </Button>
              )}
            </>
          )}

          {(state === 'connected' || state === 'expired') && (
            <Button
              size="sm"
              variant="danger"
              onClick={handleDisconnect}
              loading={busy}
            >
              <Unplug className="w-4 h-4" aria-hidden />
              Disconnect &amp; Revoke Access
            </Button>
          )}

          {state === 'error' && (
            <Button size="sm" variant="secondary" onClick={handleResetError} disabled={busy}>
              Reset Error &amp; Try Again
            </Button>
          )}
        </div>

        {/* Troubleshooting tip for error state */}
        {state === 'error' && (
          <div className="rounded-lg border border-border bg-elevated/70 p-3.5 text-xs text-text-secondary space-y-1.5">
            <div className="font-semibold text-text-primary">Troubleshooting</div>
            <ul className="list-disc pl-4 space-y-1">
              <li>Ensure Kiro IDE v1.0+ is installed and running on your machine.</li>
              <li>
                Verify the remote MCP health endpoint is reachable at{' '}
                <code className="font-mono text-text-primary">/api/mcp/health</code>.
              </li>
              <li>
                If your browser blocked the `kiro://` launch prompt, use the manual{' '}
                <code className="font-mono text-text-primary">mcp.json</code> snippet below.
              </li>
            </ul>
          </div>
        )}

        {/* Security guarantee */}
        {data?.install && (
          <div className="rounded-lg border border-border/70 bg-background/60 p-3.5 text-xs flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                <ShieldCheck className="w-4 h-4 text-success" aria-hidden />
                Credential-free install link (OAuth 2.1 + PKCE)
              </span>
              <span className="font-mono text-[11px] text-text-muted">
                Endpoint: {data.install.mcpServerUrl}
              </span>
            </div>
            <p className="text-text-muted leading-relaxed">
              The install URL contains only the public MCP endpoint URL (`disabled: false`, `autoApprove: []`). No tokens or secrets are ever placed in the link.
            </p>
          </div>
        )}
      </section>

      {/* Connected details: Granted Scopes + Available Tools */}
      {data?.connection && (state === 'connected' || state === 'expired') && (
        <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg text-text-primary">
                Authorized Session &amp; Permissions
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">
                Client: <span className="font-mono text-text-primary">{data.connection.clientName ?? data.connection.clientId}</span>
                {' · '}
                Authorized: {formatTime(data.connection.authorizedAt)}
              </p>
            </div>
            <span className="font-mono text-[11px] text-text-muted">
              Grant ID: {data.connection.id.slice(0, 8)}…
            </span>
          </div>

          <div>
            <div className="text-xs uppercase tracking-wider text-text-muted mb-2">
              Granted OAuth Scopes
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {data.connection.grantedScopes.map((s) => (
                <div
                  key={s.scope}
                  className="rounded-lg border border-border bg-elevated/60 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-text-primary">{s.label}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border text-primary">
                      {s.scope}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-muted leading-relaxed">{s.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Available Tools Matrix */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-primary" aria-hidden />
            <h2 className="font-display text-lg text-text-primary">
              Remote MCP Tools ({data?.tools.length ?? 15})
            </h2>
          </div>
          <span className="text-xs text-text-muted">
            {state === 'connected' ? 'Ready in Kiro' : 'Available after OAuth'}
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {(data?.tools ?? []).map((tool) => (
            <div
              key={tool.name}
              className="rounded-lg border border-border/80 bg-background/50 p-3 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-text-primary truncate">
                    {tool.name}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-elevated text-text-muted">
                    {tool.category}
                  </span>
                </div>
                <p className="text-[11px] text-text-secondary mt-1 leading-relaxed">
                  {tool.description}
                </p>
              </div>
              <div className="shrink-0 flex flex-col items-end gap-1">
                {state === 'connected' ? (
                  tool.granted ? (
                    <CheckCircle2 className="w-4 h-4 text-success" aria-label="Scope granted" />
                  ) : (
                    <XCircle className="w-4 h-4 text-text-muted" aria-label="Scope not granted" />
                  )
                ) : null}
                <span className="font-mono text-[10px] text-text-muted">{tool.requiredScope}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Kiro Activity */}
      <section className="bg-surface border border-border rounded-xl p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg text-text-primary">Recent Kiro Activity</h2>
          <Link href="/settings/security" className="text-xs text-primary hover:underline">
            View Full Audit Log →
          </Link>
        </div>
        {recentLogs.length === 0 ? (
          <p className="text-xs text-text-muted py-3">
            No remote tool calls recorded yet. Once Kiro calls a tool, activity appears here.
          </p>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border bg-background/40">
            {recentLogs.map((log) => (
              <div key={log.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="font-mono font-semibold text-text-primary">{log.tool_name}</span>
                  <span className="text-text-secondary truncate">{log.result_summary ?? '—'}</span>
                </div>
                <span className="font-mono text-[11px] text-text-muted shrink-0">
                  {log.duration_ms !== null ? `${log.duration_ms}ms · ` : ''}
                  {formatTime(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Manual mcp.json fallback (collapsible, zero credentials) */}
      {data?.install && (
        <section className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className="flex items-center justify-between text-left text-xs font-medium text-text-secondary hover:text-text-primary"
            aria-expanded={showManual}
          >
            <span>Manual `.kiro/settings/mcp.json` fallback (no credentials needed)</span>
            <span className="text-primary">{showManual ? 'Hide' : 'Show'}</span>
          </button>

          {showManual && (
            <div className="space-y-2 pt-1">
              <div className="flex justify-end">
                <Button size="sm" variant="secondary" onClick={copyManualConfig}>
                  {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedJson ? 'Copied' : 'Copy JSON'}
                </Button>
              </div>
              <pre className="rounded-lg border border-border bg-background p-3 text-xs font-mono text-text-primary overflow-x-auto">
                {JSON.stringify(
                  {
                    mcpServers: {
                      [data.install.serverName.toLowerCase()]: data.install.config,
                    },
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          )}
        </section>
      )}
    </PageEnter>
  );
}

