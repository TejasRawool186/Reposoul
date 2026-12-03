'use client';

import React, { useState } from 'react';
import { Cpu, Globe, Sparkles } from 'lucide-react';
import { CodeBlock } from './CodeBlock';
import { triggerHaptic } from '@/lib/haptics';

type FlowId = 'cloud' | 'kiro' | 'agent';

const FLOWS: Array<{
  id: FlowId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  summary: string;
  steps: string[];
  snippetLang: 'text' | 'json' | 'bash';
  snippetTitle: string;
  snippet: string;
}> = [
  {
    id: 'cloud',
    label: 'Cloud Web Workbench',
    Icon: Globe,
    summary:
      'Zero local installation required. Discover abandoned repos, run dependency autopsies, save candidates, and generate blueprints directly from your browser.',
    steps: [
      'Sign in with GitHub at /sign-in to create your private workspace profile.',
      'Open The Graveyard (/discover) and search in plain English.',
      'Click Autopsy on any tombstone to inspect health & dependency risks.',
      'Click Revive to generate and save an actionable Revival Blueprint.',
    ],
    snippetLang: 'text',
    snippetTitle: 'Cloud-Safe Endpoints',
    snippet:
      'POST /api/ai-search   -> Groq intent + 256-dim ranking\nGET  /api/analyze     -> Abandonment & revival score\nGET  /api/blueprint   -> Effort, risks & action checklist',
  },
  {
    id: 'kiro',
    label: 'Kiro IDE (Remote MCP)',
    Icon: Sparkles,
    summary:
      'Connect Kiro IDE in one click at /settings/integrations/kiro using OAuth 2.1 (PKCE + Dynamic Client Registration) and use all 15 cloud MCP tools inside chat.',
    steps: [
      'Open Control Room -> Integrations -> Kiro IDE (/settings/integrations/kiro).',
      'Click "Add REPOSOUL to Kiro" to launch Kiro with your remote MCP endpoint.',
      'Approve the requested OAuth scopes on /oauth/authorize.',
      'Ask Kiro to discover repos, generate blueprints, and report task progress back to your dashboard.',
    ],
    snippetLang: 'json',
    snippetTitle: 'Remote MCP Deep-Link Payload',
    snippet: JSON.stringify(
      {
        REPOSOUL: {
          url: 'https://reposoul.vercel.app/api/mcp',
          disabled: false,
          autoApprove: [],
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'agent',
    label: 'Optional Local Agent',
    Icon: Cpu,
    summary:
      'Run the Local Agent on your machine only when you want automated disk clones, chokidar file monitoring, Kiro window launching, and approved local build/test validation.',
    steps: [
      'Run `npx reposoul agent start --server https://reposoul.vercel.app` in your terminal.',
      'Enter the 6-character pairing code (valid 60 seconds) on /settings/devices.',
      'Device credentials encrypt automatically inside your OS Keychain (DPAPI / Keychain / secret-tool).',
      'Local git clones disable hooks (`core.hooksPath=/dev/null`) and stay confined inside WORKSPACE_DIR_ALLOWLIST.',
    ],
    snippetLang: 'bash',
    snippetTitle: 'Pair Workstation Local Agent',
    snippet:
      'npm run build\nnpx reposoul agent start --server https://reposoul.vercel.app',
  },
];

export function WorkflowTabs() {
  const [active, setActive] = useState<FlowId>('cloud');
  const current = FLOWS.find((f) => f.id === active) ?? FLOWS[0];

  return (
    <div className="my-5 rounded-xl border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap gap-2 mb-4">
        {FLOWS.map(({ id, label, Icon }) => {
          const isAct = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setActive(id);
              }}
              className={`tactile-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs border transition-colors ${
                isAct
                  ? 'border-primary bg-primary/15 text-primary font-semibold'
                  : 'border-border bg-elevated text-text-secondary hover:text-text-primary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <p className="text-sm text-text-secondary leading-relaxed mb-4">
        {current.summary}
      </p>

      <ol className="space-y-2 mb-4">
        {current.steps.map((step, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm text-text-primary">
            <span className="font-mono text-xs text-primary font-bold mt-0.5 shrink-0">
              0{i + 1}
            </span>
            <span className="text-text-secondary">{step}</span>
          </li>
        ))}
      </ol>

      <CodeBlock
        code={current.snippet}
        language={current.snippetLang}
        title={current.snippetTitle}
      />
    </div>
  );
}

