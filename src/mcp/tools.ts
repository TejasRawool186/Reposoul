import { McpTool } from '../types';

/**
 * All REPOSOUL MCP tool definitions.
 * These are advertised to Kiro IDE on the initialize handshake.
 */
export const REPOSOUL_TOOLS: McpTool[] = [
  {
    name: 'search_repositories',
    description:
      'Search GitHub for abandoned open-source repositories. Returns a list of repositories matching the given filters, ordered by relevance.',
    inputSchema: {
      type: 'object',
      properties: {
        language: {
          type: 'string',
          description: 'Primary programming language (e.g. "typescript", "python", "rust")',
        },
        minStars: {
          type: 'integer',
          description: 'Minimum number of GitHub stars',
          default: 50,
          minimum: 0,
        },
        maxStars: {
          type: 'integer',
          description: 'Maximum number of GitHub stars',
          minimum: 0,
        },
        pushedBefore: {
          type: 'string',
          description: 'Only include repositories last pushed before this date (YYYY-MM-DD)',
        },
        pushedAfter: {
          type: 'string',
          description: 'Only include repositories last pushed after this date (YYYY-MM-DD)',
        },
        limit: {
          type: 'integer',
          description: 'Maximum number of results to return (1–30)',
          default: 10,
          minimum: 1,
          maximum: 30,
        },
      },
    },
  },

  {
    name: 'analyze_repository',
    description:
      'Analyze a specific GitHub repository and return abandonment score, revival potential, community engagement, dependency health, and actionable recommendations.',
    inputSchema: {
      type: 'object',
      properties: {
        repository: {
          type: 'string',
          description: 'Repository in owner/name format (e.g. "facebook/create-react-app")',
        },
        mlEnhanced: {
          type: 'boolean',
          description: 'Use ML-enhanced scoring if trained models are available',
          default: false,
        },
      },
      required: ['repository'],
    },
  },

  {
    name: 'generate_blueprint',
    description:
      'Generate a structured revival blueprint for a repository. The blueprint includes a recommendation (revive/fork/archive/monitor), effort estimate, risk register, prioritised action items, and dependency upgrade plan.',
    inputSchema: {
      type: 'object',
      properties: {
        repository: {
          type: 'string',
          description: 'Repository in owner/name format (e.g. "owner/repo")',
        },
        mlEnhanced: {
          type: 'boolean',
          description: 'Use ML-enhanced scoring for the blueprint',
          default: false,
        },
        format: {
          type: 'string',
          description: 'Output format: "json" (default), "markdown", or "text"',
          default: 'json',
          enum: ['json', 'markdown', 'text'],
        },
      },
      required: ['repository'],
    },
  },

  {
    name: 'analyze_forks',
    description:
      'Analyze the fork ecosystem of an abandoned repository to identify active forks, divergence from the original, and community continuations worth monitoring.',
    inputSchema: {
      type: 'object',
      properties: {
        repository: {
          type: 'string',
          description: 'Repository in owner/name format',
        },
        maxForks: {
          type: 'integer',
          description: 'Maximum number of forks to analyse',
          default: 15,
          minimum: 1,
          maximum: 50,
        },
      },
      required: ['repository'],
    },
  },

  {
    name: 'get_rate_limit',
    description:
      'Check the current GitHub API rate limit status. Useful before running bulk analysis to ensure sufficient quota remains.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },

  // ─── Phase 6: Workspace Activity tools ─────────────────────────────────────

  {
    name: 'list_workspaces',
    description:
      'List all REPOSOUL workspaces registered on this machine. Returns workspace ids, repository names, paths, status, clone/blueprint flags, and last-accessed timestamps.',
    inputSchema: {
      type: 'object',
      properties: {
        repository: {
          type: 'string',
          description: 'Filter by repository in owner/repo format (optional)',
        },
        status: {
          type: 'string',
          description: 'Filter by status: "ready", "cloning", "error", or "missing" (optional)',
          enum: ['ready', 'cloning', 'error', 'missing'],
        },
      },
    },
  },

  {
    name: 'get_workspace_status',
    description:
      'Get the current git + filesystem status of a workspace: branch, HEAD commit, number of uncommitted changes, and status lines. Also reconciles the workspace path.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: {
          type: 'string',
          description: 'Workspace UUID from list_workspaces',
        },
        repository: {
          type: 'string',
          description: 'Alternative to workspace_id: owner/repo format. Uses the most-recently-accessed workspace for that repo.',
        },
      },
    },
  },

  {
    name: 'report_task_started',
    description:
      'Report that a revival task has started in the workspace. Publishes a workspace event visible in the REPOSOUL dashboard. Use when beginning work on a blueprint action item.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: {
          type: 'string',
          description: 'Workspace UUID',
        },
        task_id: {
          type: 'string',
          description: 'Action item id from the revival blueprint (e.g. "action-1")',
        },
        task_title: {
          type: 'string',
          description: 'Human-readable title of the task being started',
        },
      },
      required: ['workspace_id', 'task_title'],
    },
  },

  {
    name: 'report_task_progress',
    description:
      'Report progress on an in-progress revival task. Publishes a workspace event with the current status message.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: {
          type: 'string',
          description: 'Workspace UUID',
        },
        task_id: {
          type: 'string',
          description: 'Action item id from the revival blueprint',
        },
        message: {
          type: 'string',
          description: 'Progress message describing current work (e.g. "Updated 12 of 24 dependencies")',
        },
      },
      required: ['workspace_id', 'message'],
    },
  },

  {
    name: 'report_task_completed',
    description:
      'Report that a revival task has been completed successfully. Publishes a workspace event and updates task status in the event log.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: {
          type: 'string',
          description: 'Workspace UUID',
        },
        task_id: {
          type: 'string',
          description: 'Action item id from the revival blueprint',
        },
        summary: {
          type: 'string',
          description: 'Brief summary of what was accomplished',
        },
      },
      required: ['workspace_id', 'summary'],
    },
  },

  {
    name: 'report_task_failed',
    description:
      'Report that a revival task failed or was blocked. Publishes a workspace event with the error details.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: {
          type: 'string',
          description: 'Workspace UUID',
        },
        task_id: {
          type: 'string',
          description: 'Action item id from the revival blueprint',
        },
        reason: {
          type: 'string',
          description: 'Description of the failure or blocker',
        },
      },
      required: ['workspace_id', 'reason'],
    },
  },

  {
    name: 'report_validation_result',
    description:
      'Report the result of a validation run on the workspace. Publishes a workspace event and returns a pass/fail summary with individual check results.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: {
          type: 'string',
          description: 'Workspace UUID',
        },
        repository: {
          type: 'string',
          description: 'Repository in owner/repo format (used to fetch live analysis data)',
        },
        checks: {
          type: 'array',
          description: 'Optional pre-computed check results (array of {name, pass, detail?}) to report without re-fetching',
          items: { type: 'object' },
        },
      },
      required: ['workspace_id'],
    },
  },
];

/** Look up a tool by name */
export function findTool(name: string): McpTool | undefined {
  return REPOSOUL_TOOLS.find(t => t.name === name);
}
