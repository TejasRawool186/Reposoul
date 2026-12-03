'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Clock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageEnter } from '@/components/MotionPrimitives';
import { SoulMascot } from '@/components/SoulMascot';
import { triggerHaptic } from '@/lib/haptics';

interface ConnectionItem {
  id:             string;
  client_id:      string;
  client_name:    string | null;
  granted_scopes: string[];
  authorized_at:  string;
  last_used_at:   string | null;
  revoked_at:     string | null;
  status:         'active' | 'expired' | 'revoked';
}

interface AuditLogItem {
  id:             string;
  tool_name:      string;
  arguments_hash: string | null;
  result_summary: string | null;
  duration_ms:    number | null;
  created_at:     string;
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

export default function SecuritySettingsPage() {
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [logs, setLogs]               = useState<AuditLogItem[]>([]);
  const [loading, setLoading]         = useState(true);
  const [revokingId, setRevokingId]   = useState<string | null>(null);
  const [error, setError]             = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, lRes] = await Promise.all([
        fetch('/api/mcp-connections', { cache: 'no-store' }),
        fetch('/api/mcp-audit-logs?limit=50', { cache: 'no-store' }),
      ]);
      if (cRes.ok) {
        const cData = await cRes.json();
        setConnections(cData.connections ?? []);
      }
      if (lRes.ok) {
        const lData = await lRes.json();
        setLogs(lData.logs ?? []);
      }
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load security data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleRevoke(id: string) {
    setRevokingId(id);
    triggerHaptic('tap');
    try {
      const res = await fetch(`/api/mcp-connections/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? 'Failed to revoke session');
      }
      triggerHaptic('success');
      await loadAll();
    } catch (err: any) {
      triggerHaptic('error');
      setError(err?.message ?? 'Revocation failed');
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <PageEnter className="flex flex-col gap-6 max-w-4xl">
      <div className="flex flex-col gap-3">
        <Link
          href="/settings/integrations"
          className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
          <span>Back to Integrations</span>
        </Link>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <SoulMascot state="technician" size="md" priority />
            <div>
              <p className="section-label">Access Control</p>
              <h1 className="page-title text-3xl sm:text-4xl mt-1">Security &amp; Audit Log</h1>
              <p className="text-xs sm:text-sm text-text-secondary mt-1">
                Review active OAuth grants, revoke compromised tokens immediately, and inspect MCP tool activity.
              </p>
            </div>
          </div>

          <Button size="sm" variant="secondary" onClick={loadAll} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-2.5 text-xs text-red-200 flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {/* OAuth Sessions */}
      <section className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" aria-hidden />
            <h2 className="font-display text-lg text-text-primary">
              OAuth MCP Connections ({connections.length})
            </h2>
          </div>
          <Link href="/settings/integrations/kiro" className="text-xs text-primary hover:underline">
            Add Kiro Connection →
          </Link>
        </div>

        {connections.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-text-muted">
            {loading ? 'Loading sessions…' : 'No OAuth MCP connections recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className="p-3.5 bg-background/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-text-primary">
                      {conn.client_name ?? conn.client_id}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${
                        conn.status === 'active'
                          ? 'bg-success/10 border-success/35 text-success'
                          : conn.status === 'expired'
                            ? 'bg-warning/10 border-warning/35 text-warning'
                            : 'bg-elevated border-border text-text-muted'
                      }`}
                    >
                      {conn.status}
                    </span>
                    <span className="font-mono text-[11px] text-text-muted">
                      {conn.id.slice(0, 8)}…
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {conn.granted_scopes.map((s) => (
                      <span
                        key={s}
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border text-text-secondary"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-text-muted flex items-center gap-2 flex-wrap pt-0.5">
                    <Clock className="w-3 h-3" aria-hidden />
                    <span>Authorized: {fmtDate(conn.authorized_at)}</span>
                    <span>· Last used: {fmtDate(conn.last_used_at)}</span>
                    {conn.revoked_at && <span>· Revoked: {fmtDate(conn.revoked_at)}</span>}
                  </p>
                </div>

                {conn.status !== 'revoked' && (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={revokingId === conn.id}
                    onClick={() => handleRevoke(conn.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden />
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Audit Log */}
      <section className="bg-surface border border-border rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" aria-hidden />
            <h2 className="font-display text-lg text-text-primary">
              MCP Tool Activity History ({logs.length})
            </h2>
          </div>
          <span className="text-[11px] text-text-muted">Append-only · Args hashed (SHA-256)</span>
        </div>

        {logs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-text-muted">
            {loading ? 'Loading audit log…' : 'No remote MCP tool invocations recorded yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-elevated text-text-muted uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-3 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Tool</th>
                  <th className="px-3 py-2.5">Summary</th>
                  <th className="px-3 py-2.5">Args Hash</th>
                  <th className="px-3 py-2.5 text-right">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-background/40">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-elevated/40">
                    <td className="px-3 py-2.5 text-text-muted whitespace-nowrap">
                      {fmtDate(entry.created_at)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-text-primary font-medium">
                      {entry.tool_name}
                    </td>
                    <td className="px-3 py-2.5 text-text-secondary max-w-[260px] truncate">
                      {entry.result_summary ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-text-muted">
                      {entry.arguments_hash ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-text-muted text-right whitespace-nowrap">
                      {entry.duration_ms !== null ? `${entry.duration_ms} ms` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PageEnter>
  );
}

