'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitBranch,
  Plug,
  ShieldCheck,
} from 'lucide-react';
import { useUser } from '@clerk/nextjs';
import { PageEnter } from '@/components/MotionPrimitives';
import { SoulMascot } from '@/components/SoulMascot';

export default function IntegrationsPage() {
  const { user } = useUser();
  const [kiroState, setKiroState] = useState<string>('loading');
  const [toolCount, setToolCount] = useState<number>(15);

  useEffect(() => {
    fetch('/api/mcp-connection', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.state) setKiroState(data.state);
        if (Array.isArray(data?.tools)) setToolCount(data.tools.length);
      })
      .catch(() => setKiroState('not_connected'));
  }, []);

  const hasGitHub = user?.externalAccounts?.some(
    (a) => a.provider === 'github' || String(a.provider) === 'oauth_github',
  );

  return (
    <PageEnter className="flex flex-col gap-6 max-w-4xl">
      <div className="flex flex-col gap-3">
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
          <span>Back to Control Room</span>
        </Link>

        <div className="flex items-center gap-4">
          <SoulMascot state="technician" size="md" priority />
          <div>
            <p className="section-label">Connected Ecosystem</p>
            <h1 className="page-title text-3xl sm:text-4xl mt-1">Integrations</h1>
            <p className="text-xs sm:text-sm text-text-secondary mt-1">
              Manage external IDEs, OAuth connections, and local development bridges linked to your REPOSOUL account.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4">
        {/* Kiro IDE */}
        <section className="bg-surface border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-lg bg-primary/15 border border-primary/35 flex items-center justify-center text-primary shrink-0">
              <Plug className="w-5 h-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display text-lg text-text-primary">Kiro IDE (Remote MCP)</h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                    kiroState === 'connected'
                      ? 'bg-success/10 border-success/35 text-success'
                      : 'bg-elevated border-border text-text-secondary'
                  }`}
                >
                  {kiroState === 'connected' ? 'Connected' : kiroState === 'loading' ? 'Checking…' : kiroState.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                OAuth 2.1 + PKCE remote MCP server exposing {toolCount} tools across discovery, analysis, blueprints, workspaces, and live task reporting.
              </p>
            </div>
          </div>

          <Link
            href="/settings/integrations/kiro"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 shrink-0"
          >
            <span>Configure Kiro</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </section>

        {/* GitHub OAuth */}
        <section className="bg-surface border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-lg bg-elevated border border-border flex items-center justify-center text-text-primary shrink-0">
              <GitBranch className="w-5 h-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display text-lg text-text-primary">GitHub OAuth (Clerk)</h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                    hasGitHub
                      ? 'bg-success/10 border-success/35 text-success'
                      : 'bg-elevated border-border text-text-muted'
                  }`}
                >
                  {hasGitHub && <CheckCircle2 className="w-3 h-3" aria-hidden />}
                  {hasGitHub ? 'Linked' : 'Not Linked'}
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Supplies your per-user encrypted GitHub API token in Supabase profiles so remote MCP calls use your personal GitHub quota.
              </p>
            </div>
          </div>

          <Link
            href="/settings"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-elevated px-3.5 py-2 text-xs font-medium text-text-primary hover:bg-background shrink-0"
          >
            <span>Token Settings</span>
          </Link>
        </section>

        {/* Local Agent */}
        <section className="bg-surface border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-lg bg-elevated border border-border flex items-center justify-center text-text-secondary shrink-0">
              <Cpu className="w-5 h-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display text-lg text-text-primary">REPOSOUL Local Agent</h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] border border-border bg-elevated text-text-muted">
                  Phase 6 — Optional
                </span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Optional local companion for git cloning, file watching, and approved build/test validation inside local Resurrection Chambers.
              </p>
            </div>
          </div>

          <Link
            href="/settings/devices"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-elevated px-3.5 py-2 text-xs font-medium text-text-primary hover:bg-background shrink-0"
          >
            <span>Devices</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </section>

        {/* Security & Audit */}
        <section className="bg-surface border border-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-lg bg-elevated border border-border flex items-center justify-center text-primary shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg text-text-primary">Security, Sessions &amp; Audit Log</h2>
              <p className="text-xs text-text-secondary leading-relaxed">
                Inspect all active OAuth sessions, revoke individual Kiro grants, and review append-only MCP tool execution logs.
              </p>
            </div>
          </div>

          <Link
            href="/settings/security"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-elevated px-3.5 py-2 text-xs font-medium text-text-primary hover:bg-background shrink-0"
          >
            <span>Open Security</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </section>
      </div>
    </PageEnter>
  );
}

