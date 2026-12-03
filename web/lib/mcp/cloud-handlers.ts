/**
 * REPOSOUL — Cloud MCP Tool Handlers (web runtime)
 *
 * Uses getDistModule() to load compiled services from dist/.
 * All tools are CLOUD_SAFE: no filesystem, no child_process.
 */

import crypto from 'crypto';
import { getDistModule, buildGitHubAuth } from '@/lib/reposoul-server';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  getWorkspace,
  listWorkspaces as listWorkspacesDb,
  type WorkspaceRow,
} from '@/lib/db/workspaces-db';
import { listWorkspaceTasks, publishTaskEvent } from '@/lib/db/tasks-db';
import {
  checkRateLimit,
  checkRateLimitAsync,
  isRedisConfigured,
  toolCategory,
} from './rate-limiter';
import { getRequiredScopeForTool, hasRequiredScope } from '@/lib/oauth/scopes';

export interface CloudCallContext {
  userId:          string;
  profileId:       string | null;
  githubToken:     string;
  isAuthenticated: boolean;
  scopes:          string[];
  connectionId?:   string;
}

export interface AuditEntry {
  userId:        string;
  toolName:      string;
  argumentsHash: string;
  durationMs:    number;
  resultSummary: string;
  timestamp:     string;
}

type AuditWriter = (entry: AuditEntry) => Promise<void>;

function hashArgs(args: Record<string, unknown>): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(args, Object.keys(args).sort()))
    .digest('hex')
    .slice(0, 16);
}

export class CloudMcpHandlers {
  private readonly audit: AuditWriter;

  constructor(audit?: AuditWriter) {
    this.audit = audit ?? (async () => {});
  }

  private enforceAuthorization(ctx: CloudCallContext, name: string, args: Record<string, unknown> = {}): void {
    if (!hasRequiredScope(ctx.scopes, name)) {
      const required = getRequiredScopeForTool(name) ?? 'unknown';
      this.audit({
        userId: ctx.userId, toolName: name,
        argumentsHash: hashArgs(args),
        durationMs: 0,
        resultSummary: `denied:insufficient_scope(${required})`,
        timestamp: new Date().toISOString(),
      }).catch(() => {});
      throw new Error(`Insufficient scope: tool "${name}" requires scope "${required}".`);
    }
    if (!isRedisConfigured()) {
      const r = checkRateLimit(ctx.userId, toolCategory(name));
      if (!r.allowed) {
        this.audit({
          userId: ctx.userId, toolName: name,
          argumentsHash: hashArgs(args),
          durationMs: 0,
          resultSummary: 'denied:rate_limit',
          timestamp: new Date().toISOString(),
        }).catch(() => {});
        throw new Error(
          `Rate limit exceeded for ${name}. ` +
          `Retry in ${Math.ceil(r.retryAfter / 1000)}s.`,
        );
      }
    }
  }

  private async timed<T>(
    ctx: CloudCallContext,
    name: string,
    args: Record<string, unknown>,
    fn: () => Promise<T>,
    summarise: (r: T) => string,
  ): Promise<T> {
    const t0 = Date.now();
    if (isRedisConfigured()) {
      const r = await checkRateLimitAsync(ctx.userId, toolCategory(name));
      if (!r.allowed) {
        this.audit({
          userId: ctx.userId, toolName: name,
          argumentsHash: hashArgs(args),
          durationMs: Date.now() - t0,
          resultSummary: 'denied:rate_limit',
          timestamp: new Date().toISOString(),
        }).catch(() => {});
        throw new Error(
          `Rate limit exceeded for ${name}. ` +
          `Retry in ${Math.ceil(r.retryAfter / 1000)}s.`,
        );
      }
    }
    try {
      const result = await fn();
      this.audit({
        userId: ctx.userId, toolName: name,
        argumentsHash: hashArgs(args),
        durationMs: Date.now() - t0,
        resultSummary: summarise(result),
        timestamp: new Date().toISOString(),
      }).catch(() => {});
      return result;
    } catch (err: any) {
      this.audit({
        userId: ctx.userId, toolName: name,
        argumentsHash: hashArgs(args),
        durationMs: Date.now() - t0,
        resultSummary: `error:${String(err?.message ?? 'failed').slice(0, 120)}`,
        timestamp: new Date().toISOString(),
      }).catch(() => {});
      throw err;
    }
  }

  async searchRepositories(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'search_repositories');
    return this.timed(ctx, 'search_repositories', args, async () => {
      const { GitHubService } = getDistModule('./services/github');
      const github = new GitHubService(buildGitHubAuth(ctx.githubToken));
      const perPage = Math.max(1, Math.min(30, Number(args.limit) || 10));
      const res = await github.searchRepositories({
        language: args.language, minStars: args.minStars, maxStars: args.maxStars,
        pushedBefore: args.pushedBefore, pushedAfter: args.pushedAfter,
      }, 1, perPage);
      return {
        total_count: res.total_count,
        repositories: res.items.map((r: any) => ({
          full_name: r.full_name, description: r.description, language: r.language,
          stargazers_count: r.stargazers_count, forks_count: r.forks_count,
          pushed_at: r.pushed_at, archived: r.archived,
          license: r.license?.name ?? null, url: r.html_url,
        })),
      };
    }, (r: any) => `total=${r.total_count} returned=${r.repositories?.length}`);
  }

  async searchRepositoriesSemantic(ctx: CloudCallContext, args: Record<string, unknown>) {
    if (!args.query) throw new Error('query is required');
    this.enforceAuthorization(ctx, 'search_repositories_semantic');
    return this.timed(ctx, 'search_repositories_semantic', args, async () => {
      const { GitHubService }            = getDistModule('./services/github');
      const { RepositoryAnalyzer }       = getDistModule('./services/analyzer');
      const { SemanticDiscoveryService } = getDistModule('./services/semantic-discovery');
      const github   = new GitHubService(buildGitHubAuth(ctx.githubToken));
      const analyzer = new RepositoryAnalyzer(github);
      const discovery = new SemanticDiscoveryService(github, analyzer, {
        aiConfig:     { groqApiKey: process.env.GROQ_API_KEY },
        maxCandidates: 30,
        maxResults:    Math.min(Number(args.maxResults) || 12, 24),
        analyzeAll:    Boolean(args.analyzeAll),
      });
      return discovery.search(String(args.query).trim());
    }, (r: any) => `results=${r.results?.length} provider=${r.aiProvider}`);
  }

  async analyzeRepository(ctx: CloudCallContext, args: Record<string, unknown>) {
    if (!String(args.repository ?? '').includes('/')) throw new Error('repository must be owner/name');
    this.enforceAuthorization(ctx, 'analyze_repository');
    return this.timed(ctx, 'analyze_repository', args, async () => {
      const { ReposoulHunter } = getDistModule('./reposoul');
      const hunter = new ReposoulHunter(buildGitHubAuth(ctx.githubToken));
      return hunter.analyzeRepository(String(args.repository), Boolean(args.mlEnhanced), {
        useMLScoring: Boolean(args.mlEnhanced), confidenceThreshold: 0.7, fallbackToRuleBase: true,
      });
    }, (r: any) => `abandonment=${r.abandonmentScore} revival=${r.revivalPotential}`);
  }

  async getRepositoryHealth(ctx: CloudCallContext, args: Record<string, unknown>) {
    if (!String(args.repository ?? '').includes('/')) throw new Error('repository must be owner/name');
    this.enforceAuthorization(ctx, 'get_repository_health');
    return this.timed(ctx, 'get_repository_health', args, async () => {
      const { ReposoulHunter } = getDistModule('./reposoul');
      const hunter   = new ReposoulHunter(buildGitHubAuth(ctx.githubToken));
      const analysis = await hunter.analyzeRepository(String(args.repository));
      return {
        full_name: analysis.repository.full_name,
        abandonmentScore: analysis.abandonmentScore, revivalPotential: analysis.revivalPotential,
        dependencyHealth: analysis.dependencyHealth, communityEngagement: analysis.communityEngagement,
        technicalComplexity: analysis.technicalComplexity, lastCommitAge: analysis.lastCommitAge,
        openIssues: analysis.repository.open_issues_count, forks: analysis.repository.forks_count,
        stars: analysis.repository.stargazers_count, archived: analysis.repository.archived,
        reasons: analysis.reasons,
      };
    }, (r: any) => `health=${r.dependencyHealth} engagement=${r.communityEngagement}`);
  }

  async generateBlueprint(ctx: CloudCallContext, args: Record<string, unknown>) {
    if (!String(args.repository ?? '').includes('/')) throw new Error('repository must be owner/name');
    this.enforceAuthorization(ctx, 'generate_blueprint');
    return this.timed(ctx, 'generate_blueprint', args, async () => {
      const { ReposoulHunter }   = getDistModule('./reposoul');
      const { personalizeBlueprintWithGroq } = await import('@/lib/ai-blueprint');
      const hunter    = new ReposoulHunter(buildGitHubAuth(ctx.githubToken));
      const deterministic = await hunter.generateBlueprint(String(args.repository), { mlEnhanced: Boolean(args.mlEnhanced) });
      const blueprint = await personalizeBlueprintWithGroq(deterministic, String(args.repository), ctx.githubToken);
      if (args.format && args.format !== 'json') {
        const { BlueprintFormatter } = getDistModule('./services/blueprint-formatter');
        const formatter = new BlueprintFormatter();
        return { formatted: formatter.format(blueprint, args.format as string), blueprint };
      }
      return blueprint;
    }, (r: any) => {
      const bp = r.recommendation !== undefined ? r : r.blueprint;
      return `rec=${bp?.recommendation} score=${bp?.overallScore} actions=${bp?.actionItems?.length}`;
    });
  }

  async getRevivalRecommendations(ctx: CloudCallContext, args: Record<string, unknown>) {
    if (!String(args.repository ?? '').includes('/')) throw new Error('repository must be owner/name');
    this.enforceAuthorization(ctx, 'get_revival_recommendations');
    return this.timed(ctx, 'get_revival_recommendations', args, async () => {
      const { ReposoulHunter } = getDistModule('./reposoul');
      const hunter    = new ReposoulHunter(buildGitHubAuth(ctx.githubToken));
      const [analysis, blueprint] = await Promise.all([
        hunter.analyzeRepository(String(args.repository)),
        hunter.generateBlueprint(String(args.repository)),
      ]);
      return {
        repository: args.repository, recommendation: blueprint.recommendation,
        overallScore: blueprint.overallScore, effortEstimate: blueprint.estimatedEffort,
        topActions: blueprint.actionItems.slice(0, 5), topRisks: blueprint.riskRegister.slice(0, 3),
        recommendations: analysis.recommendations, revivalPotential: analysis.revivalPotential,
      };
    }, (r: any) => `rec=${r.recommendation} score=${r.overallScore}`);
  }

  async analyzeForks(ctx: CloudCallContext, args: Record<string, unknown>) {
    if (!String(args.repository ?? '').includes('/')) throw new Error('repository must be owner/name');
    this.enforceAuthorization(ctx, 'analyze_forks');
    return this.timed(ctx, 'analyze_forks', args, async () => {
      const { GitHubService } = getDistModule('./services/github');
      const { ForkAnalyzer }  = getDistModule('./services/fork-analyzer');
      const github   = new GitHubService(buildGitHubAuth(ctx.githubToken));
      const analyzer = new ForkAnalyzer(github);
      const [owner, name] = String(args.repository).split('/');
      const maxForks = Math.max(1, Math.min(50, Number(args.maxForks) || 15));
      return analyzer.analyzeForks(owner, name, { maxForks });
    }, (r: any) => `total=${r.totalForks} active=${r.activeForks}`);
  }

  private resolveOwnerProfileId(ctx: CloudCallContext): string {
    if (isSupabaseConfigured()) {
      if (!ctx.profileId) {
        throw new Error('User profile not found. Sign in to REPOSOUL dashboard to initialize your profile.');
      }
      return ctx.profileId;
    }
    return ctx.profileId ?? 'local';
  }

  private async requireOwnedWorkspace(
    ctx: CloudCallContext,
    workspaceId: string,
  ): Promise<{ profileId: string; workspace: WorkspaceRow }> {
    const id = String(workspaceId ?? '').trim();
    if (!id) throw new Error('workspace_id is required');
    const profileId = this.resolveOwnerProfileId(ctx);
    const workspace = await getWorkspace(profileId, id);
    if (!workspace) {
      throw new Error(`Workspace not found or access denied: ${id}`);
    }
    return { profileId, workspace };
  }

  async getRateLimit(ctx: CloudCallContext) {
    this.enforceAuthorization(ctx, 'get_rate_limit', {});
    return this.timed(ctx, 'get_rate_limit', {}, async () => {
      const { GitHubService } = getDistModule('./services/github');
      const github = new GitHubService(buildGitHubAuth(ctx.githubToken));
      const data   = await github.getRateLimit();
      return {
        github: {
          limit: data.rate.limit, remaining: data.rate.remaining,
          reset: new Date(data.rate.reset * 1000).toISOString(),
          used:  data.rate.limit - data.rate.remaining,
        },
        reposoul: {
          search:    checkRateLimit(ctx.userId, 'search'),
          analysis:  checkRateLimit(ctx.userId, 'analysis'),
          blueprint: checkRateLimit(ctx.userId, 'blueprint'),
        },
      };
    }, (r: any) => `githubRemaining=${r.github?.remaining ?? 0}`);
  }

  // ─── Phase 5: Cloud Workspace & Task-Reporting Tools ────────────────────────

  async listWorkspaces(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'list_workspaces');
    return this.timed(ctx, 'list_workspaces', args, async () => {
      const profileId  = this.resolveOwnerProfileId(ctx);
      const repository = typeof args.repository === 'string' && args.repository.trim()
        ? args.repository.trim()
        : undefined;
      const rows = await listWorkspacesDb(profileId, repository);
      return {
        total:      rows.length,
        workspaces: rows,
      };
    }, (r: any) => `workspaces=${r.total}`);
  }

  async getWorkspaceStatus(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'get_workspace_status');
    return this.timed(ctx, 'get_workspace_status', args, async () => {
      const { profileId, workspace } = await this.requireOwnedWorkspace(
        ctx,
        String(args.workspace_id ?? ''),
      );
      const recentTasks = await listWorkspaceTasks(profileId, workspace.id, 20);
      return {
        workspace,
        recentTasks,
        note: 'Git diff/chokidar file status requires the optional Local Agent (Phase 6).',
      };
    }, (r: any) => `ws=${r.workspace?.id} tasks=${r.recentTasks?.length ?? 0}`);
  }

  async reportTaskStarted(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'report_task_started');
    return this.timed(ctx, 'report_task_started', args, async () => {
      const taskTitle = String(args.task_title ?? '').trim();
      if (!taskTitle) throw new Error('task_title is required');
      const taskKey = typeof args.task_id === 'string' ? args.task_id : undefined;

      const { profileId, workspace } = await this.requireOwnedWorkspace(
        ctx,
        String(args.workspace_id ?? ''),
      );
      const event = await publishTaskEvent({
        profileId,
        workspaceId: workspace.id,
        type:        'task_started',
        detail:      taskTitle,
        taskKey,
      });
      return { published: true, event };
    }, (r: any) => `task_started ws=${r.event?.workspaceId}`);
  }

  async reportTaskProgress(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'report_task_progress');
    return this.timed(ctx, 'report_task_progress', args, async () => {
      const message = String(args.message ?? '').trim();
      if (!message) throw new Error('message is required');
      const taskKey = typeof args.task_id === 'string' ? args.task_id : undefined;

      const { profileId, workspace } = await this.requireOwnedWorkspace(
        ctx,
        String(args.workspace_id ?? ''),
      );
      const event = await publishTaskEvent({
        profileId,
        workspaceId: workspace.id,
        type:        'task_progress',
        detail:      message,
        taskKey,
      });
      return { published: true, event };
    }, (r: any) => `task_progress ws=${r.event?.workspaceId}`);
  }

  async reportTaskCompleted(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'report_task_completed');
    return this.timed(ctx, 'report_task_completed', args, async () => {
      const summary = String(args.summary ?? '').trim();
      if (!summary) throw new Error('summary is required');
      const taskKey = typeof args.task_id === 'string' ? args.task_id : undefined;

      const { profileId, workspace } = await this.requireOwnedWorkspace(
        ctx,
        String(args.workspace_id ?? ''),
      );
      const event = await publishTaskEvent({
        profileId,
        workspaceId: workspace.id,
        type:        'task_completed',
        detail:      summary,
        taskKey,
      });
      return { published: true, event };
    }, (r: any) => `task_completed ws=${r.event?.workspaceId}`);
  }

  async reportTaskFailed(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'report_task_failed');
    return this.timed(ctx, 'report_task_failed', args, async () => {
      const reason = String(args.reason ?? '').trim();
      if (!reason) throw new Error('reason is required');
      const taskKey = typeof args.task_id === 'string' ? args.task_id : undefined;

      const { profileId, workspace } = await this.requireOwnedWorkspace(
        ctx,
        String(args.workspace_id ?? ''),
      );
      const event = await publishTaskEvent({
        profileId,
        workspaceId: workspace.id,
        type:        'task_failed',
        detail:      reason,
        taskKey,
      });
      return { published: true, event };
    }, (r: any) => `task_failed ws=${r.event?.workspaceId}`);
  }

  async reportValidationResult(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceAuthorization(ctx, 'report_validation_result');
    return this.timed(ctx, 'report_validation_result', args, async () => {
      const { profileId, workspace } = await this.requireOwnedWorkspace(
        ctx,
        String(args.workspace_id ?? ''),
      );

      let checks: Array<{ name: string; pass: boolean; detail?: string }>;
      if (Array.isArray(args.checks) && args.checks.length > 0) {
        checks = args.checks as typeof checks;
      } else {
        const repoName = typeof args.repository === 'string' && args.repository.includes('/')
          ? args.repository
          : workspace.repository;
        const { ReposoulHunter } = getDistModule('./reposoul');
        const hunter   = new ReposoulHunter(buildGitHubAuth(ctx.githubToken));
        const analysis = await hunter.analyzeRepository(repoName);
        checks = [
          {
            name:   'Has a license',
            pass:   !!analysis.repository.license,
            detail: analysis.repository.license?.name ?? 'No license found',
          },
          {
            name:   'Revival potential above 30%',
            pass:   analysis.revivalPotential >= 30,
            detail: `Revival potential: ${analysis.revivalPotential}%`,
          },
          {
            name:   'At least 10 stars',
            pass:   analysis.repository.stargazers_count >= 10,
            detail: `Stars: ${analysis.repository.stargazers_count}`,
          },
          {
            name:   'Repository is not disabled',
            pass:   !analysis.repository.disabled,
            detail: analysis.repository.disabled ? 'Repository is disabled' : 'Repository is accessible',
          },
          {
            name:   'Has a description',
            pass:   !!analysis.repository.description,
            detail: analysis.repository.description ?? 'No description',
          },
        ];
      }

      const passed    = checks.filter((c) => c.pass).length;
      const score     = Math.round((passed / checks.length) * 100);
      const allPassed = passed === checks.length;

      const event = await publishTaskEvent({
        profileId,
        workspaceId: workspace.id,
        type:        allPassed ? 'validation_completed' : 'validation_failed',
        detail:      `${passed}/${checks.length} checks passed (score: ${score})`,
        metadata:    { score, passed, failed: checks.length - passed, allPassed, checks },
      });

      return {
        published: true,
        score,
        passed,
        failed:    checks.length - passed,
        allPassed,
        checks,
        event,
      };
    }, (r: any) => `validation score=${r.score} passed=${r.passed}`);
  }
}
