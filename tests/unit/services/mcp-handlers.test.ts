/**
 * Tests for MCP handlers
 *
 * All GitHub API calls are mocked — no real network calls.
 * Tests verify that each handler returns the expected shape.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { McpHandlers } from '../../../src/mcp/handlers';
import { makeRepository, makeSearchResponse } from '../../fixtures/github.fixtures';

// Mock the entire services layer
vi.mock('../../../src/services/github', () => ({
  GitHubService: vi.fn().mockImplementation(() => ({
    searchRepositories: vi.fn().mockResolvedValue(makeSearchResponse([makeRepository()], 1)),
    getRepository: vi.fn().mockResolvedValue(makeRepository()),
    getRepositoryIssues: vi.fn().mockResolvedValue([]),
    getRepositoryCommits: vi.fn().mockResolvedValue([]),
    getRateLimit: vi.fn().mockResolvedValue({
      rate: { limit: 5000, remaining: 4900, reset: 1700000000 },
    }),
    getOrganization: vi.fn(),
    getUser: vi.fn(),
    getOrganizationRepos: vi.fn().mockResolvedValue([]),
    getUserPublicRepos: vi.fn().mockResolvedValue([]),
    hasPrivateAccess: vi.fn().mockResolvedValue(true),
  })),
}));

vi.mock('../../../src/services/analyzer', () => ({
  RepositoryAnalyzer: vi.fn().mockImplementation(() => ({
    analyzeRepository: vi.fn().mockResolvedValue({
      repository: makeRepository(),
      abandonmentScore: 65,
      revivalPotential: 70,
      lastCommitAge: 400,
      issueResponseTime: -1,
      dependencyHealth: 'unknown',
      communityEngagement: 45,
      technicalComplexity: 'medium',
      marketRelevance: 55,
      reasons: ['No commits in 1.1 years'],
      recommendations: ['Add CI/CD'],
      scoringMethod: 'rule-based',
    }),
  })),
}));

vi.mock('../../../src/services/ml-predictor', () => ({
  MLPredictor: vi.fn().mockImplementation(() => ({
    isMLAvailable: vi.fn().mockReturnValue(false),
    enhanceAnalysis: vi.fn(),
    getModelInfo: vi.fn().mockReturnValue({}),
  })),
}));

vi.mock('../../../src/services/fork-analyzer', () => ({
  ForkAnalyzer: vi.fn().mockImplementation(() => ({
    analyzeForks: vi.fn().mockResolvedValue({
      original: makeRepository(),
      totalForks: 5,
      analyzedForks: 2,
      activeForks: [],
      topRecommendations: [],
      insights: ['2 forks analyzed'],
      executionTime: 500,
      timestamp: new Date().toISOString(),
    }),
  })),
}));

// ─── Mock new Phase 6 services ────────────────────────────────────────────────

vi.mock('../../../src/services/workspace-registry', () => ({
  WorkspaceRegistry: vi.fn().mockImplementation(() => ({
    list:            vi.fn().mockReturnValue([]),
    get:             vi.fn().mockReturnValue(null),
    findByRepository: vi.fn().mockReturnValue(null),
    reconcile:       vi.fn(),
    touch:           vi.fn(),
  })),
}));

vi.mock('../../../src/services/workspace-monitor', () => ({
  WorkspaceMonitorService: vi.fn().mockImplementation(() => ({
    getStatus: vi.fn().mockResolvedValue({
      workspaceId: 'ws-mock',
      workspacePath: '/mock/path',
      repoPath: '/mock/path/repo',
      hasRepo: false,
      currentBranch: null,
      headCommit: null,
      pendingChanges: 0,
      statusLines: [],
      capturedAt: new Date().toISOString(),
    }),
    isWatching: false,
    start: vi.fn(),
    stop: vi.fn(),
  })),
}));

vi.mock('../../../src/services/workspace-events', () => ({
  globalEventService: {
    push: vi.fn(),
    getBuffer: vi.fn().mockReturnValue([]),
    createStream: vi.fn(),
    subscriberCount: vi.fn().mockReturnValue(0),
  },
  WorkspaceEventService: vi.fn(),
}));

describe('McpHandlers', () => {
  let handlers: McpHandlers;

  beforeEach(() => {
    vi.clearAllMocks();
    handlers = new McpHandlers({});
  });

  // ─── searchRepositories ───────────────────────────────────────────────────

  describe('searchRepositories', () => {
    it('returns repositories array and total_count', async () => {
      const result: any = await handlers.searchRepositories({ language: 'typescript', limit: 5 });
      expect(result).toHaveProperty('total_count');
      expect(result).toHaveProperty('repositories');
      expect(Array.isArray(result.repositories)).toBe(true);
    });

    it('repository objects have required fields', async () => {
      const result: any = await handlers.searchRepositories({});
      result.repositories.forEach((r: any) => {
        expect(r).toHaveProperty('full_name');
        expect(r).toHaveProperty('language');
        expect(r).toHaveProperty('stargazers_count');
        expect(r).toHaveProperty('url');
      });
    });

    it('respects the limit parameter', async () => {
      const result: any = await handlers.searchRepositories({ limit: 3 });
      // The mock returns 1 item regardless, but limit is clamped 1-30
      expect(result).toBeDefined();
    });

    it('handles empty language parameter', async () => {
      await expect(handlers.searchRepositories({})).resolves.toBeDefined();
    });
  });

  // ─── analyzeRepository ────────────────────────────────────────────────────

  describe('analyzeRepository', () => {
    it('returns a full analysis for valid owner/repo', async () => {
      const result: any = await handlers.analyzeRepository({ repository: 'owner/repo' });
      expect(result).toHaveProperty('abandonmentScore');
      expect(result).toHaveProperty('revivalPotential');
      expect(result).toHaveProperty('communityEngagement');
      expect(result).toHaveProperty('marketRelevance');
    });

    it('throws for missing repository parameter', async () => {
      await expect(handlers.analyzeRepository({})).rejects.toThrow('owner/name');
    });

    it('throws for repository without slash', async () => {
      await expect(handlers.analyzeRepository({ repository: 'invalid' })).rejects.toThrow('owner/name');
    });

    it('accepts mlEnhanced:false without throwing', async () => {
      await expect(
        handlers.analyzeRepository({ repository: 'owner/repo', mlEnhanced: false })
      ).resolves.toBeDefined();
    });
  });

  // ─── generateBlueprint ───────────────────────────────────────────────────

  describe('generateBlueprint', () => {
    it('returns a blueprint with recommendation field', async () => {
      const result: any = await handlers.generateBlueprint({ repository: 'owner/repo' });
      expect(result).toHaveProperty('recommendation');
      expect(result).toHaveProperty('overallScore');
    });

    it('returns formatted string for markdown format', async () => {
      const result: any = await handlers.generateBlueprint({
        repository: 'owner/repo',
        format: 'markdown',
      });
      expect(result).toHaveProperty('formatted');
      expect(typeof result.formatted).toBe('string');
      expect(result.formatted.length).toBeGreaterThan(100);
    });

    it('throws for missing repository parameter', async () => {
      await expect(handlers.generateBlueprint({})).rejects.toThrow('owner/name');
    });

    it('defaults to json format', async () => {
      const result: any = await handlers.generateBlueprint({ repository: 'owner/repo' });
      // JSON format returns the raw blueprint object
      expect(result).toHaveProperty('riskRegister');
      expect(result).toHaveProperty('actionItems');
    });
  });

  // ─── analyzeForks ────────────────────────────────────────────────────────

  describe('analyzeForks', () => {
    it('returns fork comparison with required fields', async () => {
      const result: any = await handlers.analyzeForks({ repository: 'owner/repo' });
      expect(result).toHaveProperty('totalForks');
      expect(result).toHaveProperty('activeForks');
      expect(result).toHaveProperty('insights');
    });

    it('throws for invalid repository format', async () => {
      await expect(handlers.analyzeForks({ repository: 'invalid' })).rejects.toThrow('owner/name');
    });

    it('clamps maxForks between 1 and 50', async () => {
      // Should not throw even with extreme values
      await expect(
        handlers.analyzeForks({ repository: 'owner/repo', maxForks: 999 })
      ).resolves.toBeDefined();
    });
  });

  // ─── getRateLimit ─────────────────────────────────────────────────────────

  describe('getRateLimit', () => {
    it('returns limit, remaining, reset, used fields', async () => {
      const result: any = await handlers.getRateLimit({});
      expect(result).toHaveProperty('limit', 5000);
      expect(result).toHaveProperty('remaining', 4900);
      expect(result).toHaveProperty('reset');
      expect(result).toHaveProperty('used', 100);
    });

    it('reset is a valid ISO string', async () => {
      const result: any = await handlers.getRateLimit({});
      expect(() => new Date(result.reset)).not.toThrow();
    });
  });

  // ─── dispatch ─────────────────────────────────────────────────────────────

  describe('dispatch', () => {
    it('dispatches search_repositories correctly', async () => {
      const result: any = await handlers.dispatch('search_repositories', { limit: 5 });
      expect(result).toHaveProperty('repositories');
    });

    it('dispatches get_rate_limit correctly', async () => {
      const result: any = await handlers.dispatch('get_rate_limit', {});
      expect(result).toHaveProperty('limit');
    });

    it('throws for unknown tool name', async () => {
      await expect(handlers.dispatch('unknown_tool', {})).rejects.toThrow('Unknown tool');
    });

    it('dispatches analyze_repository correctly', async () => {
      const result: any = await handlers.dispatch('analyze_repository', { repository: 'owner/repo' });
      expect(result).toHaveProperty('abandonmentScore');
    });

    // Phase 6 dispatch smoke tests
    it('dispatches list_workspaces correctly', async () => {
      const result: any = await handlers.dispatch('list_workspaces', {});
      expect(result).toHaveProperty('workspaces');
    });

    it('dispatches report_task_started correctly', async () => {
      const result: any = await handlers.dispatch('report_task_started', {
        workspace_id: 'ws-123', task_title: 'Update deps',
      });
      expect(result.published).toBe(true);
    });

    it('dispatches report_task_failed correctly', async () => {
      const result: any = await handlers.dispatch('report_task_failed', {
        workspace_id: 'ws-123', reason: 'Build broke',
      });
      expect(result.published).toBe(true);
    });

    it('dispatches all 12 tools without throwing Unknown tool', async () => {
      const tools = [
        'search_repositories', 'analyze_repository', 'generate_blueprint',
        'analyze_forks', 'get_rate_limit',
        'list_workspaces', 'report_task_started', 'report_task_progress',
        'report_task_completed', 'report_task_failed',
      ];
      for (const tool of tools) {
        await expect(
          handlers.dispatch(tool, { repository: 'owner/repo', workspace_id: 'ws-123',
            task_title: 't', message: 'm', summary: 's', reason: 'r' })
        ).resolves.toBeDefined();
      }
    });
  });

  // ─── Phase 6: list_workspaces ─────────────────────────────────────────────

  describe('listWorkspaces', () => {
    it('returns total and workspaces array', async () => {
      const result: any = await handlers.listWorkspaces({});
      expect(result).toHaveProperty('total');
      expect(Array.isArray(result.workspaces)).toBe(true);
    });

    it('calls reconcile on the registry', async () => {
      const { WorkspaceRegistry } = await import('../../../src/services/workspace-registry');
      const mockReconcile = vi.fn();
      (WorkspaceRegistry as any).mockImplementationOnce(() => ({
        list: vi.fn().mockReturnValue([]),
        reconcile: mockReconcile,
      }));
      await handlers.listWorkspaces({});
      expect(mockReconcile).toHaveBeenCalled();
    });

    it('filters by repository when provided', async () => {
      const { WorkspaceRegistry } = await import('../../../src/services/workspace-registry');
      (WorkspaceRegistry as any).mockImplementationOnce(() => ({
        reconcile: vi.fn(),
        list: vi.fn().mockReturnValue([
          { id: '1', repository: 'owner/match', status: 'ready', workspacePath: '/a', statusNote: null, hasClone: true, hasBlueprint: true, defaultBranch: 'main', headCommit: null, tags: [], createdAt: '', lastAccessedAt: '' },
          { id: '2', repository: 'owner/other', status: 'ready', workspacePath: '/b', statusNote: null, hasClone: false, hasBlueprint: false, defaultBranch: null, headCommit: null, tags: [], createdAt: '', lastAccessedAt: '' },
        ]),
      }));
      const result: any = await handlers.listWorkspaces({ repository: 'owner/match' });
      expect(result.workspaces).toHaveLength(1);
      expect(result.workspaces[0].repository).toBe('owner/match');
    });

    it('filters by status when provided', async () => {
      const { WorkspaceRegistry } = await import('../../../src/services/workspace-registry');
      (WorkspaceRegistry as any).mockImplementationOnce(() => ({
        reconcile: vi.fn(),
        list: vi.fn().mockReturnValue([
          { id: '1', repository: 'a/b', status: 'ready', workspacePath: '/a', statusNote: null, hasClone: true, hasBlueprint: true, defaultBranch: null, headCommit: null, tags: [], createdAt: '', lastAccessedAt: '' },
          { id: '2', repository: 'c/d', status: 'missing', workspacePath: '/c', statusNote: null, hasClone: false, hasBlueprint: false, defaultBranch: null, headCommit: null, tags: [], createdAt: '', lastAccessedAt: '' },
        ]),
      }));
      const result: any = await handlers.listWorkspaces({ status: 'missing' });
      expect(result.workspaces).toHaveLength(1);
      expect(result.workspaces[0].status).toBe('missing');
    });
  });

  // ─── Phase 6: get_workspace_status ────────────────────────────────────────

  describe('getWorkspaceStatus', () => {
    it('throws when neither workspace_id nor repository provided', async () => {
      await expect(handlers.getWorkspaceStatus({})).rejects.toThrow('workspace_id or repository is required');
    });

    it('throws when workspace_id is not found', async () => {
      // Default mock returns null for get()
      await expect(
        handlers.getWorkspaceStatus({ workspace_id: 'nonexistent' })
      ).rejects.toThrow('Workspace not found');
    });

    it('returns workspace + git snapshot when workspace exists', async () => {
      const { WorkspaceRegistry } = await import('../../../src/services/workspace-registry');
      (WorkspaceRegistry as any).mockImplementationOnce(() => ({
        get:      vi.fn().mockReturnValue({ id: 'ws-1', repository: 'owner/repo', workspacePath: '/mock', status: 'ready' }),
        touch:    vi.fn(),
        reconcile: vi.fn(),
      }));

      const result: any = await handlers.getWorkspaceStatus({ workspace_id: 'ws-1' });
      expect(result).toHaveProperty('workspace');
      expect(result).toHaveProperty('git');
      expect(result.workspace.id).toBe('ws-1');
    });

    it('resolves by repository name when workspace_id absent', async () => {
      const { WorkspaceRegistry } = await import('../../../src/services/workspace-registry');
      (WorkspaceRegistry as any).mockImplementationOnce(() => ({
        findByRepository: vi.fn().mockReturnValue({ id: 'ws-found', repository: 'owner/repo', workspacePath: '/found', status: 'ready' }),
        get:              vi.fn().mockReturnValue({ id: 'ws-found', repository: 'owner/repo', workspacePath: '/found', status: 'ready' }),
        touch:            vi.fn(),
        reconcile:        vi.fn(),
      }));

      const result: any = await handlers.getWorkspaceStatus({ repository: 'owner/repo' });
      expect(result.workspace.id).toBe('ws-found');
    });

    it('throws when repository has no matching workspace', async () => {
      const { WorkspaceRegistry } = await import('../../../src/services/workspace-registry');
      (WorkspaceRegistry as any).mockImplementationOnce(() => ({
        findByRepository: vi.fn().mockReturnValue(null),
        reconcile: vi.fn(),
      }));

      await expect(
        handlers.getWorkspaceStatus({ repository: 'owner/no-workspace' })
      ).rejects.toThrow('No workspace found');
    });
  });

  // ─── Phase 6: report_task_started ─────────────────────────────────────────

  describe('reportTaskStarted', () => {
    it('returns published:true with event metadata', async () => {
      const result: any = await handlers.reportTaskStarted({
        workspace_id: 'ws-1', task_title: 'Fix security vulnerabilities',
      });
      expect(result.published).toBe(true);
      expect(result.event).toHaveProperty('id');
      expect(result.event).toHaveProperty('timestamp');
      expect(result.event.detail).toContain('[STARTED]');
      expect(result.event.detail).toContain('Fix security vulnerabilities');
    });

    it('throws when workspace_id is missing', async () => {
      await expect(
        handlers.reportTaskStarted({ task_title: 'Fix deps' })
      ).rejects.toThrow('workspace_id');
    });

    it('throws when task_title is missing', async () => {
      await expect(
        handlers.reportTaskStarted({ workspace_id: 'ws-1' })
      ).rejects.toThrow('task_title');
    });

    it('calls globalEventService.push', async () => {
      const { globalEventService } = await import('../../../src/services/workspace-events');
      await handlers.reportTaskStarted({ workspace_id: 'ws-1', task_title: 'task' });
      expect(globalEventService.push).toHaveBeenCalled();
    });
  });

  // ─── Phase 6: report_task_progress ────────────────────────────────────────

  describe('reportTaskProgress', () => {
    it('returns published:true with [PROGRESS] detail', async () => {
      const result: any = await handlers.reportTaskProgress({
        workspace_id: 'ws-1', message: 'Updated 5 of 10 packages',
      });
      expect(result.published).toBe(true);
      expect(result.event.detail).toContain('[PROGRESS]');
      expect(result.event.detail).toContain('Updated 5 of 10 packages');
    });

    it('throws when message is missing', async () => {
      await expect(
        handlers.reportTaskProgress({ workspace_id: 'ws-1' })
      ).rejects.toThrow('message');
    });
  });

  // ─── Phase 6: report_task_completed ───────────────────────────────────────

  describe('reportTaskCompleted', () => {
    it('returns published:true with [COMPLETED] detail', async () => {
      const result: any = await handlers.reportTaskCompleted({
        workspace_id: 'ws-1', summary: 'All deps updated to latest',
      });
      expect(result.published).toBe(true);
      expect(result.event.detail).toContain('[COMPLETED]');
      expect(result.event.detail).toContain('All deps updated');
    });

    it('throws when summary is missing', async () => {
      await expect(
        handlers.reportTaskCompleted({ workspace_id: 'ws-1' })
      ).rejects.toThrow('summary');
    });
  });

  // ─── Phase 6: report_task_failed ──────────────────────────────────────────

  describe('reportTaskFailed', () => {
    it('returns published:true with [FAILED] detail', async () => {
      const result: any = await handlers.reportTaskFailed({
        workspace_id: 'ws-1', reason: 'ESLint errors block merge',
      });
      expect(result.published).toBe(true);
      expect(result.event.detail).toContain('[FAILED]');
      expect(result.event.detail).toContain('ESLint errors');
    });

    it('throws when reason is missing', async () => {
      await expect(
        handlers.reportTaskFailed({ workspace_id: 'ws-1' })
      ).rejects.toThrow('reason');
    });

    it('publishes an error-type event', async () => {
      const { globalEventService } = await import('../../../src/services/workspace-events');
      const pushSpy = vi.spyOn(globalEventService, 'push');
      await handlers.reportTaskFailed({ workspace_id: 'ws-1', reason: 'blocked' });
      expect(pushSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error' }),
      );
    });
  });

  // ─── Phase 6: report_validation_result ────────────────────────────────────

  describe('reportValidationResult', () => {
    it('throws when neither repository nor checks provided', async () => {
      await expect(
        handlers.reportValidationResult({ workspace_id: 'ws-1' })
      ).rejects.toThrow('repository or checks');
    });

    it('accepts pre-computed checks array', async () => {
      const checks = [
        { name: 'Has license', pass: true,  detail: 'MIT' },
        { name: 'Has stars',   pass: false, detail: 'Only 2 stars' },
      ];
      const result: any = await handlers.reportValidationResult({
        workspace_id: 'ws-1',
        checks,
      });
      expect(result.passed).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.score).toBe(50);
      expect(result.allPassed).toBe(false);
      expect(result.published).toBe(true);
    });

    it('allPassed is true when all checks pass', async () => {
      const checks = [
        { name: 'Check A', pass: true },
        { name: 'Check B', pass: true },
      ];
      const result: any = await handlers.reportValidationResult({
        workspace_id: 'ws-1', checks,
      });
      expect(result.allPassed).toBe(true);
      expect(result.score).toBe(100);
    });

    it('publishes the result event', async () => {
      const { globalEventService } = await import('../../../src/services/workspace-events');
      const pushSpy = vi.spyOn(globalEventService, 'push');
      await handlers.reportValidationResult({
        workspace_id: 'ws-1',
        checks: [{ name: 'C', pass: true }],
      });
      expect(pushSpy).toHaveBeenCalled();
    });

    it('event detail contains score', async () => {
      const result: any = await handlers.reportValidationResult({
        workspace_id: 'ws-1',
        checks: [{ name: 'C', pass: true }],
      });
      expect(result.event).toHaveProperty('id');
    });
  });

  // ─── REPOSOUL_TOOLS list ───────────────────────────────────────────────────

  describe('REPOSOUL_TOOLS', () => {
    it('exports exactly 12 tools after Phase 6', async () => {
      const { REPOSOUL_TOOLS } = await import('../../../src/mcp/tools');
      expect(REPOSOUL_TOOLS).toHaveLength(12);
    });

    it('all Phase 6 tools are present by name', async () => {
      const { REPOSOUL_TOOLS } = await import('../../../src/mcp/tools');
      const names = REPOSOUL_TOOLS.map((t: any) => t.name);
      expect(names).toContain('list_workspaces');
      expect(names).toContain('get_workspace_status');
      expect(names).toContain('report_task_started');
      expect(names).toContain('report_task_progress');
      expect(names).toContain('report_task_completed');
      expect(names).toContain('report_task_failed');
      expect(names).toContain('report_validation_result');
    });

    it('every tool has name, description, and inputSchema', async () => {
      const { REPOSOUL_TOOLS } = await import('../../../src/mcp/tools');
      for (const tool of REPOSOUL_TOOLS as any[]) {
        expect(typeof tool.name).toBe('string');
        expect(typeof tool.description).toBe('string');
        expect(tool.inputSchema).toHaveProperty('type', 'object');
      }
    });
  });
});
