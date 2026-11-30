'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Star,
  GitFork,
  AlertCircle,
  Clock,
  Scale,
  ArrowRight,
  Info,
  ShieldAlert,
  Package,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ScoreRing } from '@/components/ui/ScoreRing';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { PageEnter } from '@/components/MotionPrimitives';
import { useToken } from '@/lib/token-context';
import { analyzeRepository } from '@/lib/api';
import { formatScore, formatCompactNumber, formatAgeFromDays } from '@/lib/format';
import { triggerHaptic } from '@/lib/haptics';

type Tab = 'overview' | 'dependencies' | 'community';

function MetricRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center gap-4 py-2.5 border-b border-border/60 last:border-0">
      <span className="text-xs sm:text-sm text-text-secondary">{label}</span>
      <span className="text-xs sm:text-sm text-text-primary font-medium font-mono text-right">{value}</span>
    </div>
  );
}

export default function InvestigatePage() {
  const params = useParams();
  const owner = params.owner as string;
  const repo = params.repo as string;
  const fullName = `${owner}/${repo}`;

  const { token } = useToken();
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [tab, setTab]           = useState<Tab>('overview');

  const runAnalysis = useCallback(() => {
    setLoading(true);
    setError('');
    analyzeRepository(fullName, token)
      .then((data: any) => setAnalysis(data))
      .catch((err: any) => setError(err?.message ?? 'Repository autopsy failed'))
      .finally(() => setLoading(false));
  }, [fullName, token]);

  useEffect(() => {
    runAnalysis();
  }, [runAnalysis]);

  if (loading) {
    return (
      <div className="bg-surface border border-border rounded-lg py-20 px-6 flex flex-col items-center justify-center gap-4 text-center">
        <SoulMascot
          state="analyst"
          size="lg"
          priority
          label="Performing Autopsy"
          message={`Fetching repository metadata, issue cadence, and dependency manifests for ${fullName}…`}
        />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorBanner
        title={`Autopsy failed for ${fullName}`}
        error={error}
        likelyCause="Repository may not exist, may be private without token scope, or GitHub API rate limit was exceeded."
        onRetry={runAnalysis}
        backHref="/discover"
        backLabel="Back to The Graveyard"
      />
    );
  }

  if (!analysis) return null;

  const a = analysis;
  const r = a.repository ?? {};
  const dep = a.dependencyAnalysis;
  const abandonmentScore    = formatScore(a.abandonmentScore);
  const revivalPotential    = formatScore(a.revivalPotential);
  const communityEngagement = formatScore(a.communityEngagement);
  const marketRelevance     = formatScore(a.marketRelevance);
  const ageLabel            = formatAgeFromDays(a.lastCommitAge);

  return (
    <PageEnter className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-text-muted flex items-center gap-2">
        <Link href="/discover" className="hover:text-primary transition-colors">The Graveyard</Link>
        <span>/</span>
        <span className="text-text-secondary font-mono">{fullName}</span>
        <span>/</span>
        <span className="text-text-primary">Autopsy</span>
      </nav>

      {/* Header with Soul Analyst (single <h1> on page) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <SoulMascot state="analyst" size="md" priority />
          <div>
            <p className="section-label">The Autopsy Room</p>
            <h1 className="page-title text-3xl sm:text-5xl mt-1">{repo}</h1>
            <p className="text-text-secondary text-xs mt-1 font-mono">{owner}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/blueprint/${owner}/${repo}`}>
            <Button size="sm" variant="primary">
              <span>Generate Blueprint</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </Button>
          </Link>
        </div>
      </div>

      {/* Repository Identity Card */}
      <Card glow>
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <a
                href={`https://github.com/${fullName}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base sm:text-lg font-bold text-text-primary hover:text-primary font-mono transition-colors"
              >
                {fullName}
              </a>
              {r.archived && <Badge variant="warning">archived</Badge>}
              {r.language && <Badge variant="primary">{r.language}</Badge>}
              {a.scoringMethod && (
                <Badge variant="muted">model: {a.scoringMethod}</Badge>
              )}
            </div>
            {r.description && (
              <p className="text-sm text-text-secondary leading-relaxed mb-3">{r.description}</p>
            )}
            <div className="flex items-center gap-4 text-xs text-text-secondary flex-wrap font-mono">
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-warning" aria-hidden />
                {formatCompactNumber(r.stargazers_count)} stars
              </span>
              <span className="inline-flex items-center gap-1">
                <GitFork className="w-3.5 h-3.5 text-text-muted" aria-hidden />
                {formatCompactNumber(r.forks_count)} forks
              </span>
              <span className="inline-flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-text-muted" aria-hidden />
                {r.open_issues_count ?? 0} open issues
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-text-muted" aria-hidden />
                {ageLabel} since push
              </span>
              {r.license?.name && (
                <span className="inline-flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-text-muted" aria-hidden />
                  {r.license.name}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Score Rings */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>Diagnostic Scores (0–100)</CardTitle>
            <CardDescription className="text-xs flex items-center gap-1.5 mt-1">
              <Info className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden />
              <span>
                Heuristic indicators derived from commit recency, issue responsiveness, star/fork ratios, and dependency manifests ({a.scoringMethod ?? 'rule-based'}).
              </span>
            </CardDescription>
          </div>
        </CardHeader>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-2">
          <ScoreRing
            value={abandonmentScore}
            label="Abandonment"
            hint="Higher score indicates longer inactivity, unaddressed issues, or archive status."
          />
          <ScoreRing
            value={revivalPotential}
            label="Revival Potential"
            hint="Estimated based on community demand, project maturity, license, and dependency health."
          />
          <ScoreRing
            value={communityEngagement}
            label="Community"
            hint="Estimated from stars-to-forks ratio, watchers, and recent issue discussion."
          />
          <ScoreRing
            value={marketRelevance}
            label="Market Relevance"
            hint="Estimated from ecosystem popularity and repository metadata."
          />
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border overflow-x-auto" role="tablist" aria-label="Autopsy sections">
        {(['overview', 'dependencies', 'community'] as Tab[]).map(t => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              triggerHaptic('tap');
              setTab(t);
            }}
            className={`tactile-btn px-4 py-2.5 text-sm font-medium capitalize border-b-2 -mb-px transition-colors whitespace-nowrap ${
              tab === t
                ? 'border-primary text-primary'
                : 'border-transparent text-text-muted hover:text-text-primary'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-2 animate-slide-up">
          <Card>
            <CardHeader><CardTitle>Repository Evidence</CardTitle></CardHeader>
            <div>
              <MetricRow label="Stars" value={(r.stargazers_count ?? 0).toLocaleString()} />
              <MetricRow label="Forks" value={(r.forks_count ?? 0).toLocaleString()} />
              <MetricRow label="Open issues" value={(r.open_issues_count ?? 0).toLocaleString()} />
              <MetricRow label="Last commit age" value={`${a.lastCommitAge ?? 0} days (${ageLabel})`} />
              <MetricRow
                label="Technical complexity"
                value={
                  <Badge variant={a.technicalComplexity === 'high' ? 'error' : a.technicalComplexity === 'medium' ? 'warning' : 'success'}>
                    {a.technicalComplexity ?? 'unknown'}
                  </Badge>
                }
              />
              <MetricRow
                label="Avg issue close time"
                value={a.issueResponseTime < 0 ? 'Insufficient closed issues' : `${Math.round(a.issueResponseTime)} days`}
              />
              <MetricRow
                label="Dependency health"
                value={
                  <Badge variant={
                    a.dependencyHealth === 'excellent' || a.dependencyHealth === 'good'
                      ? 'success'
                      : a.dependencyHealth === 'fair'
                        ? 'warning'
                        : a.dependencyHealth === 'unknown'
                          ? 'muted'
                          : 'error'
                  }>
                    {a.dependencyHealth ?? 'unknown'}
                  </Badge>
                }
              />
            </div>
          </Card>

          <Card>
            <CardHeader><CardTitle>Technical Assessment</CardTitle></CardHeader>
            <div className="space-y-5">
              {a.reasons?.length > 0 && (
                <div>
                  <p className="section-label mb-2">Observed Abandonment Signals</p>
                  <ul className="space-y-2">
                    {a.reasons.map((reason: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-text-secondary">
                        <span className="text-warning mt-0.5 shrink-0 font-mono">▸</span>
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {a.recommendations?.length > 0 && (
                <div>
                  <p className="section-label mb-2">Recommended Next Actions</p>
                  <ul className="space-y-2">
                    {a.recommendations.map((rec: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-text-secondary">
                        <span className="text-primary mt-0.5 shrink-0 font-mono">→</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Dependencies tab */}
      {tab === 'dependencies' && (
        <Card className="animate-slide-up">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-primary" aria-hidden />
                  <span>Dependency Health</span>
                </CardTitle>
                <CardDescription>
                  Manifest inspection from repository root.
                </CardDescription>
              </div>
              {dep && (
                <Badge variant={dep.criticalVulnerabilities > 0 ? 'error' : dep.outdatedDependencies > 0 ? 'warning' : 'success'}>
                  Health score: {formatScore(dep.healthScore)}/100 ({dep.dependencyHealth})
                </Badge>
              )}
            </div>
          </CardHeader>

          {dep && dep.totalDependencies > 0 ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-elevated border border-border rounded-lg p-3">
                  <div className="text-[11px] text-text-muted">Total packages</div>
                  <div className="text-xl font-bold font-mono text-text-primary mt-0.5">{dep.totalDependencies}</div>
                </div>
                <div className="bg-elevated border border-border rounded-lg p-3">
                  <div className="text-[11px] text-text-muted">Outdated</div>
                  <div className="text-xl font-bold font-mono text-warning mt-0.5">{dep.outdatedDependencies}</div>
                </div>
                <div className="bg-elevated border border-border rounded-lg p-3">
                  <div className="text-[11px] text-text-muted">Vulnerable</div>
                  <div className="text-xl font-bold font-mono text-error mt-0.5">{dep.vulnerableDependencies}</div>
                </div>
                <div className="bg-elevated border border-border rounded-lg p-3">
                  <div className="text-[11px] text-text-muted">Critical CVEs</div>
                  <div className="text-xl font-bold font-mono text-error mt-0.5">{dep.criticalVulnerabilities}</div>
                </div>
              </div>

              {dep.dependencies?.length > 0 && (
                <div className="overflow-x-auto" data-lenis-prevent>
                  <table className="w-full text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-text-muted">
                        <th className="pb-2 font-medium">Package</th>
                        <th className="pb-2 font-medium">Current</th>
                        <th className="pb-2 font-medium">Latest</th>
                        <th className="pb-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dep.dependencies.slice(0, 20).map((d: any) => (
                        <tr key={`${d.name}-${d.type}`} className="border-b border-border/50 last:border-0">
                          <td className="py-2 font-mono text-text-primary">{d.name}</td>
                          <td className="py-2 font-mono text-text-muted">{d.currentVersion}</td>
                          <td className="py-2 font-mono text-text-secondary">{d.latestVersion ?? '—'}</td>
                          <td className="py-2">
                            {d.vulnerabilities?.length > 0 ? (
                              <Badge variant="error">
                                <ShieldAlert className="w-3 h-3 mr-1" aria-hidden />
                                {d.vulnerabilities.length} vuln
                              </Badge>
                            ) : d.isOutdated ? (
                              <Badge variant="warning">outdated</Badge>
                            ) : (
                              <Badge variant="success">current</Badge>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {dep.recommendations?.length > 0 && (
                <div className="bg-elevated border border-border rounded-lg p-4">
                  <p className="section-label mb-2">Dependency Recommendations</p>
                  <ul className="space-y-1.5 text-xs text-text-secondary">
                    {dep.recommendations.map((rec: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-primary">→</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-text-secondary space-y-3">
              <p className="text-sm">
                No recognized manifest dependencies were parsed remotely for <span className="font-mono">{fullName}</span>.
              </p>
              <p className="text-xs text-text-muted">
                Clone the workspace or inspect via CLI:{' '}
                <code className="font-mono text-primary bg-elevated px-1.5 py-0.5 rounded">
                  reposoul analyze {fullName} --output json
                </code>
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Community tab */}
      {tab === 'community' && (
        <Card className="animate-slide-up">
          <CardHeader><CardTitle>Community Signals</CardTitle></CardHeader>
          <div>
            <MetricRow label="Community engagement (estimated)" value={`${communityEngagement} / 100`} />
            <MetricRow label="Market relevance (estimated)" value={`${marketRelevance} / 100`} />
            <MetricRow label="Stars" value={(r.stargazers_count ?? 0).toLocaleString()} />
            <MetricRow label="Forks" value={(r.forks_count ?? 0).toLocaleString()} />
            <MetricRow label="Watchers" value={(r.watchers_count ?? 0).toLocaleString()} />
            <MetricRow
              label="Issue response average"
              value={a.issueResponseTime < 0 ? 'No closed issues sampled' : `${Math.round(a.issueResponseTime)} days`}
            />
          </div>
        </Card>
      )}

      {/* Next-step CTA */}
      <div className="bg-surface border border-border rounded-lg p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-text-primary">Ready to architect the revival?</p>
          <p className="text-xs text-text-secondary mt-0.5">
            Generate a prioritized blueprint with risk mitigation, dependency targets, and Kiro workspace launch.
          </p>
        </div>
        <Link href={`/blueprint/${owner}/${repo}`} className="shrink-0">
          <Button size="sm">
            <span>Generate Blueprint</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Button>
        </Link>
      </div>
    </PageEnter>
  );
}
