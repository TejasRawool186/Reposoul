/**
 * REPOSOUL — OAuth 2.1 Scopes & Tool Authorization Map
 *
 * Canonical scope definitions from PRODUCTION.md §7 and
 * docs/architecture/MCP_CAPABILITY_MATRIX.md §6.
 */

export const OAUTH_SCOPES = [
  'repos:read',
  'analysis:run',
  'blueprints:generate',
  'repos:write',
  'workspaces:read',
  'tasks:execute',
  'validation:run',
] as const;

export type OAuthScope = (typeof OAUTH_SCOPES)[number];

/** Scopes actively exercised by the remote MCP server */
export const REMOTE_MCP_SCOPES: readonly OAuthScope[] = [
  'repos:read',
  'analysis:run',
  'blueprints:generate',
  'workspaces:read',
  'tasks:execute',
  'validation:run',
];

export const SCOPE_DESCRIPTIONS: Record<OAuthScope, { label: string; description: string }> = {
  'repos:read': {
    label:       'Read & Search Repositories',
    description: 'Search abandoned GitHub repositories, inspect health summaries, and check API rate limits.',
  },
  'analysis:run': {
    label:       'Run Repository & Fork Analysis',
    description: 'Analyze abandonment scores, dependencies, fork ecosystems, and revival recommendations.',
  },
  'blueprints:generate': {
    label:       'Generate Revival Blueprints',
    description: 'Generate structured revival blueprints, risk registers, and prioritized action plans.',
  },
  'repos:write': {
    label:       'Save Repositories',
    description: 'Save and organize repositories in your REPOSOUL Preserved Souls list.',
  },
  'workspaces:read': {
    label:       'Read Workspaces',
    description: 'List your REPOSOUL workspaces and read workspace metadata.',
  },
  'tasks:execute': {
    label:       'Report Task Progress',
    description: 'Report task started, progress, completed, and failed events to your dashboard.',
  },
  'validation:run': {
    label:       'Run & Report Validation',
    description: 'Report validation check results for a workspace.',
  },
};

/**
 * Required OAuth scope for each MCP tool (PRODUCTION.md §7 + MCP_CAPABILITY_MATRIX §6).
 */
export const TOOL_REQUIRED_SCOPE: Record<string, OAuthScope> = {
  // Phase 2/3 remote MCP tools
  search_repositories:          'repos:read',
  search_repositories_semantic: 'repos:read',
  get_repository_health:        'repos:read',
  get_rate_limit:               'repos:read',
  analyze_repository:           'analysis:run',
  analyze_forks:                'analysis:run',
  get_revival_recommendations:  'analysis:run',
  generate_blueprint:           'blueprints:generate',

  // Phase 5/6 tools (enforced in advance so scope policy is unified)
  save_repository:              'repos:write',
  list_saved_repositories:      'repos:read',
  get_search_history:           'repos:read',
  list_workspaces:              'workspaces:read',
  get_workspace_status:         'workspaces:read',
  report_task_started:          'tasks:execute',
  report_task_progress:         'tasks:execute',
  report_task_completed:        'tasks:execute',
  report_task_failed:           'tasks:execute',
  report_validation_result:     'validation:run',
  validate_workspace:           'validation:run',
};

const VALID_SCOPE_SET = new Set<string>(OAUTH_SCOPES);

/**
 * Parse and filter a space-delimited scope string to valid REPOSOUL scopes.
 * Unknown/OIDC boilerplate scopes (e.g. "openid", "profile") are ignored rather than
 * granting unexpected access; if nothing valid was requested, defaults to REMOTE_MCP_SCOPES.
 */
export function parseRequestedScopes(rawScope?: string | null): OAuthScope[] {
  if (!rawScope || !rawScope.trim()) {
    return [...REMOTE_MCP_SCOPES];
  }
  const parsed = rawScope
    .trim()
    .split(/\s+/)
    .filter((s): s is OAuthScope => VALID_SCOPE_SET.has(s));

  const unique = Array.from(new Set(parsed));
  return unique.length > 0 ? unique : [...REMOTE_MCP_SCOPES];
}

/**
 * Strict scope parser for authorization enforcement: preserves exact requested scopes
 * and rejects unknown scopes if strict validation is needed.
 */
export function parseStrictScopes(rawScope: string): { valid: OAuthScope[]; invalid: string[] } {
  const parts = rawScope.trim().split(/\s+/).filter(Boolean);
  const valid: OAuthScope[] = [];
  const invalid: string[] = [];
  for (const p of parts) {
    if (VALID_SCOPE_SET.has(p)) {
      if (!valid.includes(p as OAuthScope)) valid.push(p as OAuthScope);
    } else {
      invalid.push(p);
    }
  }
  return { valid, invalid };
}

export function getRequiredScopeForTool(toolName: string): OAuthScope | undefined {
  return TOOL_REQUIRED_SCOPE[toolName];
}

export function hasRequiredScope(grantedScopes: readonly string[], toolName: string): boolean {
  const required = getRequiredScopeForTool(toolName);
  if (!required) return false; // deny-by-default for unregistered tools
  return grantedScopes.includes(required);
}

