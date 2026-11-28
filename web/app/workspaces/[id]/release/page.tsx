'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToken } from '@/lib/token-context';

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
    case 'modified':  return 'text-warning';
    case 'added':     return 'text-success';
    case 'deleted':   return 'text-error';
    case 'renamed':   return 'text-primary';
    default:          return 'text-text-muted';
  }
}

function statusIcon(s: string): string {
  switch (s) {
    case 'modified':  return '~';
    case 'added':     return '+';
    case 'deleted':   return '−';
    case 'renamed':   return '→';
    default:          return '?';
  }
}

export default function ReleasePage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useToken();

  const [report, setReport]   = useState<ContributionReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [copied, setCopied]   = useState(false);

  async function fetchReport() {
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/workspaces/${id}/release`, {
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Report failed');
      setReport(data);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (id) fetchReport(); }, [id]);

  async function copyPrBody() {
    if (!report?.prBody) return;
    await navigator.clipboard.writeText(report.prBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Breadcrumb */}
      <div className="text-sm text-text-muted flex items-center gap-2">
        <Link href="/workspaces" className="hover:text-primary transition-colors">Workspaces</Link>
        <span>/</span>
        <Link href={`/workspaces/${id}`} className="hover:text-primary transition-colors">{report?.repository || id}</Link>
        <span>/</span>
        <span className="text-text-primary">Release</span>
      </div>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-text-primary">Contribution Report</h1>
          <p className="text-xs text-text-muted mt-0.5">Draft PR details for your revival contribution</p>
        </div>
        <Button variant="secondary" size="sm" onClick={fetchReport} disabled={loading}>
          {loading ? <Spinner size="sm" /> : 'Refresh'}
        </Button>
      </div>

      {error && <div className="bg-error/10 border border-error/30 rounded-lg p-3 text-sm text-error">{error}</div>}
      {loading && !report && <div className="flex justify-center py-16"><Spinner size="lg" /></div>}

      {report?.warnings.map((w, i) => (
        <div key={i} className="bg-warning/10 border border-warning/30 rounded-lg p-3 text-xs text-warning">{w}</div>
      ))}

      {report && (
        <div className="flex flex-col gap-6">
          {/* Stats bar */}
          <div className="bg-surface border border-border rounded-lg p-4 flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-text-muted text-xs">Branch</span>
              <p className="font-mono font-medium text-text-primary">{report.currentBranch ?? '—'}</p>
            </div>
            <div>
              <span className="text-text-muted text-xs">HEAD</span>
              <p className="font-mono font-medium text-text-primary">{report.headCommit?.slice(0, 12) ?? '—'}</p>
            </div>
            <div>
              <span className="text-text-muted text-xs">Files changed</span>
              <p className="font-medium text-text-primary">{report.totalFilesChanged}</p>
            </div>
            <div>
              <span className="text-text-muted text-xs">Lines</span>
              <p className="font-medium">
                <span className="text-success">+{report.totalLinesAdded}</span>
                {' '}
                <span className="text-error">−{report.totalLinesRemoved}</span>
              </p>
            </div>
          </div>

          {/* Changed files */}
          {report.changedFiles.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">Changed Files</h2>
              <div className="bg-surface border border-border rounded-lg divide-y divide-border max-h-64 overflow-y-auto">
                {report.changedFiles.map(f => (
                  <div key={f.path} className="flex items-center gap-3 px-3 py-2 text-xs">
                    <span className={`font-mono font-bold w-4 flex-shrink-0 ${statusColor(f.status)}`}>{statusIcon(f.status)}</span>
                    <span className="font-mono text-text-primary flex-1 truncate">{f.path}</span>
                    <span className="text-success flex-shrink-0">+{f.linesAdded}</span>
                    <span className="text-error flex-shrink-0">−{f.linesRemoved}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PR Title */}
          <section>
            <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">PR Title</h2>
            <div className="bg-surface border border-border rounded-lg px-4 py-3 font-mono text-sm text-text-primary">
              {report.prTitle}
            </div>
          </section>

          {/* PR Body */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold text-text-muted uppercase tracking-wider">PR Body (Markdown)</h2>
              <button onClick={copyPrBody}
                className="text-xs text-primary hover:underline transition-colors">
                {copied ? '✓ Copied' : 'Copy'}
              </button>
            </div>
            <div className="bg-surface border border-border rounded-lg p-4 max-h-96 overflow-y-auto">
              {report.prSections.map((section, i) => (
                <div key={i} className="mb-4 last:mb-0">
                  <h3 className="text-sm font-semibold text-text-primary mb-1.5">{section.title}</h3>
                  <pre className="text-xs text-text-secondary whitespace-pre-wrap leading-relaxed font-sans">
                    {section.content}
                  </pre>
                </div>
              ))}
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <a href={`https://github.com/${report.repository}/fork`} target="_blank" rel="noopener noreferrer"
              className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
              Fork on GitHub
            </a>
            <a href={`https://github.com/${report.repository}/compare`} target="_blank" rel="noopener noreferrer"
              className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
              Open PR on GitHub
            </a>
            <Link href={`/workspaces/${id}/validate`}
              className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
              Run Validation
            </Link>
            <Link href={`/workspaces/${id}`}
              className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
              Back to workspace
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
