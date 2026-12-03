import type { DocPage } from './types';

export const DOC_PAGES_PART1: DocPage[] = [
  {
    slug: 'introduction',
    order: 1,
    category: 'Overview',
    title: 'Introduction to REPOSOUL',
    badge: 'Start Here',
    readTime: '5 min read',
    description:
      'What REPOSOUL is, how the Open Source Resurrection Workbench turns abandoned repositories into verified engineering builds, and how its three runtimes fit together.',
    sections: [
      {
        id: 'what-is-reposoul',
        title: 'What is REPOSOUL?',
        blocks: [
          {
            kind: 'paragraph',
            text: 'REPOSOUL is an **Open Source Resurrection Workbench**. It helps engineers discover neglected or archived GitHub repositories, diagnose why development stalled, synthesize concrete revival blueprints, and modernize those codebases inside real isolated workspaces.',
          },
          {
            kind: 'callout',
            tone: 'info',
            title: 'Zero Fabricated Telemetry',
            text: 'Every commit date, issue count, health score, dependency check, git diff, and validation command result in REPOSOUL comes from live GitHub APIs, real file inspection, or real child processes. When an optional integration like Groq AI or PostgreSQL is unconfigured, REPOSOUL falls back gracefully to deterministic scoring or in-memory/file storage—never invented numbers.',
          },
          {
            kind: 'cards',
            items: [
              {
                title: '1. Discover (The Graveyard)',
                badge: 'Intent + Ranking',
                description:
                  'Translate natural-language problem statements into GitHub queries with deterministic or Groq-powered scoring.',
                href: '/docs/features#discovery-engine',
              },
              {
                title: '2. Diagnose (Autopsy Room)',
                badge: 'Forensic Health',
                description:
                  'Inspect staleness, bus factor, maintainer activity, open PR backlog, and concrete Cause of Death signals.',
                href: '/docs/features#autopsy-engine',
              },
              {
                title: '3. Plan (Revival Blueprint)',
                badge: 'Architecture',
                description:
                  'Generate phased engineering plans, dependency modernization targets, and security risks tailored to the codebase.',
                href: '/docs/features#blueprint-engine',
              },
              {
                title: '4. Revive (Resurrection Chamber)',
                badge: 'Kiro IDE + Agent',
                description:
                  'Execute fixes via the 15 Cloud MCP tools or an optional paired Local Agent daemon with real validation reporting.',
                href: '/docs/features#workspace-chamber',
              },
            ],
          },
        ],
      },
      {
        id: 'architecture-overview',
        title: 'How the Three Execution Modes Work',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Depending on whether you want browser-only triage, zero-install IDE integration, or full local filesystem execution, REPOSOUL supports three workflows. Switch modes below to see what runs where:',
          },
          {
            kind: 'widget',
            widget: 'workflow-tabs',
          },
        ],
      },
      {
        id: 'core-concepts',
        title: 'Core Concepts & Terminology',
        blocks: [
          {
            kind: 'table',
            headers: ['Term', 'UI Route / Tool', 'Meaning'],
            rows: [
              [
                'The Crypt',
                '`/dashboard`',
                'Authenticated command center showing rate-limit status, direct repo lookup (`owner/repo`), quick links, and active Resurrection Chambers.',
              ],
              [
                'The Graveyard',
                '`/discover`',
                'Natural-language and keyword search engine ranking abandoned/archived repositories by revival potential.',
              ],
              [
                'Autopsy Room',
                '`/investigate/[owner]/[repo]`',
                'Single-repository health audit computing abandonment score, revival score, Cause of Death, and maintainer signals.',
              ],
              [
                'Revival Blueprint',
                '`/blueprint/[owner]/[repo]`',
                'Structured resurrection roadmap covering tech debt, modern equivalents, phased tasks, and risk notes.',
              ],
              [
                'Resurrection Chamber',
                '`/workspaces/[id]`',
                'Real-time task & validation tracker showing clone state, modified files/diffs, SSE live feed, and release export.',
              ],
              [
                'The Ritual',
                '`/setup`',
                'Diagnostic check verifying Node.js, Git, GitHub token connectivity, optional Groq key, and MCP configuration.',
              ],
              [
                'Cloud MCP',
                '`/api/mcp`',
                'OAuth 2.1 + PKCE authenticated Streamable-HTTP MCP server exposing 15 tools directly to Kiro IDE or MCP clients.',
              ],
            ],
          },
        ],
      },
      {
        id: 'auth-and-privacy-boundary',
        title: 'Public Documentation vs. Authenticated Workbench',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Documentation routes (`/docs` and `/docs/*`), OAuth discovery endpoints (`/.well-known/*`), and Clerk authentication pages (`/sign-in`, `/sign-up`) are publicly readable so new engineers can evaluate and configure the platform.',
          },
          {
            kind: 'callout',
            tone: 'warning',
            title: 'Strict Dashboard & API Gate',
            text: 'The interactive workbench (`/dashboard`, `/discover`, `/saved`, `/investigate/*`, `/blueprint/*`, `/workspaces/*`, `/setup`, `/settings/*`) and all user/discovery API routes strictly require an authenticated session via Clerk. Unauthenticated page requests redirect to `/sign-in`; unauthenticated API calls return HTTP 401.',
          },
        ],
      },
    ],
  },
  {
    slug: 'getting-started',
    order: 2,
    category: 'Setup',
    title: 'Getting Started',
    badge: 'Quickstart',
    readTime: '6 min read',
    description:
      'System requirements, prerequisites, Clerk sign-in flow, environment sanity checks, and your first 5-minute repository resurrection.',
    sections: [
      {
        id: 'system-requirements',
        title: 'System Requirements & Prerequisites',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Use this checklist before running REPOSOUL locally or self-hosting your own instance. If you are only using the hosted cloud workbench (`https://reposoul.vercel.app/`), you only need a modern browser and a GitHub account.',
          },
          {
            kind: 'table',
            headers: ['Component', 'Hosted Cloud Usage', 'Self-Hosted Web / CLI Development'],
            rows: [
              ['Node.js', 'Not required in browser', 'Node.js `20.x` or newer (LTS recommended)'],
              ['Git', 'Not required in browser', 'Git `2.35+` (needed for local `workspace` cloning & diffing)'],
              ['Clerk Account', 'Sign in on hosted app', 'Clerk application with GitHub OAuth + `/__clerk` frontend API proxy enabled'],
              ['GitHub Token', 'Recommended (increases limit 60 -> 5,000 req/hr)', 'Required for sustained searches (`GITHUB_TOKEN`)'],
              ['Supabase (PostgreSQL)', 'Managed by deployment', 'Optional locally (file/memory fallback works), required in multi-instance Vercel production'],
              ['Groq API Key', 'Optional AI boost', 'Optional (`GROQ_API_KEY`); deterministic heuristics work with no LLM key'],
            ],
          },
        ],
      },
      {
        id: 'hosted-quick-start',
        title: 'Quick Start on the Hosted Cloud App',
        blocks: [
          {
            kind: 'steps',
            items: [
              {
                step: 'Step 1',
                title: 'Enter the Graveyard & Sign In',
                description:
                  'Click **Enter the Graveyard** on the landing page to open Clerk sign-in. Authenticate with GitHub (or configured provider). You will be redirected directly into `/dashboard` (The Crypt).',
              },
              {
                step: 'Step 2',
                title: 'Check Rate Limits in The Ritual',
                description:
                  'Navigate to `/setup` or inspect the topbar pill. Without a personal or server GitHub token, GitHub caps requests at 60/hour. Configured tokens unlock 5,000 requests/hour.',
              },
              {
                step: 'Step 3',
                title: 'Run Your First Search or Direct Autopsy',
                description:
                  'In `/dashboard`, paste `owner/repo` into **Quick Exhume**, or open `/discover` and enter a plain-English query such as `"abandoned typescript state manager"`.',
              },
              {
                step: 'Step 4',
                title: 'Inspect Health & Generate a Blueprint',
                description:
                  'Open `/investigate/owner/repo` for abandonment metrics, bookmark interesting candidates to **Preserved Souls** (`/saved`), then click **Generate Blueprint** to build a step-by-step revival roadmap.',
              },
            ],
          },
        ],
      },
      {
        id: 'local-quick-start',
        title: 'Quick Start for Local Development',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Clone the repository, install root and `web/` dependencies, build the core TypeScript engine (`dist/`), and boot the Next.js server:',
          },
          {
            kind: 'code',
            language: 'bash',
            title: 'Clone, build core engine, and run web development server',
            code: `git clone https://github.com/TejasRawool186/Reposoul.git
cd Reposoul
npm install
npm run build
cd web
npm install
npm run dev`,
            output: `▲ Next.js 16.2.1 (Webpack)
- Local:   http://localhost:3000
- Ready in 1.8s`,
            explanation:
              'Running `npm run build` at the repository root compiles `src/` into `dist/`, which Next.js API routes import via `web/lib/backend.ts`.',
          },
          {
            kind: 'callout',
            tone: 'tip',
            title: 'CLI Development Shortcut',
            text: 'You can also run the REPOSOUL CLI directly against the compiled root build via `node dist/cli.js hunt "markdown parser"`.',
          },
        ],
      },
    ],
  },
  {
    slug: 'installation',
    order: 3,
    category: 'Setup',
    title: 'Installation & Configuration',
    readTime: '8 min read',
    description:
      'Complete reference for root engine dependencies, web Next.js packages, environment variables, Supabase schema migrations, and Clerk GitHub OAuth.',
    sections: [
      {
        id: 'dependencies-layout',
        title: 'Repository Package Structure',
        blocks: [
          {
            kind: 'paragraph',
            text: 'REPOSOUL uses two `package.json` manifests inside the same repository so the shared analysis engine and CLI stay framework-agnostic while `web/` delivers the Next.js App Router experience:',
          },
          {
            kind: 'list',
            items: [
              {
                title: 'Root (`package.json`)',
                text: 'Contains the TypeScript core library (`src/`), MCP stdio server (`@modelcontextprotocol/sdk`), Commander CLI (`src/cli.ts`), Groq SDK, Octokit REST client, and Vitest test suite.',
              },
              {
                title: 'Web (`web/package.json`)',
                text: 'Contains Next.js 16 (App Router), React 19, `@clerk/nextjs`, `@supabase/supabase-js`, `jose` (RS256 OAuth signing), `lucide-react`, Tailwind CSS 4, and standalone build helpers.',
              },
            ],
          },
        ],
      },
      {
        id: 'environment-variables',
        title: 'Environment Variables Reference',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Copy `.env.example` to `.env` (for CLI usage) and `web/.env.local` (for local Next.js runs). Never commit real keys or `.env.local` files to Git.',
          },
          {
            kind: 'code',
            language: 'env',
            title: 'web/.env.local template (placeholders only)',
            code: `# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_replace_me
CLERK_SECRET_KEY=sk_test_replace_me
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard

# App URL (must match deployment origin for OAuth 2.1 issuer)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# GitHub & Optional AI
GITHUB_TOKEN=ghp_replace_with_token
GROQ_API_KEY=gsk_replace_with_optional_key

# Supabase Persistence (Optional locally, required in production)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=replace_with_anon_key
SUPABASE_SERVICE_ROLE_KEY=replace_with_service_role_key

# Cloud MCP OAuth 2.1 Signing (RS256 JSON Web Key)
OAUTH_SIGNING_PRIVATE_KEY={"kty":"RSA","n":"...","e":"AQAB","d":"..."}
OAUTH_SIGNING_KEY_ID=reposoul-oauth-k1`,
            explanation:
              'Generate `OAUTH_SIGNING_PRIVATE_KEY` using `node scripts/setup-env.mjs` so OAuth 2.1 JWT signatures remain valid across serverless cold starts.',
          },
          {
            kind: 'callout',
            tone: 'danger',
            title: 'Security Rule on Secret Exposure',
            text: 'Only variables prefixed with `NEXT_PUBLIC_` are bundled for the browser. Keep `CLERK_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN`, `GROQ_API_KEY`, and `OAUTH_SIGNING_PRIVATE_KEY` server-only.',
          },
        ],
      },
      {
        id: 'supabase-migrations',
        title: 'Database Configuration (Supabase PostgreSQL)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'In `web/lib/db.ts`, REPOSOUL operates in **Dual Mode**: if `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured, data persists in PostgreSQL with Row-Level Security. Without Supabase, local runs fall back safely to ephemeral storage.',
          },
          {
            kind: 'paragraph',
            text: 'Execute the five ordered SQL migrations inside the `supabase/migrations/` directory in your Supabase SQL Editor:',
          },
          {
            kind: 'table',
            headers: ['Migration File', 'Tables / Functions Created', 'Purpose'],
            rows: [
              ['`001_initial_schema.sql`', '`profiles`, `saved_repos`, `search_history`, `workspaces`, `mcp_audit_logs`', 'Core user workspace, bookmark, and audit tables'],
              ['`002_rls_helper.sql`', 'RLS policies & user claim helpers', 'Restricts rows to matching Clerk `user_id`'],
              ['`003_oauth_tables.sql`', '`oauth_clients`, `oauth_codes`, `oauth_tokens`', 'OAuth 2.1 Dynamic Client Registration, PKCE codes, and tokens'],
              ['`004_tasks.sql`', '`workspace_tasks`, validation status columns', 'Tracks remote IDE/agent task lifecycle and validation reports'],
              ['`005_local_agents.sql`', '`local_agents`, pairing tokens', 'Registers paired local daemon instances and live heartbeats'],
            ],
          },
        ],
      },
      {
        id: 'clerk-auth-config',
        title: 'Authentication Setup (Clerk + `/__clerk` Proxy)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Clerk powers session management for both Next.js pages and API routes via `web/proxy.ts`. For production deployments on custom domains or Vercel, `clerkMiddleware` is configured with `frontendApiProxy: { enabled: true }` and allows `/__clerk/(.*)` through the middleware matcher.',
          },
          {
            kind: 'code',
            language: 'ts',
            title: 'Excerpt from web/proxy.ts middleware behavior',
            code: `export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) {
    return NextResponse.next();
  }
  if (pathname.startsWith('/api/')) {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    return NextResponse.next();
  }
  await auth.protect();
}, {
  frontendApiProxy: { enabled: true },
});`,
            explanation:
              'Protected UI routes call `auth.protect()` (redirecting signed-out visitors to `/sign-in`), whereas protected `/api/*` endpoints fail fast with HTTP 401 JSON.',
          },
        ],
      },
    ],
  },
  {
    slug: 'user-guide',
    order: 4,
    category: 'Guides & Tutorials',
    title: 'User Guide & Real-World Tutorials',
    badge: 'Walkthroughs',
    readTime: '11 min read',
    description:
      'Step-by-step interface walkthrough plus two end-to-end realistic tutorials: a Beginner Cloud Triage scenario and an Advanced Kiro IDE + MCP Resurrection workflow.',
    sections: [
      {
        id: 'interface-map',
        title: 'Understanding the Interface',
        blocks: [
          {
            kind: 'paragraph',
            text: 'Once signed in, the left sidebar groups the workbench into six focused areas:',
          },
          {
            kind: 'list',
            items: [
              { title: 'The Crypt (`/dashboard`)', text: 'Landing overview with Quick Exhume input (`owner/repo`), GitHub rate-limit gauge, and active workspace summary.' },
              { title: 'The Graveyard (`/discover`)', text: 'Tombstone-style result cards displaying Cause of Death, years inactive, language, star/fork counts, and relevance explanations.' },
              { title: 'Preserved Souls (`/saved`)', text: 'Your persistent shortlist of bookmarked repositories synced to Supabase.' },
              { title: 'Resurrection Chamber (`/workspaces`)', text: 'Monitor active workspaces, inspect file diffs, validation runs, and SSE event streams.' },
              { title: 'The Ritual (`/setup`)', text: 'Environment readiness verifier for local runtime, tokens, and MCP integration.' },
              { title: 'Control Room (`/settings`)', text: 'Manage API keys, Atmosphere motion/haptic presets, OAuth/Kiro integrations (`/settings/integrations/kiro`), and paired devices (`/settings/devices`).' },
            ],
          },
        ],
      },
      {
        id: 'tutorial-beginner-triage',
        title: 'Tutorial 1 (Beginner): Evaluating an Abandoned TypeScript Package',
        blocks: [
          {
            kind: 'callout',
            tone: 'info',
            title: 'Scenario / Problem',
            text: 'Your team relies on an unmaintained open-source TypeScript utility library whose build breaks on Node 20. Before spending days rewriting it from scratch, you want to find candidates or verify whether `owner/repo` is cleanly revivable.',
          },
          {
            kind: 'list',
            items: [
              { title: 'Goal', text: 'Search The Graveyard, run an Autopsy, bookmark the winner, and produce an actionable Modernization Blueprint—entirely from the browser.' },
              { title: 'Prerequisites', text: 'Signed-in REPOSOUL session on `https://reposoul.vercel.app/` (or local `localhost:3000`). Optional GitHub token for high query volume.' },
            ],
          },
          {
            kind: 'steps',
            items: [
              {
                step: '1',
                title: 'Search The Graveyard by Intent',
                description:
                  'Open `/discover` and search `"abandoned typescript state manager"` (or any domain description). Review the tombstone cards ranked by abandonment + revival potential.',
              },
              {
                step: '2',
                title: 'Open the Autopsy Room',
                description:
                  'Click **Autopsy ->** on a promising card (for example `sveltejs/sapper` or your target repo) to open `/investigate/[owner]/[repo]`.',
              },
              {
                step: '3',
                title: 'Preserve & Generate Blueprint',
                description:
                  'Click the bookmark icon to save it to **Preserved Souls**, then click **Generate Blueprint** (`/blueprint/[owner]/[repo]`) to receive upgrade targets and a phased checklist.',
              },
            ],
          },
          {
            kind: 'callout',
            tone: 'success',
            title: 'Expected Result',
            text: 'You obtain a deterministic Health Score (0–100), Cause of Death classification (e.g., Archived, Dependency Rot, Maintainer Burnout), and a phased markdown/structured Blueprint without cloning a single byte locally.',
          },
          {
            kind: 'table',
            headers: ['Common Mistake', 'Why It Happens', 'Fix'],
            rows: [
              ['Hitting GitHub 403 rate limit after 10 searches', 'Unauthenticated IP requests cap at 60/hour', 'Add a personal `GITHUB_TOKEN` in Control Room -> Credentials or server env'],
              ['Trying to visit `/discover` while signed out', 'Workbench routes require active Clerk auth', 'Click **Enter the Graveyard** to sign in first'],
            ],
          },
        ],
      },
      {
        id: 'tutorial-advanced-kiro-mcp',
        title: 'Tutorial 2 (Advanced): Reviving a Repo via Cloud MCP inside Kiro IDE',
        blocks: [
          {
            kind: 'callout',
            tone: 'info',
            title: 'Scenario / Problem',
            text: 'You have identified an abandoned library to modernize and want your AI coding IDE (Kiro IDE or any Streamable-HTTP MCP client with OAuth 2.1) to query REPOSOUL’s autopsy/blueprint tools and push live progress back into your REPOSOUL Resurrection Chamber.',
          },
          {
            kind: 'list',
            items: [
              { title: 'Goal', text: 'Connect REPOSOUL Cloud MCP (`/api/mcp`), authorize via OAuth 2.1 PKCE, run `analyze_repository` & `generate_blueprint`, and report live validation back to `/workspaces/[id]`.' },
              { title: 'Prerequisites', text: 'Signed-in REPOSOUL account, Supabase configured on deployment (for OAuth tokens & tasks), and Kiro IDE (or MCP-compatible client).' },
            ],
          },
          {
            kind: 'steps',
            items: [
              {
                step: '1',
                title: 'Verify Cloud MCP Health',
                description: 'Confirm the deployed MCP server advertises all 15 tools and OAuth metadata:',
                language: 'bash',
                code: `curl -s https://reposoul.vercel.app/api/mcp/health`,
              },
              {
                step: '2',
                title: 'Add REPOSOUL MCP from Control Room',
                description:
                  'Open `/settings/integrations/kiro` while signed in and click **One-Click Install in Kiro** (or copy the Streamable-HTTP URL `https://reposoul.vercel.app/api/mcp`). Approve the OAuth 2.1 consent screen (`/oauth/authorize`).',
              },
              {
                step: '3',
                title: 'Trigger Analysis & Task Reporting from IDE',
                description: 'Ask your IDE agent to run the REPOSOUL tools sequentially:',
                language: 'text',
                code: `Use REPOSOUL to analyze <owner>/<repo>, generate a revival blueprint, call report_task_started when patching package.json, and call report_validation_result once npm test passes.`,
              },
            ],
          },
          {
            kind: 'code',
            language: 'json',
            title: 'Manual Kiro mcp.json snippet (if not using one-click install)',
            code: `{
  "mcpServers": {
    "REPOSOUL": {
      "url": "https://reposoul.vercel.app/api/mcp",
      "disabled": false,
      "autoApprove": []
    }
  }
}`,
            output: `"status": "ok", "toolCount": 15, "transport": "streamable-http"`,
            explanation:
              'Once registered, Kiro automatically discovers OAuth endpoints from `/.well-known/oauth-protected-resource` and prompts browser consent once.',
          },
          {
            kind: 'table',
            headers: ['Common Mistake', 'Symptom', 'Resolution'],
            rows: [
              ['Token fails verification after deploy', 'OAuth `401 invalid_token` on `/api/mcp`', 'Ensure `OAUTH_SIGNING_PRIVATE_KEY` is saved as a persistent Vercel Secret so keys survive restarts'],
              ['Consent page loops', '`NEXT_PUBLIC_APP_URL` mismatches live origin', 'Set `NEXT_PUBLIC_APP_URL` to exact `https://your-domain` without a trailing slash'],
              ['Validation tool rejected', 'Missing `workspaces:read` or `validation:run` scope', 'Re-approve OAuth consent keeping all requested scopes checked'],
            ],
          },
        ],
      },
    ],
  },
];

