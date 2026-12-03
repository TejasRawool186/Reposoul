'use client';

import React, { useState } from 'react';
import { Check, Copy, Filter } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface McpToolDoc {
  name: string;
  scope: string;
  rateLimit: string;
  description: string;
  prompt: string;
}

const SCOPES = [
  'all',
  'repos:read',
  'analysis:run',
  'blueprints:generate',
  'workspaces:read',
  'tasks:execute',
  'validation:run',
] as const;

const REMOTE_TOOLS: McpToolDoc[] = [
  {
    name: 'search_repositories',
    scope: 'repos:read',
    rateLimit: '60 / hr',
    description: 'Structured GitHub repository search filtered by language, star counts, and inactivity date.',
    prompt: 'Search TypeScript repositories abandoned since 2023 with at least 500 stars using search_repositories.',
  },
  {
    name: 'search_repositories_semantic',
    scope: 'repos:read',
    rateLimit: '30 / hr',
    description: 'Natural-language discovery combining Groq intent parsing with deterministic 256-dim embeddings.',
    prompt: 'Use search_repositories_semantic to find abandoned Python CLI task runners.',
  },
  {
    name: 'get_repository_health',
    scope: 'repos:read',
    rateLimit: '20 / hr',
    description: 'Quick diagnostic summary covering dependency health, community traction, and complexity.',
    prompt: 'Check get_repository_health for expressjs/express.',
  },
  {
    name: 'get_rate_limit',
    scope: 'repos:read',
    rateLimit: 'Unlimited',
    description: 'Returns your current GitHub REST quota and REPOSOUL per-user MCP sliding-window limits.',
    prompt: 'Check my current GitHub and REPOSOUL rate limits with get_rate_limit.',
  },
  {
    name: 'analyze_repository',
    scope: 'analysis:run',
    rateLimit: '20 / hr',
    description: 'Full multi-signal autopsy: abandonment score, revival potential, issue responsiveness, and dependency risks.',
    prompt: 'Run analyze_repository on sveltejs/sapper and explain why it stalled.',
  },
  {
    name: 'analyze_forks',
    scope: 'analysis:run',
    rateLimit: '20 / hr',
    description: 'Inspects repository forks to locate active community continuations.',
    prompt: 'Use analyze_forks on railware/upterm to see if any fork is actively maintained.',
  },
  {
    name: 'get_revival_recommendations',
    scope: 'analysis:run',
    rateLimit: '10 / hr',
    description: 'Fast prioritized action items and quick-win recommendations without generating a full blueprint.',
    prompt: 'Fetch get_revival_recommendations for this repo before opening issues.',
  },
  {
    name: 'generate_blueprint',
    scope: 'blueprints:generate',
    rateLimit: '10 / hr',
    description: 'Produces a complete revival blueprint with recommendation, effort estimate, risk register, and action items.',
    prompt: 'Generate a JSON revival blueprint for sveltejs/sapper using generate_blueprint.',
  },
  {
    name: 'list_workspaces',
    scope: 'workspaces:read',
    rateLimit: '100 / hr',
    description: 'Lists REPOSOUL workspaces owned by your authenticated user account.',
    prompt: 'List all of my active REPOSOUL workspaces with list_workspaces.',
  },
  {
    name: 'get_workspace_status',
    scope: 'workspaces:read',
    rateLimit: '100 / hr',
    description: 'Fetches workspace metadata and recent task telemetry for an owned workspace ID.',
    prompt: 'Inspect status and recent task logs for workspace <workspace_id>.',
  },
  {
    name: 'report_task_started',
    scope: 'tasks:execute',
    rateLimit: '100 / hr',
    description: 'Records task start in Supabase `tasks` and broadcasts to the dashboard Live Feed.',
    prompt: 'Call report_task_started on workspace <workspace_id> before migrating dependencies.',
  },
  {
    name: 'report_task_progress',
    scope: 'tasks:execute',
    rateLimit: '100 / hr',
    description: 'Streams real-time task progress messages to the Resurrection Chamber dashboard.',
    prompt: 'Stream progress updates with report_task_progress as each module upgrades.',
  },
  {
    name: 'report_task_completed',
    scope: 'tasks:execute',
    rateLimit: '100 / hr',
    description: 'Marks a workspace revival task completed in the durable cloud feed.',
    prompt: 'Mark the migration task finished with report_task_completed.',
  },
  {
    name: 'report_task_failed',
    scope: 'tasks:execute',
    rateLimit: '100 / hr',
    description: 'Records a task failure reason so the dashboard reflects blockers cleanly.',
    prompt: 'Report the failing test blocker using report_task_failed.',
  },
  {
    name: 'report_validation_result',
    scope: 'validation:run',
    rateLimit: '100 / hr',
    description: 'Persists build/test/lint check results for release readiness.',
    prompt: 'Record passing build and vitest checks using report_validation_result.',
  },
];

export function McpToolExplorer() {
  const [scope, setScope] = useState<(typeof SCOPES)[number]>('all');
  const [copiedTool, setCopiedTool] = useState<string | null>(null);

  const visible =
    scope === 'all'
      ? REMOTE_TOOLS
      : REMOTE_TOOLS.filter((t) => t.scope === scope);

  async function copyPrompt(name: string, prompt: string) {
    try {
      await navigator.clipboard.writeText(prompt);
      triggerHaptic('success');
      setCopiedTool(name);
      setTimeout(() => setCopiedTool(null), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <div className="my-5 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-text-muted">
          <Filter className="w-3.5 h-3.5 text-primary" aria-hidden />
          Interactive Scope Explorer ({visible.length} of 15 tools)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SCOPES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setScope(s);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                scope === s
                  ? 'border-primary bg-primary/15 text-primary font-semibold'
                  : 'border-border bg-elevated text-text-secondary hover:text-text-primary'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visible.map((tool) => (
          <div
            key={tool.name}
            className="rounded-lg border border-border bg-elevated/70 p-3.5 flex flex-col justify-between gap-2.5"
          >
            <div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <code className="text-xs font-mono font-semibold text-text-primary">
                  {tool.name}
                </code>
                <div className="flex items-center gap-1.5 text-[10px] font-mono">
                  <span className="px-1.5 py-0.5 rounded bg-surface border border-border text-[#FFB52E]">
                    {tool.scope}
                  </span>
                  <span className="text-text-muted">{tool.rateLimit}</span>
                </div>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed mt-1.5">
                {tool.description}
              </p>
            </div>

            <button
              type="button"
              onClick={() => copyPrompt(tool.name, tool.prompt)}
              className="self-start inline-flex items-center gap-1.5 text-[11px] font-mono text-primary hover:underline"
            >
              {copiedTool === tool.name ? (
                <>
                  <Check className="w-3 h-3 text-success" aria-hidden />
                  <span className="text-success">Prompt copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden />
                  <span>Copy sample Kiro prompt</span>
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

