/**
 * GET /api/mcp/health
 *
 * Lightweight health check for the remote MCP endpoint.
 * Returns the server version, available tools, and GitHub API status.
 *
 * Used by:
 *   - Deployment health checks
 *   - The Kiro integration dashboard page (Phase 4)
 *   - Monitoring infrastructure (Phase 7)
 */

import { NextRequest, NextResponse } from 'next/server';
import { MCP_SERVER_INFO } from '@/lib/mcp-server-info';
import { getIssuerUrl } from '@/lib/oauth/jwt';
import { REMOTE_MCP_SCOPES } from '@/lib/oauth/scopes';
import { isRedisConfigured } from '@/lib/mcp/rate-limiter';
import { isSentryConfigured } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Tool names exposed by the remote MCP server */
const REMOTE_TOOLS = [
  'search_repositories',
  'search_repositories_semantic',
  'analyze_repository',
  'get_repository_health',
  'generate_blueprint',
  'get_revival_recommendations',
  'analyze_forks',
  'get_rate_limit',
  'list_workspaces',
  'get_workspace_status',
  'report_task_started',
  'report_task_progress',
  'report_task_completed',
  'report_task_failed',
  'report_validation_result',
] as const;

export async function GET(req: NextRequest) {
  // Check GitHub API reachability (use unauthenticated — just tests connectivity)
  let githubReachable = false;
  let githubRateLimit: { remaining: number; limit: number } | null = null;

  try {
    const token = process.env.GITHUB_TOKEN;
    const headers: Record<string, string> = {
      'Accept':     'application/vnd.github.v3+json',
      'User-Agent': 'REPOSOUL/2.0.0',
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch('https://api.github.com/rate_limit', {
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      githubReachable = true;
      const data = await res.json();
      githubRateLimit = {
        remaining: data.rate?.remaining ?? 0,
        limit:     data.rate?.limit     ?? 0,
      };
    }
  } catch {
    // GitHub unreachable — still return 200 with status info
  }

  const groqConfigured = !!process.env.GROQ_API_KEY;

  return NextResponse.json({
    status:    'ok',
    server:    MCP_SERVER_INFO,
    transport: 'streamable-http',
    tools:     REMOTE_TOOLS,
    toolCount: REMOTE_TOOLS.length,
    capabilities: {
      githubReachable,
      groqConfigured,
      supabaseConfigured: !!(
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
      ),
      redisConfigured:    isRedisConfigured(),
      sentryConfigured:   isSentryConfigured(),
      oauthEnabled:       true,
    },
    oauth: {
      issuer:                    getIssuerUrl(req),
      protectedResourceMetadata: `${getIssuerUrl(req)}/.well-known/oauth-protected-resource`,
      authorizationServer:       `${getIssuerUrl(req)}/.well-known/oauth-authorization-server`,
      jwksUri:                   `${getIssuerUrl(req)}/.well-known/jwks.json`,
      scopesSupported:           [...REMOTE_MCP_SCOPES],
    },
    github: githubRateLimit,
    timestamp: new Date().toISOString(),
  });
}
