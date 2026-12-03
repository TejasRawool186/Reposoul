'use client';

import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { RepoSoulLogo } from '@/components/branding/RepoSoulLogo';

export interface ConsentScopeItem {
  scope:       string;
  label:       string;
  description: string;
}

interface OAuthConsentClientProps {
  clientId:            string;
  clientName:          string;
  redirectUri:         string;
  responseType:        string;
  codeChallenge:       string;
  codeChallengeMethod: string;
  state:               string;
  resource:            string;
  userDisplay:         string;
  userEmail:           string | null;
  requestedScopes:     ConsentScopeItem[];
}

export function OAuthConsentClient(props: OAuthConsentClientProps) {
  const [selected, setSelected] = useState<string[]>(
    props.requestedScopes.map((s) => s.scope),
  );
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null);
  const [error, setError]           = useState<string | null>(null);

  function toggleScope(scope: string) {
    setSelected((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope],
    );
  }

  async function handleDecision(decision: 'approve' | 'deny') {
    if (decision === 'approve' && selected.length === 0) {
      setError('Select at least one permission scope to authorize.');
      return;
    }

    setSubmitting(decision);
    setError(null);

    try {
      const res = await fetch('/api/oauth/authorize', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id:             props.clientId,
          redirect_uri:          props.redirectUri,
          response_type:         props.responseType,
          code_challenge:        props.codeChallenge,
          code_challenge_method: props.codeChallengeMethod,
          state:                 props.state,
          resource:              props.resource,
          scopes:                selected,
          decision,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.redirectUrl) {
        setError(data.error ?? 'Failed to complete authorization');
        setSubmitting(null);
        return;
      }

      window.location.href = data.redirectUrl;
    } catch (err: any) {
      setError(err?.message ?? 'Network error during authorization');
      setSubmitting(null);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-background px-4 py-10">
      {/* Atmospheric glow matching sign-in */}
      <div aria-hidden className="fixed inset-0 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 50% -10%, rgba(153,27,27,0.16) 0%, transparent 60%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 60% 40% at 50% 110%, rgba(249,115,22,0.08) 0%, transparent 65%)',
          }}
        />
      </div>

      <div className="relative w-full max-w-lg rounded-xl border border-border bg-surface/95 p-6 sm:p-8 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <RepoSoulLogo size={36} priority />
            <div>
              <div className="font-display text-lg tracking-wide text-text-primary">
                Authorize MCP Access
              </div>
              <div className="text-xs text-text-muted">
                REPOSOUL OAuth 2.1 Authorization
              </div>
            </div>
          </div>
          <ShieldCheck className="w-5 h-5 text-primary shrink-0" aria-hidden />
        </div>

        {/* Client + Signed-in user summary */}
        <div className="rounded-lg border border-border/80 bg-background/60 p-4 mb-5 space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">Application</span>
            <span className="font-semibold text-text-primary">{props.clientName}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">Signed in as</span>
            <span className="text-text-primary font-medium truncate">
              {props.userDisplay}
              {props.userEmail ? ` (${props.userEmail})` : ''}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">Callback URI</span>
            <span className="font-mono text-xs text-text-secondary truncate max-w-[260px]">
              {props.redirectUri}
            </span>
          </div>
        </div>

        {/* Scopes */}
        <div className="mb-6">
          <div className="text-xs uppercase tracking-wider text-text-muted mb-2.5">
            Requested Permissions
          </div>
          <div className="space-y-2">
            {props.requestedScopes.map((item) => {
              const checked = selected.includes(item.scope);
              return (
                <label
                  key={item.scope}
                  className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                    checked
                      ? 'border-primary/60 bg-primary/5'
                      : 'border-border/60 bg-background/40 opacity-70'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleScope(item.scope)}
                    disabled={submitting !== null}
                    className="mt-0.5 accent-primary"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-text-primary">
                        {item.label}
                      </span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-surface border border-border text-text-muted">
                        {item.scope}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleDecision('deny')}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-text-secondary hover:text-text-primary hover:border-border/80 disabled:opacity-50"
          >
            {submitting === 'deny' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <XCircle className="w-4 h-4" />
            )}
            Deny
          </button>

          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleDecision('approve')}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {submitting === 'approve' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Authorize {props.clientName}
          </button>
        </div>

        <p className="mt-4 text-[11px] text-text-muted text-center">
          You can revoke this connection at any time via REPOSOUL settings or token revocation.
        </p>
      </div>
    </div>
  );
}

