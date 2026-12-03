'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  FolderGit2,
  KeyRound,
  RefreshCw,
  Shield,
  ShieldAlert,
  Terminal,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageEnter } from '@/components/MotionPrimitives';
import { SoulMascot } from '@/components/SoulMascot';
import { triggerHaptic } from '@/lib/haptics';

interface LocalAgentDevice {
  id: string;
  user_id: string;
  device_name: string;
  platform: string;
  hostname: string | null;
  allowed_roots: string[];
  capabilities: {
    gitAvailable?: boolean;
    gitVersion?: string | null;
    kiroAvailable?: boolean;
  };
  paired_at: string;
  last_seen_at: string | null;
  revoked_at: string | null;
}

function fmtDate(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'Never' : d.toLocaleString();
}

export default function DevicesSettingsPage() {
  const [devices, setDevices] = useState<LocalAgentDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [pairingCode, setPairingCode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [origin, setOrigin] = useState('https://reposoul.dev');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/agent/devices', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? `HTTP ${res.status}`);
      }
      setDevices(data.devices ?? []);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load local agents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  async function handleClaimPairing(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = pairingCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setError('Enter the 6-character pairing code shown in your terminal.');
      return;
    }

    setClaiming(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/agent/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'claim', code: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? 'Failed to claim pairing code');
      }
      triggerHaptic('success');
      setPairingCode('');
      setNotice(`Paired "${data.agent?.device_name ?? 'Local Agent'}".`);
      await loadDevices();
    } catch (err: any) {
      triggerHaptic('warning');
      setError(err?.message ?? 'Failed to pair device');
    } finally {
      setClaiming(false);
    }
  }

  async function handleRevoke(id: string, name: string) {
    setRevokingId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/agent/devices/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? 'Failed to revoke device');
      }
      triggerHaptic('warning');
      setNotice(`Revoked "${name}". Subsequent requests from that agent will return 401.`);
      await loadDevices();
    } catch (err: any) {
      setError(err?.message ?? 'Failed to revoke device');
    } finally {
      setRevokingId(null);
    }
  }

  const activeDevices = devices.filter((d) => !d.revoked_at);
  const revokedDevices = devices.filter((d) => Boolean(d.revoked_at));

  return (
    <PageEnter className="flex flex-col gap-6 max-w-4xl">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary transition-colors w-fit"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
            Back to Settings
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadDevices}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            Refresh
          </Button>
        </div>

        <div className="flex items-center gap-4">
          <SoulMascot size="sm" state="technician" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl text-text-primary tracking-tight">
              Connected Devices
            </h1>
            <p className="text-sm text-text-secondary">
              Optional Local Agent pairing for local git clones, Kiro IDE launching, and sandboxed validation.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-200 text-xs"
        >
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2.5 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-200 text-xs"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden />
          <span>{notice}</span>
        </div>
      )}

      {/* Pair a New Local Agent */}
      <section className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-elevated border border-border flex items-center justify-center text-primary">
              <KeyRound className="w-5 h-5" aria-hidden />
            </div>
            <div>
              <h2 className="font-display text-lg text-text-primary">Enable Local Development</h2>
              <p className="text-xs text-text-secondary">
                Cloud discovery, blueprints, and remote Kiro MCP work without an agent. Pair a local machine only when you need disk clones or IDE launching.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-elevated p-3 flex flex-col gap-2">
          <div className="text-[11px] font-medium uppercase tracking-wider text-text-muted flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-primary" aria-hidden />
            Step 1 — Start the agent in your terminal
          </div>
          <pre className="text-xs font-mono text-text-primary bg-surface border border-border rounded px-3 py-2 overflow-x-auto">
            {`npx reposoul agent start --server ${origin}`}
          </pre>
        </div>

        <form onSubmit={handleClaimPairing} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          <div className="flex-1 flex flex-col gap-1.5">
            <label htmlFor="pairing-code" className="text-xs font-medium text-text-secondary">
              Step 2 — Enter 6-character pairing code (valid 60 seconds)
            </label>
            <input
              id="pairing-code"
              type="text"
              maxLength={6}
              value={pairingCode}
              onChange={(e) => setPairingCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="A7K9M2"
              autoComplete="off"
              className="h-10 px-3 rounded-lg border border-border bg-elevated text-text-primary font-mono text-sm tracking-[0.25em] uppercase focus:outline-none focus:border-primary"
            />
          </div>
          <Button
            type="submit"
            disabled={claiming || pairingCode.trim().length !== 6}
            className="h-10 px-5 shrink-0"
          >
            {claiming ? 'Pairing…' : 'Pair Device'}
          </Button>
        </form>
      </section>

      {/* Active Paired Devices */}
      <section className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-primary" aria-hidden />
            <h2 className="font-display text-lg text-text-primary">
              Paired Devices ({activeDevices.length})
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="text-xs text-text-muted py-4">Loading devices…</div>
        ) : activeDevices.length === 0 ? (
          <div className="rounded-lg border border-border bg-elevated p-4 text-xs text-text-secondary">
            No active Local Agents paired. Cloud discovery, blueprints, and remote Kiro MCP continue working normally.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {activeDevices.map((device) => (
              <div
                key={device.id}
                className="rounded-lg border border-border bg-elevated p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-text-primary">{device.device_name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                        Active
                      </span>
                      <span className="text-[11px] font-mono text-text-muted">{device.platform}</span>
                    </div>
                    <div className="text-[11px] text-text-muted mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden />
                        Paired: {fmtDate(device.paired_at)}
                      </span>
                      <span>Last seen: {fmtDate(device.last_seen_at)}</span>
                      {device.capabilities?.gitAvailable && (
                        <span>Git: {device.capabilities.gitVersion ?? 'available'}</span>
                      )}
                      {device.capabilities?.kiroAvailable && <span>Kiro IDE: detected</span>}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRevoke(device.id, device.device_name)}
                    disabled={revokingId === device.id}
                    className="text-red-300 hover:text-red-200 hover:bg-red-500/10 gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden />
                    {revokingId === device.id ? 'Revoking…' : 'Revoke'}
                  </Button>
                </div>

                {device.allowed_roots?.length > 0 && (
                  <div className="text-[11px] text-text-secondary flex flex-wrap items-center gap-1.5">
                    <span className="text-text-muted">Allowlist:</span>
                    {device.allowed_roots.map((root) => (
                      <code
                        key={root}
                        className="px-1.5 py-0.5 rounded bg-surface border border-border font-mono text-[10px]"
                      >
                        {root}
                      </code>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {revokedDevices.length > 0 && (
          <div className="pt-2 border-t border-border flex flex-col gap-2">
            <h3 className="text-xs font-medium text-text-muted">
              Revoked Devices ({revokedDevices.length})
            </h3>
            {revokedDevices.map((device) => (
              <div
                key={device.id}
                className="rounded-lg border border-border/60 bg-surface p-3 flex items-center justify-between gap-3 text-xs text-text-muted"
              >
                <div>
                  <span className="font-medium text-text-secondary">{device.device_name}</span>{' '}
                  <span className="font-mono">({device.platform})</span>
                </div>
                <span>Revoked {fmtDate(device.revoked_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Security Guarantees */}
      <section className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
          <Shield className="w-3.5 h-3.5 text-primary" aria-hidden />
          Local Agent Security Model
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-border bg-elevated p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 font-medium text-text-primary">
              <FolderGit2 className="w-3.5 h-3.5 text-primary" aria-hidden />
              Path Allowlist & Symlink Guard
            </div>
            <p className="text-text-secondary leading-relaxed">
              Canonical realpath validation confines every clone and edit inside <code className="font-mono">WORKSPACE_DIR_ALLOWLIST</code>.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-elevated p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 font-medium text-text-primary">
              <Terminal className="w-3.5 h-3.5 text-primary" aria-hidden />
              Safe Cloning & Approval Gates
            </div>
            <p className="text-text-secondary leading-relaxed">
              Git clones disable repository hooks (<code className="font-mono">core.hooksPath=/dev/null</code>), and validation scripts always require confirmation.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-elevated p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 font-medium text-text-primary">
              <Shield className="w-3.5 h-3.5 text-primary" aria-hidden />
              OS Keychain & Instant Revoke
            </div>
            <p className="text-text-secondary leading-relaxed">
              Device credentials are encrypted in the OS keychain and invalidated immediately on revoke.
            </p>
          </div>
        </div>
      </section>
    </PageEnter>
  );
}
