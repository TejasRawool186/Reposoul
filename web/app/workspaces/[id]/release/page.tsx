'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { RefreshCw, Copy, Check, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { triggerHaptic } from '@/lib/haptics';

interface ContributionFile {
  path: string;
  status: string;
  linesAdded: number;
  linesRemoved: number;
}

interface PrSection {
  title: string;
  content: string;
}

interface ContributionReport {
  workspaceId: string;
  repository: string;
  generatedAt: string;
  headCommit: string | null;
  currentBranch: string | null;
  changedFiles: ContributionFile[];
  totalFilesChanged: number;
  totalLinesAdded: number;
  totalLinesRemoved: number;
  prTitle: string;
  prBody: string;
  prSections: PrSection[];
  warnings: string[];
}

function statusColor(s: string): string {
  switch (s) {
    case 'modified': return 'text-warning';
    case 'added':    return 'text-success';
    case 'deleted':  return 'text-error';
    case 'renamed':  return 'text-primary';
    default:         return 'text-text-muted';
  }
}

function statusIcon(s: string): string {
  switch (s) {
    case 'modified': return '~';
    case 'added':    return '+';
    case 'deleted':  return '−';
    case 'renamed':  return '→';
    default:         return '?';
  }
}

export default function ReleasePage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();

  const [report, setReport]   = useState<ContributionReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [copied, setCopied]   = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/workspaces/${id}/release`, {
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Report failed');
      setReport(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    if (id) fetchReport();
  }, [id, fetchReport]);

  async function copyPrBody() {
    if (!report?.prBody) return;
    await navigator.clipboard.writeText(report.prBody);
    triggerHaptic('success');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <PageEnter className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-xs text-text-muted flex items-center gap-2">
        <Link href="/workspaces" className="hover:text-primary transition-colors">Workspaces</Link>
        <span>/</span>
        <Link href={`/workspaces/${id}`} className="hover:text-primary transition-colors font-mono">{report?.repository || id}</Link>
        <span>/</span>
        <span className="text-text-primary">Release</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SoulMascot
            state={error ? 'broken' : report ? 'victory' : 'guardian'}
            size="md"
            priority
          />
          <div>
            <p className="section-label">The Grave Opens</p>
            <h1 className="page-title text-3xl sm:text-4xl mt-1">Contribution Report</h1>
            <p className="text-xs text-text-secondary mt-1">
              Review diff summary and pull request draft for your upstream contribution.
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={fetchReport} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          <span>Refresh</span>
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Could not generate contribution report"
          error={error}
          onRetry={fetchReport}
        />
      )}

      {loading && !report && (
        <div className="bg-surface border border-border rounded-lg py-16 px-6 flex flex-col items-center gap-4 text-center">
          <SoulMascot
            state="guardian"
            size="lg"
            priority
            label="Preparing Release Gate"
            message="Analyzing workspace git diff and assembling PR sections…"
          />
        </div>
      )}

      {report?.warnings.map((w, i) => (
        <div key={i} className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-xs text-warning">{w}</div>
      ))}

      {report && (
        <div className="flex flex-col gap-6">
          {/* Stats bar */}
          <div className="bg-surface border border-border rounded-lg p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-text-muted text-xs">Branch</span>
              <p className="font-mono font-medium text-text-primary mt-0.5 truncate">{report.currentBranch ?? '—'}</p>
            </div>
            <div>
              <span className="text-text-muted text-xs">HEAD</span>
              <p className="font-mono font-medium text-text-primary mt-0.5">{report.headCommit?.slice(0, 12) ?? '—'}</p>
            </div>
            <div>
              <span className="text-text-muted text-xs">Files changed</span>
              <p className="font-mono font-medium text-text-primary mt-0.5">{report.totalFilesChanged}</p>
            </div>
            <div>
              <span className="text-text-muted text-xs">Diff lines</span>
              <p className="font-mono font-medium mt-0.5">
                <span className="text-success">+{report.totalLinesAdded}</span>{' '}
                <span className="text-error">−{report.totalLinesRemoved}</span>
              </p>
            </div>
          </div>

          {report.changedFiles.length > 0 && (
            <section>
              <h2 className="section-label mb-2">Changed Files</h2>
              <div className="bg-surface border border-border rounded-lg divide-y divide-border max-h-64 overflow-y-auto" data-lenis-prevent>
                {report.changedFiles.map(f => (
                  <div key={f.path} className="flex items-center gap-3 px-3.5 py-2.5 text-xs">
                    <span className={`font-mono font-bold w-4 flex-shrink-0 ${statusColor(f.status)}`}>{statusIcon(f.status)}</span>
                    <span className="font-mono text-text-primary flex-1 truncate">{f.path}</span>
                    <span className="font-mono text-success flex-shrink-0">+{f.linesAdded}</span>
                    <span className="font-mono text-error flex-shrink-0">−{f.linesRemoved}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="section-label mb-2">PR Title</h2>
            <div className="bg-surface border border-border rounded-lg px-4 py-3 font-mono text-sm text-text-primary">
              {report.prTitle}
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-2">
              <h2 className="section-label">PR Body (Markdown)</h2>
              <Button size="sm" variant="secondary" onClick={copyPrBody}>
                {copied ? <Check className="w-3.5 h-3.5 text-success" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
                <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
              </Button>
            </div>
            <div className="bg-surface border border-border rounded-lg p-4 max-h-96 overflow-y-auto space-y-4" data-lenis-prevent>
              {report.prSections.map((section, i) => (
                <div key={i}>
                  <h3 className="text-sm font-semibold text-text-primary mb-1.5">{section.title}</h3>
                  <pre className="text-xs text-text-secondary whitespace-pre-wrap leading-relaxed font-sans">
                    {section.content}
                  </pre>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap gap-2.5">
            <a href={`https://github.com/${report.repository}/fork`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="primary">
                <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                <span>Fork on GitHub</span>
              </Button>
            </a>
            <a href={`https://github.com/${report.repository}/compare`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="secondary">
                <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                <span>Open PR on GitHub</span>
              </Button>
            </a>
            <Link href={`/workspaces/${id}/validate`}>
              <Button size="sm" variant="secondary">Run Validation</Button>
            </Link>
            <Link href={`/workspaces/${id}`}>
              <Button size="sm" variant="ghost">Back to Chamber</Button>
            </Link>
          </div>
        </div>
      )}
    </PageEnter>
  );
}
