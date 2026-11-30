'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Hammer,
  FlaskConical,
  Sparkles,
  GitBranch,
  ShieldCheck,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { formatScore } from '@/lib/format';
import { triggerHaptic } from '@/lib/haptics';

interface ValidationCheck {
  id: string;
  name: string;
  category: string;
  pass: boolean;
  severity: 'high' | 'medium' | 'low';
  detail: string;
  durationMs?: number;
}

interface ValidationResult {
  workspaceId: string;
  repository: string;
  projectType: string;
  score: number;
  passed: number;
  failed: number;
  checks: ValidationCheck[];
  warnings: string[];
  ranAt: string;
  durationMs: number;
}

function severityBadge(s: string) {
  if (s === 'high')   return 'bg-error/15 text-error border-error/30';
  if (s === 'medium') return 'bg-warning/15 text-warning border-warning/30';
  return 'bg-surface text-text-muted border-border';
}

function CategoryIcon({ cat }: { cat: string }) {
  switch (cat) {
    case 'build':    return <Hammer className="w-3.5 h-3.5 text-primary" aria-hidden />;
    case 'test':     return <FlaskConical className="w-3.5 h-3.5 text-primary" aria-hidden />;
    case 'lint':     return <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden />;
    case 'git':      return <GitBranch className="w-3.5 h-3.5 text-primary" aria-hidden />;
    case 'security': return <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden />;
    default:         return <ClipboardCheck className="w-3.5 h-3.5 text-primary" aria-hidden />;
  }
}

export default function ValidatePage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();

  const [result, setResult]         = useState<ValidationResult | null>(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [repository, setRepository] = useState('');

  useEffect(() => {
    if (!id) return;
    fetch(`/api/workspaces/${id}`, { headers: { 'x-github-token': token } })
      .then(r => r.json())
      .then(d => setRepository(d.workspace?.repository ?? ''))
      .catch(() => {});
  }, [id, token]);

  async function runStructural() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/workspaces/${id}/validate`, {
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Validation failed');
      setResult(data);
      triggerHaptic(data.failed === 0 ? 'success' : 'warning');
    } catch (e: any) {
      triggerHaptic('error');
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function runFull() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/workspaces/${id}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-github-token': token },
        body: JSON.stringify({ requireApproval: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Validation failed');
      setResult(data);
      triggerHaptic(data.failed === 0 ? 'success' : 'warning');
    } catch (e: any) {
      triggerHaptic('error');
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const mascotState = error
    ? 'broken'
    : loading
      ? 'guardian'
      : result
        ? result.failed === 0
          ? 'victory'
          : 'broken'
        : 'guardian';

  return (
    <PageEnter className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-xs text-text-muted flex items-center gap-2">
        <Link href="/workspaces" className="hover:text-primary transition-colors">Workspaces</Link>
        <span>/</span>
        <Link href={`/workspaces/${id}`} className="hover:text-primary transition-colors font-mono">{repository || id}</Link>
        <span>/</span>
        <span className="text-text-primary">Validation</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SoulMascot state={mascotState} size="md" priority />
          <div>
            <p className="section-label">Trial by Fire</p>
            <h1 className="page-title text-3xl sm:text-4xl mt-1">Validation Center</h1>
            <p className="text-xs text-text-secondary mt-1">
              Verify build, tests, lint, git cleanliness, and security before opening a PR.
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="secondary" size="sm" onClick={runStructural} disabled={loading}>
            Structural only
          </Button>
          <Button size="sm" onClick={runFull} loading={loading}>
            Run Full Validation
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Validation execution failed"
          error={error}
          onRetry={runFull}
        />
      )}

      {loading && (
        <div className="bg-surface border border-border rounded-lg py-16 px-6 flex flex-col items-center gap-4 text-center">
          <SoulMascot
            state="guardian"
            size="lg"
            priority
            label="Running Trial by Fire"
            message="Executing real build, test, lint, and security checks against your local workspace…"
          />
        </div>
      )}

      {result?.warnings && result.warnings.length > 0 && (
        <div className="flex flex-col gap-2">
          {result.warnings.map((w, i) => (
            <div key={i} className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-xs text-warning">
              {w}
            </div>
          ))}
        </div>
      )}

      {result && !loading && (
        <div className="flex flex-col gap-5">
          {/* Score card */}
          <div className="bg-surface border border-border rounded-lg p-5 flex flex-wrap items-center gap-6">
            <div
              className={`text-4xl sm:text-5xl font-bold font-mono tabular-nums ${
                result.score >= 80 ? 'text-success' : result.score >= 50 ? 'text-warning' : 'text-error'
              }`}
            >
              {formatScore(result.score)}
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-text-primary">
                {result.passed}/{result.checks.length} checks passed
              </p>
              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-text-secondary">{result.repository}</span>
                <span className="bg-elevated border border-border rounded px-1.5 py-0.5">{result.projectType}</span>
                <span className="text-text-muted">{(result.durationMs / 1000).toFixed(1)}s</span>
              </div>
            </div>
            {result.failed === 0 ? (
              <div className="ml-auto inline-flex items-center gap-1.5 text-success font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4" aria-hidden />
                <span>All checks passed</span>
              </div>
            ) : (
              <div className="ml-auto inline-flex items-center gap-1.5 text-error font-semibold text-sm">
                <XCircle className="w-4 h-4" aria-hidden />
                <span>{result.failed} failed</span>
              </div>
            )}
          </div>

          {/* Check groups by category */}
          {['structure', 'git', 'build', 'test', 'lint', 'security'].map(cat => {
            const catChecks = result.checks.filter(c => c.category === cat);
            if (catChecks.length === 0) return null;
            return (
              <section key={cat}>
                <h2 className="section-label mb-2 flex items-center gap-2">
                  <CategoryIcon cat={cat} />
                  <span>{cat}</span>
                </h2>
                <div className="bg-surface border border-border rounded-lg divide-y divide-border">
                  {catChecks.map(check => (
                    <div key={check.id} className="flex items-start gap-3 px-4 py-3">
                      {check.pass ? (
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-label="Passed" />
                      ) : (
                        <XCircle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            check.severity === 'high' ? 'text-error' : check.severity === 'medium' ? 'text-warning' : 'text-text-muted'
                          }`}
                          aria-label="Failed"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-text-primary font-medium">{check.name}</p>
                        <p className="text-xs text-text-secondary mt-0.5 leading-relaxed font-mono">{check.detail}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        {!check.pass && (
                          <span className={`text-[11px] px-2 py-0.5 rounded border ${severityBadge(check.severity)}`}>
                            {check.severity}
                          </span>
                        )}
                        {check.durationMs !== undefined && (
                          <span className="text-xs font-mono text-text-muted">{(check.durationMs / 1000).toFixed(1)}s</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          {result.failed === 0 && (
            <div className="bg-success/10 border border-success/30 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <SoulMascot state="victory" size="sm" />
                <div>
                  <p className="text-success font-semibold text-sm">Ready to contribute</p>
                  <p className="text-xs text-text-secondary mt-0.5">
                    All validation gates cleared. Proceed to The Grave Opens to generate your PR draft.
                  </p>
                </div>
              </div>
              <Link href={`/workspaces/${id}/release`}>
                <Button size="sm">
                  <span>Generate PR Draft</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {!result && !loading && !error && (
        <div className="bg-surface border border-dashed border-border rounded-lg py-14 px-6 flex flex-col items-center text-center gap-3">
          <SoulMascot state="guardian" size="lg" />
          <p className="font-display text-xl text-text-primary">No validation run yet</p>
          <p className="text-xs text-text-secondary max-w-md leading-relaxed">
            <strong className="text-text-primary">Structural only</strong> inspects filesystem structure quickly.{' '}
            <strong className="text-text-primary">Run Full Validation</strong> executes real build, test, and lint commands.
          </p>
        </div>
      )}
    </PageEnter>
  );
}
