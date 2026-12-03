/**
 * REPOSOUL — One-Click Kiro Installation Link Generator (Phase 4)
 *
 * Generates official Kiro MCP install URLs (`https://kiro.dev/launch/mcp/add`
 * and `kiro://kiro.mcp/add`) without ever embedding user tokens, refresh
 * tokens, or secrets in the URL.
 */

export const KIRO_WEB_INSTALL_BASE = 'https://kiro.dev/launch/mcp/add';
export const KIRO_DEEP_LINK_BASE   = 'kiro://kiro.mcp/add';
export const DEFAULT_KIRO_SERVER_NAME = 'REPOSOUL';

export interface KiroMcpConfig {
  url:         string;
  disabled:    boolean;
  autoApprove: string[];
}

export interface KiroInstallLinks {
  serverName:  string;
  mcpServerUrl: string;
  config:      KiroMcpConfig;
  installUrl:  string;
  deepLinkUrl: string;
}

export interface RemoteToolDescriptor {
  name:          string;
  description:   string;
  requiredScope:
    | 'repos:read'
    | 'analysis:run'
    | 'blueprints:generate'
    | 'workspaces:read'
    | 'tasks:execute'
    | 'validation:run';
  category:      string;
}

export const REMOTE_MCP_TOOLS: readonly RemoteToolDescriptor[] = [
  {
    name:          'search_repositories',
    description:   'Search GitHub for abandoned open-source repositories.',
    requiredScope: 'repos:read',
    category:      'Discovery',
  },
  {
    name:          'search_repositories_semantic',
    description:   'Natural-language AI search for abandoned repositories.',
    requiredScope: 'repos:read',
    category:      'Discovery (AI)',
  },
  {
    name:          'get_repository_health',
    description:   'Dependency health, community engagement, and complexity summary.',
    requiredScope: 'repos:read',
    category:      'Investigation',
  },
  {
    name:          'get_rate_limit',
    description:   'Check GitHub API and per-user REPOSOUL rate limits.',
    requiredScope: 'repos:read',
    category:      'Utility',
  },
  {
    name:          'analyze_repository',
    description:   'Deep abandonment score, revival potential, and dependency audit.',
    requiredScope: 'analysis:run',
    category:      'Analysis',
  },
  {
    name:          'analyze_forks',
    description:   'Find active community forks continuing an abandoned project.',
    requiredScope: 'analysis:run',
    category:      'Analysis',
  },
  {
    name:          'get_revival_recommendations',
    description:   'Top prioritized revival actions and risk summary.',
    requiredScope: 'analysis:run',
    category:      'Blueprint',
  },
  {
    name:          'generate_blueprint',
    description:   'Full revival blueprint with effort estimate and risk register.',
    requiredScope: 'blueprints:generate',
    category:      'Blueprint',
  },
  {
    name:          'list_workspaces',
    description:   'List your REPOSOUL workspaces scoped to your account.',
    requiredScope: 'workspaces:read',
    category:      'Workspaces',
  },
  {
    name:          'get_workspace_status',
    description:   'Inspect workspace metadata and recent task activity.',
    requiredScope: 'workspaces:read',
    category:      'Workspaces',
  },
  {
    name:          'report_task_started',
    description:   'Report that an agent task has started on a workspace.',
    requiredScope: 'tasks:execute',
    category:      'Tasks',
  },
  {
    name:          'report_task_progress',
    description:   'Stream a progress update for a running workspace task.',
    requiredScope: 'tasks:execute',
    category:      'Tasks',
  },
  {
    name:          'report_task_completed',
    description:   'Report successful completion of a workspace task.',
    requiredScope: 'tasks:execute',
    category:      'Tasks',
  },
  {
    name:          'report_task_failed',
    description:   'Report failure of a workspace task with reason.',
    requiredScope: 'tasks:execute',
    category:      'Tasks',
  },
  {
    name:          'report_validation_result',
    description:   'Record validation checks and publish result to the workspace.',
    requiredScope: 'validation:run',
    category:      'Validation',
  },
] as const;

const CREDENTIAL_PATTERNS: readonly RegExp[] = [
  /ghp_[A-Za-z0-9_]+/,
  /gho_[A-Za-z0-9_]+/,
  /github_pat_[A-Za-z0-9_]+/,
  /rs_rt_[A-Za-z0-9_-]+/,
  /rs_code_[A-Za-z0-9_-]+/,
  /sk_(?:test|live)_[A-Za-z0-9]+/,
  /sb_secret_[A-Za-z0-9_-]+/,
  /bearer\s+[A-Za-z0-9._-]+/i,
  /authorization/i,
  /refresh_token/i,
  /access_token/i,
  /client_secret/i,
];

/**
 * Resolve the public remote MCP endpoint URL (never includes credentials).
 */
export function resolvePublicMcpUrl(origin?: string): string {
  const configured =
    process.env.NEXT_PUBLIC_MCP_SERVER_URL ||
    process.env.MCP_SERVER_URL ||
    '';

  if (configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }

  const base = (origin || 'http://localhost:3000').replace(/\/+$/, '');
  return `${base}/api/mcp`;
}

/**
 * Assert that a generated URL or JSON config contains zero credentials.
 */
export function assertNoCredentialsInInstallUrl(value: string): void {
  const decoded = decodeURIComponent(value);
  for (const pattern of CREDENTIAL_PATTERNS) {
    if (pattern.test(value) || pattern.test(decoded)) {
      throw new Error('Security violation: credentials must never appear in Kiro install URL');
    }
  }
}

/**
 * Build a sanitized, credential-free Kiro MCP server config object.
 */
export function buildKiroMcpConfig(mcpServerUrl: string): KiroMcpConfig {
  let parsed: URL;
  try {
    parsed = new URL(mcpServerUrl);
  } catch {
    throw new Error(`Invalid MCP server URL: ${mcpServerUrl}`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported MCP URL protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Security violation: MCP server URL must not include basic auth credentials');
  }
  if (parsed.search || parsed.hash) {
    throw new Error('Security violation: MCP server URL must not contain query parameters or fragments');
  }

  const cleanUrl = `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  assertNoCredentialsInInstallUrl(cleanUrl);

  return {
    url:         cleanUrl,
    disabled:    false,
    autoApprove: [],
  };
}

/**
 * Generate both the official `https://kiro.dev/launch/mcp/add` URL and the
 * `kiro://kiro.mcp/add` deep link for one-click Kiro installation.
 */
export function buildKiroInstallLinks(options: {
  mcpServerUrl: string;
  serverName?:  string;
}): KiroInstallLinks {
  const rawName    = (options.serverName || DEFAULT_KIRO_SERVER_NAME).trim();
  const serverName = rawName.replace(/[^A-Za-z0-9_-]/g, '') || DEFAULT_KIRO_SERVER_NAME;
  const config     = buildKiroMcpConfig(options.mcpServerUrl);

  const encodedName   = encodeURIComponent(serverName);
  const encodedConfig = encodeURIComponent(JSON.stringify(config));

  const installUrl  = `${KIRO_WEB_INSTALL_BASE}?name=${encodedName}&config=${encodedConfig}`;
  const deepLinkUrl = `${KIRO_DEEP_LINK_BASE}?name=${encodedName}&config=${encodedConfig}`;

  assertNoCredentialsInInstallUrl(installUrl);
  assertNoCredentialsInInstallUrl(deepLinkUrl);

  return {
    serverName,
    mcpServerUrl: config.url,
    config,
    installUrl,
    deepLinkUrl,
  };
}

