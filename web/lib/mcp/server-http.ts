/**
 * REPOSOUL — Remote MCP HTTP Server (web runtime)
 *
 * Uses @modelcontextprotocol/sdk loaded from web/node_modules via
 * createRequire(). Stateless Streamable HTTP transport — one McpServer
 * instance per request.
 *
 * Authentication:
 *   Phase 2: GitHub token from Authorization: Bearer or x-github-token header.
 *   Phase 3: JWT from OAuth authorization server (validate + extract userId).
 *
 * Audit:
 *   Writes to Supabase mcp_audit_logs when configured.
 *   Anonymous calls (no userId) are not audited.
 */

import path from 'path';
import { createRequire } from 'module';
import crypto from 'crypto';
import { isSupabaseConfigured } from '@/lib/supabase';
import { CloudMcpHandlers, type AuditEntry, type CloudCallContext } from './cloud-handlers';
import { z } from 'zod';

// Load SDK from web/node_modules using createRequire so CJS require works
const webNodeModules = path.join(process.cwd(), 'node_modules');
const webRequire     = createRequire(path.join(webNodeModules, '__placeholder__.js'));

// Use the full resolved path — not a subpath import — to avoid double-resolution
const sdkBase = path.join(webNodeModules, '@modelcontextprotocol', 'sdk', 'dist', 'cjs');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { McpServer }  = webRequire(path.join(sdkBase, 'server', 'mcp.js')) as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { WebStandardStreamableHTTPServerTransport } =
  webRequire(path.join(sdkBase, 'server', 'webStandardStreamableHttp.js')) as any;

export const MCP_SERVER_INFO = {
  name:        'reposoul',
  version:     '2.0.0',
  description: 'REPOSOUL — Open Source Resurrection Workbench. ' +
               'Discover abandoned repositories, analyze their condition, ' +
               'and generate revival blueprints.',
};

// ─── Token / context resolution ──────────────────────────────────────────────

function extractToken(request: Request): string {
  const auth = request.headers.get('authorization') ?? '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return request.headers.get('x-github-token') ?? '';
}

function resolveContext(request: Request): CloudCallContext {
  const token = extractToken(request);
  return {
    userId:          'anonymous',   // Phase 3: resolve from JWT sub
    profileId:       null,          // Phase 3: lookup from Supabase
    githubToken:     token || (process.env.GITHUB_TOKEN ?? ''),
    isAuthenticated: token.length > 0,
  };
}

// ─── Audit writer ─────────────────────────────────────────────────────────────

async function writeAuditLog(entry: AuditEntry): Promise<void> {
  if (!isSupabaseConfigured()) return;
  if (entry.userId === 'anonymous') return;  // Phase 3: real userId replaces this
  try {
    const { getSupabaseAdmin } = await import('@/lib/supabase');
    const db = getSupabaseAdmin();
    const { data: profile } = await db
      .from('profiles').select('id').eq('clerk_user_id', entry.userId).single();
    if (!profile) return;
    await db.from('mcp_audit_logs').insert({
      user_id: profile.id, tool_name: entry.toolName,
      arguments_hash: entry.argumentsHash, result_summary: entry.resultSummary,
      duration_ms: entry.durationMs, created_at: entry.timestamp,
    });
  } catch { /* audit failure must not surface to users */ }
}

// ─── McpServer builder ────────────────────────────────────────────────────────

function buildMcpServer(ctx: CloudCallContext) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const server   = new McpServer(MCP_SERVER_INFO) as any;
  const handlers = new CloudMcpHandlers(writeAuditLog);

  const wrap = (name: string, fn: () => Promise<unknown>) => async () => {
    const result = await fn();
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] };
  };

  server.tool('search_repositories',
    'Search GitHub for abandoned open-source repositories.',
    {
      language:     z.string().optional(), minStars: z.number().int().min(0).optional(),
      maxStars:     z.number().int().min(0).optional(), pushedBefore: z.string().optional(),
      pushedAfter:  z.string().optional(), limit: z.number().int().min(1).max(30).optional().default(10),
    },
    (args: any) => wrap('search_repositories', () => handlers.searchRepositories(ctx, args))(),
  );

  server.tool('search_repositories_semantic',
    'Search abandoned repositories using natural language. AI-powered query understanding.',
    {
      query:      z.string().min(1),
      maxResults: z.number().int().min(1).max(24).optional().default(12),
      analyzeAll: z.boolean().optional().default(false),
    },
    (args: any) => wrap('search_repositories_semantic', () => handlers.searchRepositoriesSemantic(ctx, args))(),
  );

  server.tool('analyze_repository',
    'Analyze a GitHub repository: abandonment score, revival potential, dependency health, recommendations.',
    { repository: z.string(), mlEnhanced: z.boolean().optional().default(false) },
    (args: any) => wrap('analyze_repository', () => handlers.analyzeRepository(ctx, args))(),
  );

  server.tool('get_repository_health',
    'Get a health summary: dependency health, community engagement, technical complexity.',
    { repository: z.string() },
    (args: any) => wrap('get_repository_health', () => handlers.getRepositoryHealth(ctx, args))(),
  );

  server.tool('generate_blueprint',
    'Generate a structured revival blueprint with recommendation, effort estimate, risk register, and action items.',
    {
      repository: z.string(), mlEnhanced: z.boolean().optional().default(false),
      format: z.enum(['json', 'markdown', 'text']).optional().default('json'),
    },
    (args: any) => wrap('generate_blueprint', () => handlers.generateBlueprint(ctx, args))(),
  );

  server.tool('get_revival_recommendations',
    'Get top revival recommendations and action items. Faster than generate_blueprint.',
    { repository: z.string() },
    (args: any) => wrap('get_revival_recommendations', () => handlers.getRevivalRecommendations(ctx, args))(),
  );

  server.tool('analyze_forks',
    'Analyze the fork ecosystem to find active continuations of an abandoned repository.',
    { repository: z.string(), maxForks: z.number().int().min(1).max(50).optional().default(15) },
    (args: any) => wrap('analyze_forks', () => handlers.analyzeForks(ctx, args))(),
  );

  server.tool('get_rate_limit',
    'Check current GitHub API rate limit and REPOSOUL per-user rate limits.',
    {},
    () => wrap('get_rate_limit', () => handlers.getRateLimit(ctx))(),
  );

  return server;
}

// ─── Main request handler ─────────────────────────────────────────────────────

export async function handleMcpRequest(request: Request, parsedBody?: unknown): Promise<Response> {
  const ctx       = resolveContext(request);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,  // stateless — no session IDs
    enableJsonResponse:  true,
  });
  const mcpServer = buildMcpServer(ctx);
  await mcpServer.connect(transport);
  // Pass parsedBody so the transport doesn't try to re-read the already-consumed stream
  const response = await transport.handleRequest(request, parsedBody !== undefined ? { parsedBody } : undefined);
  await mcpServer.close();
  return response;
}
