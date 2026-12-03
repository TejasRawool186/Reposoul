/**
 * REPOSOUL — Remote MCP HTTP Server (web runtime)
 *
 * Uses @modelcontextprotocol/sdk loaded from web/node_modules via
 * createRequire(). Stateless Streamable HTTP transport — one McpServer
 * instance per request.
 *
 * Authentication (Phase 3 — OAuth 2.1):
 *   - Requires `Authorization: Bearer <jwt>` issued by the REPOSOUL OAuth 2.1 server.
 *   - Validates RS256 signature (JWKS), issuer, audience, expiry, and revocation
 *     against `mcp_connections`.
 *   - Resolves `userId` from the JWT `sub` claim (Clerk user ID) — never `'anonymous'`.
 *   - Resolves `githubToken` per-user from Supabase `profiles` (encrypted) / Clerk OAuth
 *     — never shares `process.env.GITHUB_TOKEN`.
 *   - Enforces required OAuth scope per tool (`TOOL_REQUIRED_SCOPE`), returning
 *     HTTP 403 `insufficient_scope` with `WWW-Authenticate` when missing.
 *
 * Audit:
 *   Writes to Supabase `mcp_audit_logs` when configured.
 */

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { isSupabaseConfigured } from '@/lib/supabase';
import {
  getIssuerUrl,
  TokenValidationError,
  verifyAccessToken,
} from '@/lib/oauth/jwt';
import {
  getRequiredScopeForTool,
  hasRequiredScope,
  REMOTE_MCP_SCOPES,
} from '@/lib/oauth/scopes';
import {
  resolveUserGitHubToken,
  touchMcpConnection,
} from '@/lib/oauth/store';
import { logWarn, reportServerError } from '@/lib/logger';
import { CloudMcpHandlers, type AuditEntry, type CloudCallContext } from './cloud-handlers';
import { z } from 'zod';

// Load SDK from web/node_modules using __non_webpack_require__ in Webpack builds
// (falling back to createRequire in Turbopack/dev) so CJS require works everywhere.
declare const __non_webpack_require__: NodeRequire | undefined;

function resolveMcpSdkBase(): { sdkBase: string; anchor: string } {
  const candidates = [
    path.join(process.cwd(), 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'cjs'),
    path.join(process.cwd(), '..', 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'cjs'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'server', 'mcp.js'))) {
      return {
        sdkBase: dir,
        anchor:  path.join(path.resolve(dir, '..', '..', '..'), '__placeholder__.js'),
      };
    }
  }
  const fallbackRoot = path.join(process.cwd(), 'node_modules');
  return {
    sdkBase: path.join(fallbackRoot, '@modelcontextprotocol', 'sdk', 'dist', 'cjs'),
    anchor:  path.join(fallbackRoot, '__placeholder__.js'),
  };
}

const { sdkBase, anchor: webAnchor } = resolveMcpSdkBase();
const webRequire: NodeRequire =
  typeof __non_webpack_require__ === 'function'
    ? (__non_webpack_require__('module') as typeof import('module')).createRequire(webAnchor)
    : createRequire(webAnchor);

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

// ─── OAuth / Bearer Token Validation ──────────────────────────────────────────

function extractBearerToken(request: Request): string {
  const auth = request.headers.get('authorization') ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function buildWwwAuthenticateHeader(
  request: Request,
  opts: { error?: string; errorDescription?: string; scope?: string },
): string {
  const origin              = getIssuerUrl(request);
  const resourceMetadataUrl = `${origin}/.well-known/oauth-protected-resource`;
  const parts: string[]     = [
    'Bearer realm="reposoul"',
    `resource_metadata="${resourceMetadataUrl}"`,
  ];
  if (opts.error) parts.push(`error="${opts.error}"`);
  if (opts.errorDescription) {
    parts.push(`error_description="${opts.errorDescription.replace(/"/g, "'")}"`);
  }
  if (opts.scope) parts.push(`scope="${opts.scope}"`);
  return parts.join(', ');
}

function unauthorizedResponse(request: Request, message: string, errorCode?: string): Response {
  return new Response(
    JSON.stringify({
      error:             errorCode ?? 'unauthorized',
      error_description: message,
    }),
    {
      status:  401,
      headers: {
        'Content-Type':     'application/json',
        'WWW-Authenticate': buildWwwAuthenticateHeader(request, {
          error:            errorCode,
          errorDescription: errorCode ? message : undefined,
          scope:            REMOTE_MCP_SCOPES.join(' '),
        }),
      },
    },
  );
}

function insufficientScopeResponse(
  request: Request,
  toolName: string,
  requiredScope: string,
  rpcId: unknown,
): Response {
  const message = `Insufficient scope: tool "${toolName}" requires scope "${requiredScope}".`;
  return new Response(
    JSON.stringify({
      jsonrpc: '2.0',
      id:      rpcId ?? null,
      error: {
        code:    -32003,
        message,
        data: { required_scope: requiredScope, tool: toolName },
      },
    }),
    {
      status:  403,
      headers: {
        'Content-Type':     'application/json',
        'WWW-Authenticate': buildWwwAuthenticateHeader(request, {
          error:            'insufficient_scope',
          errorDescription: message,
          scope:            requiredScope,
        }),
      },
    },
  );
}

/**
 * Inspect pre-parsed JSON-RPC payload for `tools/call` requests so missing
 * scopes fail fast at the HTTP layer with 403 `WWW-Authenticate: insufficient_scope`
 * (allowing Kiro step-up re-authorization) before invoking any MCP handler.
 */
function checkBodyToolScopes(
  parsedBody: unknown,
  grantedScopes: readonly string[],
): { toolName: string; requiredScope: string; rpcId: unknown } | null {
  const messages = Array.isArray(parsedBody) ? parsedBody : [parsedBody];
  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') continue;
    const rpc = msg as Record<string, unknown>;
    if (rpc.method === 'tools/call') {
      const params   = (rpc.params ?? {}) as Record<string, unknown>;
      const toolName = typeof params.name === 'string' ? params.name : '';
      if (!toolName) continue;
      if (!hasRequiredScope(grantedScopes, toolName)) {
        return {
          toolName,
          requiredScope: getRequiredScopeForTool(toolName) ?? 'repos:read',
          rpcId:         rpc.id ?? null,
        };
      }
    }
  }
  return null;
}

// ─── Audit writer ─────────────────────────────────────────────────────────────

async function writeAuditLog(entry: AuditEntry): Promise<void> {
  if (!isSupabaseConfigured()) return;
  if (!entry.userId || entry.userId === 'anonymous') return;
  try {
    const { getSupabaseAdmin } = await import('@/lib/supabase');
    const db = getSupabaseAdmin();
    const { data: profile } = await db
      .from('profiles').select('id').eq('clerk_user_id', entry.userId).single();
    if (!profile) return;
    await db.from('mcp_audit_logs').insert({
      user_id:        profile.id,
      tool_name:      entry.toolName,
      arguments_hash: entry.argumentsHash,
      result_summary: entry.resultSummary,
      duration_ms:    entry.durationMs,
      created_at:     entry.timestamp,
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

  // ─── Phase 5: Cloud Workspace & Task-Reporting Tools ──────────────────────

  server.tool('list_workspaces',
    'List REPOSOUL workspaces owned by the authenticated user.',
    { repository: z.string().optional() },
    (args: any) => wrap('list_workspaces', () => handlers.listWorkspaces(ctx, args))(),
  );

  server.tool('get_workspace_status',
    'Get workspace metadata and recent task activity for an owned workspace.',
    { workspace_id: z.string().min(1) },
    (args: any) => wrap('get_workspace_status', () => handlers.getWorkspaceStatus(ctx, args))(),
  );

  server.tool('report_task_started',
    'Report that an agent task has started on a workspace.',
    {
      workspace_id: z.string().min(1),
      task_title:   z.string().min(1),
      task_id:      z.string().optional(),
    },
    (args: any) => wrap('report_task_started', () => handlers.reportTaskStarted(ctx, args))(),
  );

  server.tool('report_task_progress',
    'Stream a progress update for a running workspace task.',
    {
      workspace_id: z.string().min(1),
      message:      z.string().min(1),
      task_id:      z.string().optional(),
    },
    (args: any) => wrap('report_task_progress', () => handlers.reportTaskProgress(ctx, args))(),
  );

  server.tool('report_task_completed',
    'Report successful completion of a workspace task.',
    {
      workspace_id: z.string().min(1),
      summary:      z.string().min(1),
      task_id:      z.string().optional(),
    },
    (args: any) => wrap('report_task_completed', () => handlers.reportTaskCompleted(ctx, args))(),
  );

  server.tool('report_task_failed',
    'Report failure of a workspace task with reason.',
    {
      workspace_id: z.string().min(1),
      reason:       z.string().min(1),
      task_id:      z.string().optional(),
    },
    (args: any) => wrap('report_task_failed', () => handlers.reportTaskFailed(ctx, args))(),
  );

  server.tool('report_validation_result',
    'Record validation check results and publish to the workspace live feed.',
    {
      workspace_id: z.string().min(1),
      repository:   z.string().optional(),
      checks: z.array(z.object({
        name:   z.string(),
        pass:   z.boolean(),
        detail: z.string().optional(),
      })).optional(),
    },
    (args: any) => wrap('report_validation_result', () => handlers.reportValidationResult(ctx, args))(),
  );

  return server;
}

// ─── Main request handler ─────────────────────────────────────────────────────

export async function handleMcpRequest(request: Request, parsedBody?: unknown): Promise<Response> {
  const token = extractBearerToken(request);
  if (!token) {
    return unauthorizedResponse(request, 'Bearer access token required');
  }

  let verified;
  try {
    verified = await verifyAccessToken(token, request);
  } catch (err) {
    const msg = err instanceof TokenValidationError ? err.message : 'Invalid access token';
    logWarn('mcp.auth_rejected', { reason: msg });
    return unauthorizedResponse(request, msg, 'invalid_token');
  }

  // Enforce required OAuth scope for `tools/call`
  const scopeFailure = checkBodyToolScopes(parsedBody, verified.scopes);
  if (scopeFailure) {
    logWarn('mcp.insufficient_scope', {
      userId: verified.userId,
      tool: scopeFailure.toolName,
      requiredScope: scopeFailure.requiredScope,
    });
    writeAuditLog({
      userId:        verified.userId,
      toolName:      scopeFailure.toolName,
      argumentsHash: 'scope-denied',
      durationMs:    0,
      resultSummary: `denied:insufficient_scope(${scopeFailure.requiredScope})`,
      timestamp:     new Date().toISOString(),
    }).catch(() => {});
    return insufficientScopeResponse(
      request,
      scopeFailure.toolName,
      scopeFailure.requiredScope,
      scopeFailure.rpcId,
    );
  }

  // Resolve per-user GitHub token from Supabase profiles (encrypted) / Clerk OAuth
  const { profileId, githubToken } = await resolveUserGitHubToken(verified.userId);

  // Update connection last_used_at asynchronously
  touchMcpConnection(verified.connectionId).catch(() => {});

  const ctx: CloudCallContext = {
    userId:          verified.userId,
    profileId,
    githubToken,
    isAuthenticated: true,
    scopes:          verified.scopes,
    connectionId:    verified.connectionId,
  };

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,  // stateless — no session IDs
    enableJsonResponse:  true,
  });
  const mcpServer = buildMcpServer(ctx);
  try {
    await mcpServer.connect(transport);
    // Pass parsedBody so the transport doesn't try to re-read the already-consumed stream
    const response = await transport.handleRequest(
      request,
      parsedBody !== undefined ? { parsedBody } : undefined,
    );
    return response;
  } catch (err) {
    reportServerError('mcp.transport_error', err, { userId: verified.userId }).catch(() => {});
    throw err;
  } finally {
    await mcpServer.close().catch(() => {});
  }
}
