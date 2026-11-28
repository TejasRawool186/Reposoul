import { GitHubAuthConfig, GitHubService } from '../services/github';
import { ReposoulHunter } from '../reposoul';
import { ForkAnalyzer } from '../services/fork-analyzer';
import { BlueprintFormatter } from '../services/blueprint-formatter';
import { WorkspaceRegistry } from '../services/workspace-registry';
import { WorkspaceMonitorService } from '../services/workspace-monitor';
import { globalEventService } from '../services/workspace-events';
import { SearchFilters } from '../types';

/**
 * MCP tool handlers — each function maps to a tool name in tools.ts.
 *
 * All handlers receive a pre-constructed auth config so the server can
 * inject the GitHub token from the environment once at startup.
 */
export class McpHandlers {
  private hunter: ReposoulHunter;
  private github: GitHubService;

  constructor(auth: GitHubAuthConfig = {}) {
    this.hunter = new ReposoulHunter(auth);
    this.github = this.hunter.githubService;
  }

  /**
   * search_repositories — wraps GitHubService.searchRepositories
   */
  async searchRepositories(params: Record<string, unknown>): Promise<unknown> {
    const filters: SearchFilters = {
      language:     typeof params.language === 'string'     ? params.language : undefined,
      minStars:     typeof params.minStars === 'number'     ? params.minStars : undefined,
      maxStars:     typeof params.maxStars === 'number'     ? params.maxStars : undefined,
      pushedBefore: typeof params.pushedBefore === 'string' ? params.pushedBefore : undefined,
      pushedAfter:  typeof params.pushedAfter === 'string'  ? params.pushedAfter : undefined,
    };

    const perPage = typeof params.limit === 'number'
      ? Math.max(1, Math.min(30, params.limit))
      : 10;

    const response = await this.github.searchRepositories(filters, 1, perPage);
    return {
      total_count: response.total_count,
      repositories: response.items.map(r => ({
        full_name:        r.full_name,
        description:      r.description,
        language:         r.language,
        stargazers_count: r.stargazers_count,
        forks_count:      r.forks_count,
        pushed_at:        r.pushed_at,
        archived:         r.archived,
        license:          r.license?.name ?? null,
        url:              r.html_url,
      })),
    };
  }

  /**
   * analyze_repository — wraps ReposoulHunter.analyzeRepository
   */
  async analyzeRepository(params: Record<string, unknown>): Promise<unknown> {
    const repo = params.repository;
    if (typeof repo !== 'string' || !repo.includes('/')) {
      throw new Error('repository must be in owner/name format');
    }

    const mlEnhanced = params.mlEnhanced === true;
    const mlConfig = {
      useMLScoring: mlEnhanced,
      confidenceThreshold: 0.7,
      fallbackToRuleBase: true,
    };

    const analysis = await this.hunter.analyzeRepository(repo, mlEnhanced, mlConfig);
    return analysis;
  }

  /**
   * generate_blueprint — wraps ReposoulHunter.generateBlueprint
   */
  async generateBlueprint(params: Record<string, unknown>): Promise<unknown> {
    const repo = params.repository;
    if (typeof repo !== 'string' || !repo.includes('/')) {
      throw new Error('repository must be in owner/name format');
    }

    const mlEnhanced = params.mlEnhanced === true;
    const format = (params.format as 'json' | 'markdown' | 'text') || 'json';

    const blueprint = await this.hunter.generateBlueprint(repo, { mlEnhanced });

    if (format === 'json') {
      return blueprint;
    }

    // For markdown/text, return the formatted string
    const formatter = new BlueprintFormatter();
    return { formatted: formatter.format(blueprint, format), blueprint };
  }

  /**
   * analyze_forks — wraps ForkAnalyzer.analyzeForks
   */
  async analyzeForks(params: Record<string, unknown>): Promise<unknown> {
    const repo = params.repository;
    if (typeof repo !== 'string' || !repo.includes('/')) {
      throw new Error('repository must be in owner/name format');
    }

    const [owner, name] = repo.split('/');
    const maxForks = typeof params.maxForks === 'number'
      ? Math.max(1, Math.min(50, params.maxForks))
      : 15;

    const analyzer = new ForkAnalyzer(this.github);
    const result = await analyzer.analyzeForks(owner, name, { maxForks });
    return result;
  }

  /**
   * get_rate_limit — wraps GitHubService.getRateLimit
   */
  async getRateLimit(_params: Record<string, unknown>): Promise<unknown> {
    const data = await this.github.getRateLimit();
    return {
      limit:     data.rate.limit,
      remaining: data.rate.remaining,
      reset:     new Date(data.rate.reset * 1000).toISOString(),
      used:      data.rate.limit - data.rate.remaining,
    };
  }

  // ─── Phase 6: Workspace Activity tools ───────────────────────────────────

  /**
   * list_workspaces — returns registered workspaces from the local registry
   */
  async listWorkspaces(params: Record<string, unknown>): Promise<unknown> {
    const registry = new WorkspaceRegistry();
    registry.reconcile();

    let workspaces = registry.list();

    // Optional filters
    if (typeof params.repository === 'string') {
      const norm = params.repository.toLowerCase();
      workspaces = workspaces.filter(w => w.repository.toLowerCase() === norm);
    }
    if (typeof params.status === 'string') {
      workspaces = workspaces.filter(w => w.status === params.status);
    }

    return {
      total: workspaces.length,
      workspaces: workspaces.map(w => ({
        id:              w.id,
        repository:      w.repository,
        workspacePath:   w.workspacePath,
        status:          w.status,
        statusNote:      w.statusNote,
        hasClone:        w.hasClone,
        hasBlueprint:    w.hasBlueprint,
        defaultBranch:   w.defaultBranch,
        headCommit:      w.headCommit,
        tags:            w.tags,
        createdAt:       w.createdAt,
        lastAccessedAt:  w.lastAccessedAt,
      })),
    };
  }

  /**
   * get_workspace_status — git + fs status snapshot
   */
  async getWorkspaceStatus(params: Record<string, unknown>): Promise<unknown> {
    const registry = new WorkspaceRegistry();

    let workspaceId = typeof params.workspace_id === 'string' ? params.workspace_id : null;

    // Resolve by repository name if workspace_id not supplied
    if (!workspaceId && typeof params.repository === 'string') {
      const entry = registry.findByRepository(params.repository);
      if (!entry) {
        throw new Error(`No workspace found for repository: ${params.repository}`);
      }
      workspaceId = entry.id;
    }

    if (!workspaceId) {
      throw new Error('workspace_id or repository is required');
    }

    const workspace = registry.get(workspaceId);
    if (!workspace) {
      throw new Error(`Workspace not found: ${workspaceId}`);
    }

    registry.touch(workspaceId);
    const monitor = new WorkspaceMonitorService(workspaceId, workspace.workspacePath);
    const snapshot = await monitor.getStatus();

    return {
      workspace: {
        id:            workspace.id,
        repository:    workspace.repository,
        workspacePath: workspace.workspacePath,
        status:        workspace.status,
      },
      git: snapshot,
    };
  }

  /**
   * report_task_started — publish a workspace event signalling task start
   */
  async reportTaskStarted(params: Record<string, unknown>): Promise<unknown> {
    const workspaceId = this.requireString(params, 'workspace_id');
    const taskTitle   = this.requireString(params, 'task_title');
    const taskId      = typeof params.task_id === 'string' ? params.task_id : undefined;

    const event = this.makeWorkspaceEvent(workspaceId, 'git_commit', {
      path:   taskId,
      detail: `[STARTED] ${taskTitle}`,
    });
    globalEventService.push(event);

    return {
      published: true,
      event: { id: event.id, type: event.type, detail: event.detail, timestamp: event.timestamp },
    };
  }

  /**
   * report_task_progress — publish a progress update event
   */
  async reportTaskProgress(params: Record<string, unknown>): Promise<unknown> {
    const workspaceId = this.requireString(params, 'workspace_id');
    const message     = this.requireString(params, 'message');
    const taskId      = typeof params.task_id === 'string' ? params.task_id : undefined;

    const event = this.makeWorkspaceEvent(workspaceId, 'git_commit', {
      path:   taskId,
      detail: `[PROGRESS] ${message}`,
    });
    globalEventService.push(event);

    return {
      published: true,
      event: { id: event.id, type: event.type, detail: event.detail, timestamp: event.timestamp },
    };
  }

  /**
   * report_task_completed — publish a task-completed event
   */
  async reportTaskCompleted(params: Record<string, unknown>): Promise<unknown> {
    const workspaceId = this.requireString(params, 'workspace_id');
    const summary     = this.requireString(params, 'summary');
    const taskId      = typeof params.task_id === 'string' ? params.task_id : undefined;

    const event = this.makeWorkspaceEvent(workspaceId, 'git_commit', {
      path:   taskId,
      detail: `[COMPLETED] ${summary}`,
    });
    globalEventService.push(event);

    return {
      published: true,
      event: { id: event.id, type: event.type, detail: event.detail, timestamp: event.timestamp },
    };
  }

  /**
   * report_task_failed — publish a task-failure event
   */
  async reportTaskFailed(params: Record<string, unknown>): Promise<unknown> {
    const workspaceId = this.requireString(params, 'workspace_id');
    const reason      = this.requireString(params, 'reason');
    const taskId      = typeof params.task_id === 'string' ? params.task_id : undefined;

    const event = this.makeWorkspaceEvent(workspaceId, 'error', {
      path:   taskId,
      detail: `[FAILED] ${reason}`,
    });
    globalEventService.push(event);

    return {
      published: true,
      event: { id: event.id, type: event.type, detail: event.detail, timestamp: event.timestamp },
    };
  }

  /**
   * report_validation_result — run or record validation checks and publish result
   */
  async reportValidationResult(params: Record<string, unknown>): Promise<unknown> {
    const workspaceId = this.requireString(params, 'workspace_id');

    // Use pre-computed checks if provided; otherwise run live analysis
    let checks: Array<{ name: string; pass: boolean; detail?: string }>;

    if (Array.isArray(params.checks) && params.checks.length > 0) {
      checks = params.checks as typeof checks;
    } else if (typeof params.repository === 'string') {
      const analysis = await this.hunter.analyzeRepository(params.repository as string);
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
    } else {
      throw new Error('Either repository or checks array is required');
    }

    const passed = checks.filter(c => c.pass).length;
    const score  = Math.round((passed / checks.length) * 100);
    const allPassed = passed === checks.length;

    // Publish result event
    const event = this.makeWorkspaceEvent(workspaceId, allPassed ? 'git_commit' : 'error', {
      detail: `[VALIDATION] ${passed}/${checks.length} checks passed (score: ${score})`,
    });
    globalEventService.push(event);

    return {
      published: true,
      score,
      passed,
      failed: checks.length - passed,
      allPassed,
      checks,
      event: { id: event.id, timestamp: event.timestamp },
    };
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private requireString(params: Record<string, unknown>, key: string): string {
    const val = params[key];
    if (typeof val !== 'string' || val.trim() === '') {
      throw new Error(`${key} is required and must be a non-empty string`);
    }
    return val.trim();
  }

  private makeWorkspaceEvent(
    workspaceId: string,
    type: import('../types').WorkspaceEventType,
    extra: { path?: string; detail?: string } = {},
  ): import('../types').WorkspaceEvent {
    return {
      id:          require('crypto').randomUUID(),
      workspaceId,
      type,
      path:        extra.path,
      detail:      extra.detail,
      timestamp:   new Date().toISOString(),
    };
  }

  /**
   * Dispatch a tool call by name
   */
  async dispatch(toolName: string, params: Record<string, unknown>): Promise<unknown> {
    switch (toolName) {
      case 'search_repositories':    return this.searchRepositories(params);
      case 'analyze_repository':     return this.analyzeRepository(params);
      case 'generate_blueprint':     return this.generateBlueprint(params);
      case 'analyze_forks':          return this.analyzeForks(params);
      case 'get_rate_limit':         return this.getRateLimit(params);
      // Phase 6
      case 'list_workspaces':        return this.listWorkspaces(params);
      case 'get_workspace_status':   return this.getWorkspaceStatus(params);
      case 'report_task_started':    return this.reportTaskStarted(params);
      case 'report_task_progress':   return this.reportTaskProgress(params);
      case 'report_task_completed':  return this.reportTaskCompleted(params);
      case 'report_task_failed':     return this.reportTaskFailed(params);
      case 'report_validation_result': return this.reportValidationResult(params);
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }
}
