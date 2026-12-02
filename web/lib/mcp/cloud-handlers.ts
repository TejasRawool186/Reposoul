/**
 * REPOSOUL — Cloud MCP Tool Handlers (web runtime)
 *
 * Uses getDistModule() to load compiled services from dist/.
 * All tools are CLOUD_SAFE: no filesystem, no child_process.
 */

import crypto from 'crypto';
import { getDistModule, buildGitHubAuth } from '@/lib/reposoul-server';
import { checkRateLimit, toolCategory } from './rate-limiter';

export interface CloudCallContext {
  userId:          string;
  profileId:       string | null;
  githubToken:     string;
  isAuthenticated: boolean;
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

  private enforceRateLimit(ctx: CloudCallContext, name: string): void {
    const r = checkRateLimit(ctx.userId, toolCategory(name));
    if (!r.allowed) {
      throw new Error(
        `Rate limit exceeded for ${name}. ` +
        `Retry in ${Math.ceil(r.retryAfter / 1000)}s.`,
      );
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
    const result = await fn();
    this.audit({
      userId: ctx.userId, toolName: name,
      argumentsHash: hashArgs(args),
      durationMs: Date.now() - t0,
      resultSummary: summarise(result),
      timestamp: new Date().toISOString(),
    }).catch(() => {});
    return result;
  }

  async searchRepositories(ctx: CloudCallContext, args: Record<string, unknown>) {
    this.enforceRateLimit(ctx, 'search_repositories');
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
    this.enforceRateLimit(ctx, 'search_repositories_semantic');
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
    this.enforceRateLimit(ctx, 'analyze_repository');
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
    this.enforceRateLimit(ctx, 'analyze_repository');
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
    this.enforceRateLimit(ctx, 'generate_blueprint');
    return this.timed(ctx, 'generate_blueprint', args, async () => {
      const { ReposoulHunter }   = getDistModule('./reposoul');
      const hunter    = new ReposoulHunter(buildGitHubAuth(ctx.githubToken));
      const blueprint = await hunter.generateBlueprint(String(args.repository), { mlEnhanced: Boolean(args.mlEnhanced) });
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
    this.enforceRateLimit(ctx, 'generate_blueprint');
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
    this.enforceRateLimit(ctx, 'analyze_repository');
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

  async getRateLimit(ctx: CloudCallContext) {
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
  }
}
