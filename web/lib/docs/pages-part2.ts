import type { DocPage } from './types';

export const DOC_PAGES_PART2: DocPage[] = [
  {
    slug: 'features',
    order: 5,
    category: 'Reference',
    title: 'Features & Capabilities',
    badge: '15 MCP Tools',
    readTime: '10 min read',
    description:
      'Deep technical breakdown of every product engine—inputs, outputs, dependencies, fallbacks, and an interactive explorer of all 15 Cloud MCP tools.',
    sections: [
      {
        id: 'discovery-engine',
        title: 'Natural-Language Discovery Engine (`/discover` & `/api/search`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Converts developer problem statements into targeted GitHub queries and ranks repositories by combining abandonment authenticity with revival feasibility.',
          },
          {
            kind: 'table',
            headers: ['Dimension', 'Specification'],
            rows: [
              ['Inputs', 'Natural-language query (`query`), optional language/min-star/age filters, optional authenticated user GitHub token.'],
              ['Outputs', 'Ranked repository list (`TombstoneCard[]`) with `abandonmentScore`, `revivalScore`, `causeOfDeath`, match rationale, and scan telemetry (`Groq AI + Embeddings` or `Deterministic`).'],
              ['Dependencies', 'GitHub REST API (`GITHUB_TOKEN` boosts 60 -> 5,000 req/hr). Optional `GROQ_API_KEY` for intent expansion and semantic scoring.'],
              ['Limitations', 'Public GitHub search caps each query pass cleanly to stay responsive within serverless timeouts; deterministic fallback takes over automatically if Groq is unconfigured or rate-limited.'],
            ],
          },
        ],
      },
      {
        id: 'autopsy-engine',
        title: 'Forensic Autopsy Engine (`/investigate/[owner]/[repo]` & `/api/analyze`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Performs a structural health audit on any specific `owner/repo` target by reading live metadata, commit cadence, issue/PR ratios, license availability, and dependency manifests.',
          },
          {
            kind: 'table',
            headers: ['Dimension', 'Specification'],
            rows: [
              ['Inputs', '`repo` (`owner/repo` string or full GitHub URL).'],
              ['Outputs', 'Health breakdown (`healthScore`, `abandonmentScore`, `revivalScore`), Cause of Death verdict, bus factor estimate, fork ecosystem summary, and top blockers.'],
              ['Limitations', 'Private repositories require an authenticated token with `repo` read access configured by the operator.'],
            ],
          },
        ],
      },
      {
        id: 'blueprint-engine',
        title: 'Revival Blueprint Generator (`/blueprint/[owner]/[repo]` & `/api/blueprint`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Synthesizes a structured engineering resurrection plan from autopsy telemetry and manifest inspection—mapping deprecated toolchains to modern equivalents and ordering tasks cleanly.',
          },
          {
            kind: 'table',
            headers: ['Dimension', 'Specification'],
            rows: [
              ['Inputs', 'Analyzed `owner/repo` + health findings.'],
              ['Outputs', 'Phased roadmap (Stabilize -> Upgrade -> Verify), target dependency replacements, CI/CD modernization notes, and risk register.'],
              ['Limitations', 'Does not silently modify remote GitHub repositories; all edits happen either locally via CLI/Agent or inside your IDE.'],
            ],
          },
        ],
      },
      {
        id: 'workspace-chamber',
        title: 'Resurrection Chamber & Real-Time SSE Feed (`/workspaces/[id]`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Tracks active modernization workspaces with clone status, diff viewer, validation logs, release checklist, and live progress pushed from external MCP clients or the Local Agent.',
          },
          {
            kind: 'list',
            items: [
              { title: 'Overview Tab', text: 'Status badges, active task count, branch metadata, and workspace summary.' },
              { title: 'Files & Diff Tab', text: 'Inspect changed files and line-level unified diffs before accepting edits.' },
              { title: 'Git & Validation Tabs', text: 'Audit real command executions (`npm test`, `tsc`, `eslint`) reported via `report_validation_result` or `/api/validate`.' },
              { title: 'Live Feed Tab', text: 'Server-Sent Events (`GET /api/workspaces/[id]/events`) streaming `task_started`, `task_progress`, `task_completed`, `task_failed`, and validation checks.' },
            ],
          },
        ],
      },
      {
        id: 'mcp-tool-explorer',
        title: 'Interactive Cloud MCP Tool Explorer (15 Tools)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Filter all 15 Streamable-HTTP MCP tools served at `/api/mcp` by OAuth 2.1 scope and copy ready-to-paste IDE prompts:',
          },
          {
            kind: 'widget',
            widget: 'mcp-explorer',
          },
        ],
      },
    ],
  },
  {
    slug: 'developer-guide',
    order: 6,
    category: 'Engineering',
    title: 'Developer Guide & Architecture',
    readTime: '9 min read',
    description:
      'Complete codebase architecture: monorepo-style shared engine (`src/` -> `dist/`), Next.js App Router API bridge, Clerk + OAuth 2.1 auth, and Supabase Dual-Mode storage.',
    sections: [
      {
        id: 'folder-structure',
        title: 'Project Folder Structure',
        blocks: [
          {
            kind: 'code',
            language: 'text',
            title: 'Verified workspace layout',
            code: `kraven/
├── src/                        # Shared TypeScript core engine & CLI
│   ├── cli.ts                  # Commander CLI (hunt, analyze, blueprint, workspace, validate, agent)
│   ├── server.ts               # Stdio MCP server entrypoint
│   ├── github/                 # Octokit client, discovery search, fork graph analyzer
│   ├── health/                 # Abandonment & revival scoring algorithms
│   ├── analysis/               # Cause-of-death + Groq/deterministic blueprint logic
│   ├── workspace/              # Sandboxed workspace creation, diffing & validation runner
│   └── agent/                  # Optional local daemon pairing & outbound HTTPS bridge
├── dist/                       # Compiled JS modules consumed by CLI & Next.js APIs
├── web/                        # Next.js 16 App Router application (Vercel root dir)
│   ├── proxy.ts                # Clerk middleware gate + /__clerk frontend API proxy
│   ├── next.config.ts          # outputFileTracingIncludes for ../dist/**/*.js
│   ├── app/
│   │   ├── page.tsx            # Public Landing Page (2-button Hero)
│   │   ├── docs/               # Public Interactive Product Documentation
│   │   ├── dashboard/          # Protected Crypt overview
│   │   ├── discover/           # Protected Graveyard discovery UI
│   │   ├── investigate/[o]/[r] # Protected Autopsy Room
│   │   ├── blueprint/[o]/[r]   # Protected Revival Blueprint UI
│   │   ├── workspaces/         # Protected Resurrection Chambers + SSE viewer
│   │   ├── setup/              # Protected Environment Ritual diagnostics
│   │   ├── settings/           # Protected Control Room, Kiro & Device pairing
│   │   ├── oauth/authorize/    # OAuth 2.1 PKCE consent UI for MCP clients
│   │   └── api/                # Protected workbench APIs + Public OAuth/MCP APIs
│   ├── components/             # UI components, Branding, Audio, Motion, Docs widgets
│   └── lib/                    # Auth helpers, Dual-mode Supabase DB, OAuth 2.1, Docs catalog
├── supabase/migrations/        # Ordered SQL migrations (001 through 005)
└── scripts/                    # Env setup & automated production verification suite`,
          },
        ],
      },
      {
        id: 'technology-stack',
        title: 'Technology Stack',
        blocks: [
          {
            kind: 'table',
            headers: ['Layer', 'Technology', 'Role in REPOSOUL'],
            rows: [
              ['Frontend Framework', 'Next.js 16.2.1 (App Router) + React 19', 'SSR + interactive client pages, streaming APIs, static docs pre-rendering'],
              ['Styling & Fonts', 'Tailwind CSS v4 + `IM Fell English` / `Inter` / `JetBrains Mono`', 'High-contrast gothic workbench theme, hairline borders, crisp monospace telemetry'],
              ['User Auth', 'Clerk (`@clerk/nextjs`)', 'Session cookies, GitHub OAuth sign-in, `auth.protect()` middleware, `/__clerk` proxy'],
              ['MCP Machine Auth', 'OAuth 2.1 + PKCE + `jose` RS256 JWKS', 'Dynamic Client Registration (`RFC 7591`), short-lived bearer tokens, JWKS verification'],
              ['Core Analysis Engine', 'TypeScript (`src/` -> `dist/`) + Octokit + Groq SDK', 'Single source of truth shared between CLI, Stdio MCP, and Vercel Next.js APIs'],
              ['Database', 'Supabase PostgreSQL (Dual-Mode fallback)', 'Stores profiles, bookmarks, searches, workspaces, tasks, agents, and OAuth tokens'],
            ],
          },
        ],
      },
      {
        id: 'backend-bridge',
        title: 'Core Engine Import Bridge (`web/lib/backend.ts`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Instead of duplicating business logic inside `web/`, Next.js API routes dynamically load compiled files from `../dist/` via `getDistModule()`. Because Vercel traces dependencies from `web/` by default, `web/next.config.ts` explicitly declares `outputFileTracingIncludes` so every `../dist/**/*.js` module is packaged into serverless functions.',
          },
          {
            kind: 'callout',
            tone: 'warning',
            title: 'Webpack Build Requirement',
            text: 'Run `npm run build` in `web/` (which uses `next build --webpack`) rather than Turbopack when creating production bundles so `outputFileTracingIncludes` and `../dist/` resolution behave identically to Vercel builds.',
          },
        ],
      },
      {
        id: 'api-auth-surface',
        title: 'API Route Authorization Matrix',
        blocks: [
          {
            kind: 'table',
            headers: ['Endpoint Group', 'Auth Mechanism', 'Unauthenticated Behavior'],
            rows: [
              ['`/api/search`, `/api/ai-search`, `/api/analyze`, `/api/blueprint`, `/api/validate`, `/api/setup/check`', 'Clerk User Session (`await auth()`)', 'HTTP `401` JSON `{ "error": "Authentication required" }`'],
              ['`/api/workspaces*`, `/api/saved-repos`, `/api/search-history`, `/api/profile`, `/api/mcp-connections*`, `/api/mcp-audit-logs`', 'Clerk User Session (`requireAuth()`)', 'HTTP `401` JSON `{ "error": "Unauthorized" }`'],
              ['`/api/mcp`', 'OAuth 2.1 Bearer JWT (`jose` RS256)', 'HTTP `401` with `WWW-Authenticate: Bearer resource_metadata="..."`'],
              ['`/api/mcp/health`, `/.well-known/*`, `/api/oauth/*`', 'Public Discovery / OAuth Flow', 'HTTP `200` (Discovery/Health) or OAuth validation errors'],
              ['`/api/agent/pair`, `/api/agent/heartbeat`, `/api/agent/events`', 'Signed Pairing Code / Agent Token', 'Requires valid per-user pairing or bearer token'],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'cli-commands',
    order: 7,
    category: 'Engineering',
    title: 'CLI & Developer Commands',
    readTime: '7 min read',
    description:
      'Every verified npm script and `reposoul` CLI command across development, testing, local agent pairing, build, and production verification.',
    sections: [
      {
        id: 'npm-scripts',
        title: 'Root & Web npm Scripts',
        blocks: [
          {
            kind: 'code',
            language: 'powershell',
            title: 'Build, type-check, test, and verify scripts',
            code: `# Build core TypeScript engine (dist/)
npm run build

# Run Vitest unit & integration test suite
npm test

# Type-check the Next.js web workspace
cd web; npx tsc --noEmit

# Build production Next.js bundle (webpack tracing enabled)
cd web; npm run build

# Verify live production deployment endpoints
node scripts/verify-production.mjs`,
            explanation:
              'On Windows PowerShell 5.1, use `;` between sequential commands instead of `&&`. Always build root `dist/` before building `web/` if core `src/` files changed.',
          },
        ],
      },
      {
        id: 'reposoul-cli',
        title: '`reposoul` CLI Reference (`src/cli.ts`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'All CLI commands support `--help` for option flags. Run via `npx reposoul ...` (after linking/installing) or `node dist/cli.js ...` locally:',
          },
          {
            kind: 'code',
            language: 'bash',
            title: 'Discovery, Analysis, Blueprint, and Validation CLI commands',
            code: `# 1. Search GitHub for abandoned repos matching an idea
node dist/cli.js hunt "realtime collaborative markdown editor"

# 2. Run forensic autopsy on a single repository
node dist/cli.js analyze octocat/Hello-World

# 3. Generate a modernization blueprint
node dist/cli.js blueprint sveltejs/sapper

# 4. Clone & prepare a local Resurrection Chamber workspace
node dist/cli.js workspace owner/repo

# 5. Execute build/test validation inside a workspace
node dist/cli.js validate owner/repo`,
            explanation:
              'Workspace cloning and validation are strictly scoped under REPOSOUL workspace directories with path traversal and shell-injection guards.',
          },
        ],
      },
      {
        id: 'local-agent-cli',
        title: 'Optional Local Agent Daemon (`reposoul agent`)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'If you want local disk/test execution mirrored into the hosted Cloud Workbench (`/workspaces/[id]`), pair a Local Agent once from Control Room -> Devices (`/settings/devices`):',
          },
          {
            kind: 'code',
            language: 'bash',
            title: 'Local Agent lifecycle commands',
            code: `# Start daemon (prompts for one-time pairing code generated at /settings/devices)
node dist/cli.js agent start

# Inspect current pairing status, daemon PID, and relay URL
node dist/cli.js agent status

# Revoke local pairing credentials and clear OS keychain / local config
node dist/cli.js agent unpair

# Start local stdio MCP server for desktop MCP clients
node dist/cli.js agent mcp`,
            explanation:
              'Never run untrusted repositories blindly. REPOSOUL displays explicit command and dependency previews before validation commands execute.',
          },
        ],
      },
    ],
  },
];

