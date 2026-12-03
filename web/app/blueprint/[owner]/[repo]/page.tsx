'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, AlertTriangle, Layers, ArrowRight, Sparkles, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter, AnimatedProgressBar } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { generateBlueprint } from '@/lib/api';
import { formatScore } from '@/lib/format';
import { triggerHaptic } from '@/lib/haptics';

type Recommendation = 'revive' | 'fork' | 'archive' | 'monitor';

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, 'error' | 'warning' | 'success' | 'muted'> = {
    critical: 'error', high: 'error', medium: 'warning', low: 'muted',
  };
  return <Badge variant={map[severity] ?? 'muted'}>{severity}</Badge>;
}

function PriorityDot({ priority }: { priority: number }) {
  const colors = ['', 'bg-error', 'bg-warning', 'bg-primary', 'bg-text-secondary', 'bg-text-muted'];
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${colors[priority] ?? 'bg-text-muted'} shrink-0`}
      title={`Priority P${priority}`}
      aria-label={`Priority ${priority}`}
    />
  );
}

function RecBanner({ rec, reason }: { rec: Recommendation; reason?: string }) {
  const config: Record<Recommendation, { label: string; color: string; bg: string; border: string; desc: string }> = {
    revive:  { label: 'REVIVE',  color: '#84CC16', bg: 'rgba(132,204,22,0.10)', border: 'rgba(132,204,22,0.32)', desc: 'Strong candidate for active revival.' },
    fork:    { label: 'FORK',    color: '#EAB308', bg: 'rgba(234,179,8,0.10)',  border: 'rgba(234,179,8,0.32)',  desc: 'Consider forking under active maintainership.' },
    monitor: { label: 'MONITOR', color: '#F97316', bg: 'rgba(249,115,22,0.10)', border: 'rgba(249,115,22,0.32)', desc: 'Shows partial signals. Monitor before committing effort.' },
    archive: { label: 'ARCHIVE', color: '#EF4444', bg: 'rgba(239,68,68,0.10)',  border: 'rgba(239,68,68,0.32)',  desc: 'Low revival potential. Not recommended for active investment.' },
  };
  const c = config[rec] ?? config.monitor;
  return (
    <div className="rounded-lg p-4 flex flex-col sm:flex-row sm:items-center gap-3" style={{ background: c.bg, border: `1px solid ${c.border}` }}>
      <span className="text-xl font-bold font-mono tracking-wider px-2.5 py-0.5 rounded bg-background/50 w-fit" style={{ color: c.color }}>
        {c.label}
      </span>
      <p className="text-sm text-text-primary leading-relaxed">{reason || c.desc}</p>
    </div>
  );
}

function buildKiroExecutionPrompt(
  owner: string,
  repo: string,
  actionItems: any[],
  workspaceId: string | null,
): string {
  const fullName = `${owner}/${repo}`;
  const tasksText = (actionItems ?? [])
    .slice(0, 8)
    .map((a, idx) => `   ${idx + 1}. [P${a.priority ?? idx + 1} · ${a.phase ?? 'revive'}] ${a.title}: ${a.description}`)
    .join('\n');

  const wsHint = workspaceId
    ? `workspace ID "${workspaceId}"`
    : `the workspace for "${fullName}"`;

  return `Revive https://github.com/${fullName} inside this empty trusted folder and stream live progress to REPOSOUL via Cloud MCP:

1. Clone the repository into the current empty directory:
   git clone https://github.com/${fullName}.git .

2. Call REPOSOUL \`list_workspaces\` to confirm ${wsHint}, then call \`report_task_started\` with title "Execute ${repo} revival blueprint".

3. Execute these prioritized modernization tasks step-by-step (calling \`report_task_progress\` after key milestones):
${tasksText || `   1. Inspect codebase structure, update outdated dependencies, and add automated verification tests.`}

4. Run the project's build/smoke/test verification locally, call REPOSOUL \`report_validation_result\` with the real pass/fail output, and finish with \`report_task_completed\`.`;
}

function BlueprintWorkspaceCTA({
  owner,
  repo,
  actionItems,
}: {
  owner: string;
  repo: string;
  actionItems: any[];
}) {
  const [status, setStatus] = useState<'idle' | 'creating' | 'opening' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const kiroPrompt = useMemo(
    () => buildKiroExecutionPrompt(owner, repo, actionItems, createdId),
    [owner, repo, actionItems, createdId],
  );

  async function handleCopyPrompt() {
    triggerHaptic('tap');
    try {
      await navigator.clipboard.writeText(kiroPrompt);
      setCopiedPrompt(true);
      setShowPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      setShowPrompt(true);
    }
  }

  async function handleOpen() {
    setStatus('creating');
    setMsg('');
    try {
      const baseDir =
        (typeof window !== 'undefined' && localStorage.getItem('reposoul:workspace-dir')) ||
        'C:\\ReposoulWorkspaces';
      const sep = baseDir.includes('/') ? '/' : '\\';
      const wsDir = `${baseDir.replace(/[\\/]+$/, '')}${sep}${owner}-${repo}`;

      const createRes = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repository: `${owner}/${repo}`,
          workspacePath: wsDir,
          hasBlueprint: true,
          hasClone: false,
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error ?? 'Failed to create workspace');
      const wsId = createData.workspace.id;
      setCreatedId(wsId);

      setStatus('opening');
      const openRes = await fetch(`/api/workspaces/${wsId}/open`, { method: 'POST' });
      const openData = await openRes.json();
      if (!openRes.ok) {
        if (openData?.code === 'LOCAL_AGENT_REQUIRED') {
          triggerHaptic('success');
          setStatus('done');
          setMsg('Resurrection Chamber registered! Copy the Kiro Execution Prompt below, run it in an empty trusted Kiro IDE folder, and watch Open Chamber -> Live Feed.');
          return;
        }
        throw new Error(openData.error ?? 'Failed to open in Kiro');
      }

      triggerHaptic('success');
      setStatus('done');
      setMsg(`Opened in ${openData.editor ?? 'Kiro'} at ${openData.workspacePath}`);
    } catch (err: any) {
      triggerHaptic('error');
      setStatus('error');
      setMsg(err.message);
    }
  }

  return (
    <div className="bg-surface border border-border rounded-lg p-5 space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <SoulMascot
            state={status === 'done' ? 'victory' : status === 'error' ? 'broken' : 'resurrection'}
            size="sm"
          />
          <div>
            <p className="text-sm font-semibold text-text-primary">Ready to launch the Resurrection Chamber?</p>
            <p className="text-xs text-text-secondary mt-0.5">
              Register the chamber, then copy the generated Kiro Prompt into an empty trusted folder in Kiro IDE to clone, execute this plan, and stream progress back live.
            </p>
            <p className="text-xs text-primary mt-1.5 font-mono">
              reposoul workspace {owner}/{repo}
            </p>
            {msg && (
              <p className={`text-xs mt-2 font-mono ${status === 'error' ? 'text-error' : 'text-success'}`}>
                {msg}
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0 flex-wrap">
          <Button
            size="sm"
            onClick={handleOpen}
            loading={status === 'creating' || status === 'opening'}
            disabled={status === 'done'}
          >
            {status === 'creating'
              ? 'Creating chamber…'
              : status === 'opening'
                ? 'Connecting…'
                : status === 'done'
                  ? 'Chamber Ready ✓'
                  : 'Launch Chamber'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleCopyPrompt}
          >
            {copiedPrompt ? <Check className="w-3.5 h-3.5 text-success" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
            <span>{copiedPrompt ? 'Copied Kiro Prompt' : 'Copy Kiro Prompt'}</span>
          </Button>
          <Link href={createdId ? `/workspaces/${createdId}` : '/workspaces'}>
            <Button size="sm" variant="ghost">
              {createdId ? 'Open Chamber →' : 'View Chambers'}
            </Button>
          </Link>
        </div>
      </div>

      <div className="border-t border-border/70 pt-3">
        <button
          type="button"
          onClick={() => setShowPrompt(v => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-text-muted hover:text-primary transition-colors"
        >
          {showPrompt ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{showPrompt ? 'Hide Kiro Execution Prompt' : 'Preview Kiro Execution Prompt'}</span>
        </button>

        {showPrompt && (
          <pre className="mt-2.5 p-3.5 rounded-lg bg-[#09090B] border border-border text-xs font-mono text-text-secondary whitespace-pre-wrap overflow-x-auto leading-relaxed">
            {kiroPrompt}
          </pre>
        )}
      </div>
    </div>
  );
}

export default function BlueprintPage() {
  const params = useParams();
  const owner = params.owner as string;
  const repo = params.repo as string;
  const fullName = `${owner}/${repo}`;

  const { token } = useToken();
  const [blueprint, setBlueprint] = useState<any>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

  const storageKey = `reposoul:blueprint-checks:${fullName}`;

  const loadBlueprint = React.useCallback(() => {
    setLoading(true);
    setError('');
    generateBlueprint(fullName, token)
      .then((data: any) => setBlueprint(data))
      .catch((err: any) => setError(err?.message ?? 'Blueprint generation failed'))
      .finally(() => setLoading(false));
  }, [fullName, token]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(saved)) setCheckedItems(new Set(saved));
    } catch {}
    loadBlueprint();
  }, [loadBlueprint, storageKey]);

  function toggleCheck(id: string) {
    triggerHaptic('tap');
    setCheckedItems(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      try {
        localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      } catch {}
      return next;
    });
  }

  const filteredActions = useMemo(() => {
    const items: any[] = blueprint?.actionItems ?? [];
    const filtered = phaseFilter === 'all' ? items : items.filter(a => a.phase === phaseFilter);
    return [...filtered].sort((a, b) => (a.priority ?? 5) - (b.priority ?? 5));
  }, [blueprint, phaseFilter]);

  if (loading) {
    return (
      <div className="bg-surface border border-border rounded-lg py-20 px-6 flex flex-col items-center justify-center gap-4 text-center">
        <SoulMascot
          state="architect"
          size="lg"
          priority
          label="Drafting Blueprint"
          message={`Synthesizing risk register, prioritized revival tasks, and dependency upgrade targets for ${fullName}…`}
        />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorBanner
        title={`Blueprint generation failed for ${fullName}`}
        error={error}
        likelyCause="Analysis data could not be retrieved from GitHub or API rate limit was hit."
        onRetry={loadBlueprint}
        backHref={`/investigate/${owner}/${repo}`}
        backLabel="Back to Autopsy Room"
      />
    );
  }

  if (!blueprint) return null;

  const bp = blueprint;
  const effort = bp.effortEstimate ?? {};
  const totalActions = bp.actionItems?.length ?? 0;
  const doneCount = (bp.actionItems ?? []).filter((a: any) => checkedItems.has(a.id)).length;
  const progressPct = totalActions > 0 ? Math.round((doneCount / totalActions) * 100) : 0;
  const allComplete = totalActions > 0 && doneCount === totalActions;

  return (
    <PageEnter className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-text-muted flex items-center gap-2">
        <Link href="/discover" className="hover:text-primary transition-colors">The Graveyard</Link>
        <span>/</span>
        <Link href={`/investigate/${owner}/${repo}`} className="hover:text-primary transition-colors font-mono">
          {fullName}
        </Link>
        <span>/</span>
        <span className="text-text-primary">Blueprint</span>
      </nav>

      {/* Header with Soul Architect (single <h1>) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SoulMascot state={allComplete ? 'victory' : 'architect'} size="md" priority />
          <div>
            <p className="section-label">The Resurrection Plan</p>
            <h1 className="page-title text-3xl sm:text-5xl mt-1">{repo}</h1>
            <p className="text-xs text-text-secondary mt-1 font-mono">
              {fullName} · Generated {new Date(bp.generatedAt).toLocaleString()} · Confidence: {bp.confidence}
            </p>
          </div>
        </div>
      </div>

      {/* Recommendation banner */}
      <RecBanner rec={bp.recommendation} reason={bp.recommendationReason} />

      {/* Score summary + effort */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Composite Scores</CardTitle></CardHeader>
          <div className="flex flex-wrap gap-6 justify-around py-2">
            <ScoreRing value={formatScore(bp.overallScore)} label="Overall" size={76} />
            <ScoreRing value={formatScore(bp.scores?.revivalPotential)} label="Revival" size={76} />
            <ScoreRing value={formatScore(bp.scores?.communityEngagement)} label="Community" size={76} />
          </div>
        </Card>

        <Card>
          <CardHeader><CardTitle>Effort &amp; Complexity Estimate</CardTitle></CardHeader>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-text-secondary">Estimated duration</span>
              <span className="text-text-primary font-semibold font-mono">{effort.minDays}–{effort.maxDays} working days</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Recommended team</span>
              <span className="text-text-primary font-mono">{effort.teamSize} developer{effort.teamSize > 1 ? 's' : ''}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-text-secondary">Complexity</span>
              <Badge variant={effort.complexity === 'high' || effort.complexity === 'very-high' ? 'error' : effort.complexity === 'medium' ? 'warning' : 'success'}>
                {effort.complexity}
              </Badge>
            </div>
            {effort.factors?.length > 0 && (
              <div className="pt-2 space-y-1 border-t border-border/60">
                {effort.factors.slice(0, 3).map((f: string, i: number) => (
                  <p key={i} className="text-xs text-text-muted pl-2 border-l-2 border-primary/40">{f}</p>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Executive Summary */}
      {bp.executiveSummary && (
        <Card>
          <CardHeader><CardTitle>Revival Objectives &amp; Executive Summary</CardTitle></CardHeader>
          <div className="blueprint-prose text-sm text-text-secondary leading-relaxed whitespace-pre-wrap">
            {bp.executiveSummary.replace(/\*\*/g, '')}
          </div>
        </Card>
      )}

      {/* Prioritized Action Checklist */}
      {bp.actionItems?.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Layers className="w-4 h-4 text-primary" aria-hidden />
                <CardTitle>Prioritized Implementation Sequence</CardTitle>
                {bp.aiEnhanced && (
                  <Badge variant="default">
                    <Sparkles className="w-3 h-3 mr-1 text-primary inline" aria-hidden />
                    AI Tailored{bp.aiContextFiles?.length ? ` (${bp.aiContextFiles.slice(0, 3).join(', ')})` : ''}
                  </Badge>
                )}
              </div>
              <span className="text-xs font-mono text-text-secondary">
                {doneCount}/{totalActions} completed ({progressPct}%)
              </span>
            </div>
            <div className="mt-3">
              <AnimatedProgressBar percent={progressPct} />
            </div>

            {/* Phase filter */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              {['all', 'immediate', 'short-term', 'medium-term', 'long-term'].map(phase => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    setPhaseFilter(phase);
                  }}
                  className={`px-2.5 py-1 rounded-pill text-xs border transition-colors capitalize ${
                    phaseFilter === phase
                      ? 'border-primary bg-primary/15 text-primary font-medium'
                      : 'border-border bg-elevated text-text-muted hover:text-text-primary'
                  }`}
                >
                  {phase}
                </button>
              ))}
            </div>
          </CardHeader>

          <div className="space-y-2">
            {filteredActions.map((action: any) => {
              const checked = checkedItems.has(action.id);
              return (
                <label
                  key={action.id}
                  className="flex items-start gap-3 p-3 rounded-lg border border-transparent hover:border-border hover:bg-elevated/70 cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCheck(action.id)}
                    className="mt-1 h-4 w-4 rounded border-border accent-primary cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <PriorityDot priority={action.priority} />
                      <span className="text-[11px] font-mono text-text-muted">P{action.priority}</span>
                      <span className={`text-sm font-medium ${checked ? 'line-through text-text-muted' : 'text-text-primary'}`}>
                        {action.title}
                      </span>
                      <Badge variant="muted">{action.phase}</Badge>
                      <Badge variant="muted">{action.effort}</Badge>
                      {action.category && <Badge variant="default">{action.category}</Badge>}
                    </div>
                    <p className="text-xs text-text-secondary mt-1 leading-relaxed">{action.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </Card>
      )}

      {/* Risk Register */}
      {bp.riskRegister?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warning" aria-hidden />
              <span>Risk Register ({bp.riskRegister.length})</span>
            </CardTitle>
          </CardHeader>
          <div className="space-y-3">
            {bp.riskRegister.map((risk: any) => (
              <div key={risk.id} className="border border-border rounded-lg p-3.5 bg-elevated/60">
                <div className="flex items-start justify-between gap-2 mb-1.5 flex-wrap">
                  <p className="text-sm font-semibold text-text-primary">{risk.title}</p>
                  <div className="flex items-center gap-1.5">
                    {risk.probability && <Badge variant="muted">prob: {risk.probability}</Badge>}
                    <SeverityBadge severity={risk.severity} />
                  </div>
                </div>
                <p className="text-xs text-text-secondary mb-2 leading-relaxed">{risk.description}</p>
                {risk.impact && (
                  <p className="text-xs text-text-muted mb-1">
                    <span className="text-warning font-medium">Impact:</span> {risk.impact}
                  </p>
                )}
                <p className="text-xs text-text-secondary">
                  <span className="text-primary font-medium">Mitigation:</span> {risk.mitigation}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Dependency upgrades */}
      {bp.dependencyUpgrades?.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Dependency Upgrades ({bp.dependencyUpgrades.length})</CardTitle></CardHeader>
          <div className="overflow-x-auto" data-lenis-prevent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="pb-2 text-xs text-text-muted font-medium">Package</th>
                  <th className="pb-2 text-xs text-text-muted font-medium">Current</th>
                  <th className="pb-2 text-xs text-text-muted font-medium">Target</th>
                  <th className="pb-2 text-xs text-text-muted font-medium">Reason</th>
                  <th className="pb-2 text-xs text-text-muted font-medium">Priority</th>
                </tr>
              </thead>
              <tbody>
                {bp.dependencyUpgrades.map((dep: any) => (
                  <tr key={dep.name} className="border-b border-border/40 last:border-0">
                    <td className="py-2 font-mono text-text-primary text-xs">
                      {dep.name}
                      {dep.breaking && (
                        <span className="ml-2 text-[10px] text-warning font-sans">(breaking)</span>
                      )}
                    </td>
                    <td className="py-2 text-text-muted font-mono text-xs">{dep.currentVersion}</td>
                    <td className="py-2 text-success font-mono text-xs">{dep.targetVersion}</td>
                    <td className="py-2"><Badge variant={dep.reason === 'security' ? 'error' : 'muted'}>{dep.reason}</Badge></td>
                    <td className="py-2"><SeverityBadge severity={dep.priority} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Revival strategy */}
      {bp.revivalStrategy && (
        <Card>
          <CardHeader><CardTitle>Revival Strategy &amp; Acceptance Criteria</CardTitle></CardHeader>
          <div className="text-sm text-text-secondary leading-relaxed whitespace-pre-wrap blueprint-prose">
            {bp.revivalStrategy.replace(/#{1,3} /g, '').replace(/\*\*/g, '')}
          </div>
        </Card>
      )}

      {/* Workspace CTA */}
      <BlueprintWorkspaceCTA owner={owner} repo={repo} actionItems={bp.actionItems ?? []} />
    </PageEnter>
  );
}
