'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Badge } from '@/components/ui/Badge';
import { useToken } from '@/lib/token-context';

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
  return 'bg-text-muted/15 text-text-muted border-border';
}

function categoryIcon(cat: string) {
  switch (cat) {
    case 'build':     return '🔨';
    case 'test':      return '🧪';
    case 'lint':      return '✏️';
    case 'git':       return '⌥';
    case 'security':  return '🔒';
    default:          return '📋';
  }
}

export default function ValidatePage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();

  const [result, setResult]   = useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [repository, setRepository] = useState('');

  // Load workspace name
  useEffect(() => {
    if (!id) return;
    fetch(`/api/workspaces/${id}`, { headers: { 'x-github-token': token } })
      .then(r => r.json())
      .then(d => setRepository(d.workspace?.repository ?? ''))
      .catch(() => {});
  }, [id, token]);

  async function runStructural() {
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/workspaces/${id}/validate`, {
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Validation failed');
      setResult(data);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function runFull() {
    setLoading(true); setError('');
    try {
      const res = await fetch(`/api/workspaces/${id}/validate`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'x-github-token': token },
        body:    JSON.stringify({ requireApproval: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Validation failed');
      setResult(data);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Breadcrumb */}
      <div className="text-sm text-text-muted flex items-center gap-2">
        <Link href="/workspaces" className="hover:text-primary transition-colors">Workspaces</Link>
        <span>/</span>
        <Link href={`/workspaces/${id}`} className="hover:text-primary transition-colors">{repository || id}</Link>
        <span>/</span>
        <span className="text-text-primary">Validate</span>
      </div>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-text-primary">Validation Center</h1>
          <p className="text-xs text-text-muted mt-0.5">Check revival readiness before contributing</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={runStructural} disabled={loading}>
            Structural only
          </Button>
          <Button size="sm" onClick={runFull} loading={loading}>
            Full validation
          </Button>
        </div>
      </div>

      {error && <div className="bg-error/10 border border-error/30 rounded-lg p-3 text-sm text-error">{error}</div>}
      {loading && <div className="flex justify-center py-16"><Spinner size="lg" /></div>}

      {/* Warnings */}
      {result?.warnings && result.warnings.length > 0 && (
        <div className="flex flex-col gap-2">
          {result.warnings.map((w, i) => (
            <div key={i} className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-xs text-warning">{w}</div>
          ))}
        </div>
      )}

      {result && !loading && (
        <div className="flex flex-col gap-5">
          {/* Score card */}
          <div className="bg-surface border border-border rounded-lg p-5 flex items-center gap-6">
            <div className={`text-5xl font-bold ${result.score >= 80 ? 'text-success' : result.score >= 50 ? 'text-warning' : 'text-error'}`}>
              {result.score}
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-text-primary">
                {result.passed}/{result.checks.length} checks passed
              </p>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-text-muted">{result.repository}</span>
                <span className="bg-elevated border border-border rounded px-1.5 py-0.5 font-mono">{result.projectType}</span>
                <span className="text-text-muted">{(result.durationMs / 1000).toFixed(1)}s</span>
              </div>
            </div>
            {result.failed === 0 && (
              <div className="ml-auto text-success font-semibold text-sm">All checks passed ✓</div>
            )}
          </div>

          {/* Check groups by category */}
          {['structure', 'git', 'build', 'test', 'lint', 'security'].map(cat => {
            const catChecks = result.checks.filter(c => c.category === cat);
            if (catChecks.length === 0) return null;
            return (
              <section key={cat}>
                <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span>{categoryIcon(cat)}</span> {cat}
                </h2>
                <div className="bg-surface border border-border rounded-lg divide-y divide-border">
                  {catChecks.map(check => (
                    <div key={check.id} className="flex items-start gap-3 px-4 py-3">
                      <span className={`flex-shrink-0 font-bold text-sm mt-0.5 ${check.pass ? 'text-success' : check.severity === 'high' ? 'text-error' : check.severity === 'medium' ? 'text-warning' : 'text-text-muted'}`}>
                        {check.pass ? '✓' : '✗'}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-text-primary">{check.name}</p>
                        <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{check.detail}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        {!check.pass && (
                          <span className={`text-xs px-2 py-0.5 rounded border ${severityBadge(check.severity)}`}>
                            {check.severity}
                          </span>
                        )}
                        {check.durationMs !== undefined && (
                          <span className="text-xs text-text-muted">{(check.durationMs / 1000).toFixed(1)}s</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          {/* Next step */}
          {result.failed === 0 && (
            <div className="bg-success/10 border border-success/30 rounded-lg p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-success font-semibold text-sm">Ready to contribute</p>
                <p className="text-xs text-text-muted mt-0.5">All validation checks passed. Generate your contribution report.</p>
              </div>
              <Link href={`/workspaces/${id}/release`}>
                <Button size="sm">Generate PR draft</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {!result && !loading && !error && (
        <div className="text-center py-16 border border-dashed border-border rounded-lg">
          <p className="text-text-muted text-sm mb-1">No validation run yet</p>
          <p className="text-xs text-text-muted">
            <span className="font-medium">Structural only</span> checks the filesystem (fast, no subprocesses).{' '}
            <span className="font-medium">Full validation</span> also runs build, test, and lint.
          </p>
        </div>
      )}
    </div>
  );
}
