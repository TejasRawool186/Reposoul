import type { DocPage } from './types';

export const DOC_PAGES_PART3: DocPage[] = [
  {
    slug: 'deployment',
    order: 8,
    category: 'Operations',
    title: 'Deployment & Production Operations',
    readTime: '8 min read',
    description:
      'How to deploy REPOSOUL cleanly to Vercel + Supabase + Clerk, classify Config vs. Secret environment variables, and verify live production health.',
    sections: [
      {
        id: 'vercel-project-settings',
        title: 'Vercel Build & Root Directory Configuration',
        blocks: [
          {
            kind: 'paragraph',
            text: 'REPOSOUL deploys the `web/` directory to Vercel while compiling the root TypeScript engine automatically during the build step.',
          },
          {
            kind: 'table',
            headers: ['Vercel Setting', 'Value', 'Why It Matters'],
            rows: [
              ['Root Directory', '`web`', 'Points Vercel at `web/package.json` and `web/app/`'],
              ['Install Command', '`npm install && npm --prefix .. install`', 'Installs both `web/` packages and root engine dependencies (`@octokit/rest`, `groq-sdk`, etc.)'],
              ['Build Command', '`npm --prefix .. run build && npm run build`', 'Compiles root `src/` -> `dist/` first, then runs `next build --webpack` with `../dist/**/*.js` file tracing'],
              ['Node.js Version', '`20.x` (or `22.x` LTS)', 'Matches `tsconfig` and ESM/CJS dynamic module loading requirements'],
            ],
          },
        ],
      },
      {
        id: 'config-vs-secret',
        title: 'Vercel Environment Classification (Config vs. Secret)',
        blocks: [
          {
            kind: 'paragraph',
            text: 'In Vercel Project Settings -> Environment Variables, separate non-sensitive routing config values from sensitive credentials:',
          },
          {
            kind: 'table',
            headers: ['Variable Name', 'Vercel Type', 'Example / Notes'],
            rows: [
              ['`NEXT_PUBLIC_APP_URL`', 'Config', '`https://your-domain.vercel.app` (no trailing slash)'],
              ['`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`', 'Config', '`pk_live_...` (public client key)'],
              ['`NEXT_PUBLIC_CLERK_SIGN_IN_URL`', 'Config', '`/sign-in`'],
              ['`NEXT_PUBLIC_CLERK_SIGN_UP_URL`', 'Config', '`/sign-up`'],
              ['`NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`', 'Config', '`/dashboard`'],
              ['`NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`', 'Config', '`/dashboard`'],
              ['`NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL`', 'Config', '`/dashboard`'],
              ['`NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL`', 'Config', '`/dashboard`'],
              ['`NEXT_PUBLIC_SUPABASE_URL`', 'Config', '`https://<project-ref>.supabase.co`'],
              ['`NEXT_PUBLIC_SUPABASE_ANON_KEY`', 'Config', 'Supabase public anon key'],
              ['`OAUTH_SIGNING_KEY_ID`', 'Config', '`reposoul-oauth-k1`'],
              ['`CLERK_SECRET_KEY`', 'Secret', 'Clerk backend secret (`sk_live_...`)'],
              ['`SUPABASE_SERVICE_ROLE_KEY`', 'Secret', 'Privileged server key (never client-exposed)'],
              ['`GITHUB_TOKEN`', 'Secret', 'Server GitHub PAT for 5,000 req/hr quota'],
              ['`GROQ_API_KEY`', 'Secret', 'Optional Groq LLM key for AI intent + blueprints'],
              ['`OAUTH_SIGNING_PRIVATE_KEY`', 'Secret', 'RS256 JSON Web Key used to sign OAuth 2.1 access tokens'],
            ],
          },
        ],
      },
      {
        id: 'production-verification',
        title: 'Post-Deploy Verification Checklist',
        blocks: [
          {
            kind: 'paragraph',
            text: 'After every Vercel deployment finishes, verify health, OAuth discovery, auth enforcement, and docs availability:',
          },
          {
            kind: 'code',
            language: 'bash',
            title: 'Verify live deployment with scripts/verify-production.mjs',
            code: `TARGET_URL=https://reposoul.vercel.app node scripts/verify-production.mjs`,
            output: `✓ GET /api/mcp/health -> 200 (15 tools, oauthEnabled: true, supabaseConfigured: true)
✓ GET /.well-known/oauth-protected-resource -> 200
✓ GET /.well-known/oauth-authorization-server -> 200
✓ GET /.well-known/jwks.json -> 200 (RS256 key present)
✓ POST /api/mcp (unauthenticated) -> 401 WWW-Authenticate Bearer
All checks passed.`,
            explanation:
              'You can also inspect `/api/mcp/health` in your browser to confirm `githubReachable`, `groqConfigured`, `supabaseConfigured`, and `oauthEnabled` are `true`.',
          },
        ],
      },
    ],
  },
  {
    slug: 'troubleshooting',
    order: 9,
    category: 'Support',
    title: 'Troubleshooting & FAQ',
    readTime: '7 min read',
    description:
      'Solutions for the most common Clerk authentication loops, serverless module tracing errors, GitHub rate limits, and Windows/local build issues.',
    sections: [
      {
        id: 'auth-issues',
        title: 'Authentication & Redirect Issues',
        blocks: [
          {
            kind: 'table',
            headers: ['Issue / Error', 'Root Cause', 'Verified Resolution'],
            rows: [
              [
                'Clicking "Enter the Graveyard" flashes or opens `/dashboard` without login',
                'Signed-out session cache or stale middleware deployment',
                'Verify `web/proxy.ts` does not list `/dashboard` or `/discover` in `PUBLIC_PATHS` and confirms HTTP 307 redirect -> `/sign-in` in an incognito window.',
              ],
              [
                'Clerk "failed to load" / DNS or custom domain error in production',
                'Clerk Frontend API proxy missing on `/__clerk`',
                'Confirm `web/proxy.ts` keeps `' + "'/__clerk/(.*)'" + '` in `config.matcher` and `frontendApiProxy: { enabled: true }` is active.',
              ],
              [
                'GitHub sign-in redirects to wrong path after OAuth callback',
                'Missing fallback redirect URLs',
                'Ensure `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard` and `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard` are saved.',
              ],
            ],
          },
        ],
      },
      {
        id: 'build-and-runtime',
        title: 'Build, Serverless & GitHub Quota Issues',
        blocks: [
          {
            kind: 'table',
            headers: ['Issue / Error', 'Root Cause', 'Verified Resolution'],
            rows: [
              [
                '`Cannot find module ../dist/...` on Vercel serverless function',
                'Root `dist/` not built prior to Next.js build or tracing excluded `../dist`',
                'Run `npm run build` at repo root and verify `outputFileTracingIncludes` inside `web/next.config.ts` covers `../dist/**/*.js`.',
              ],
              [
                'Windows `EPERM: operation not permitted, mkdir` during `next build`',
                'Transient Windows filesystem/sandbox lock inside `.next`',
                'Retry `npm run build` once or clean `web/.next` before rebuilding.',
              ],
              [
                'Search returns `"GitHub Unauthenticated (60/hr)"` warning',
                'Missing or invalid `GITHUB_TOKEN` on server / user profile',
                'Add a classic or fine-grained read-only GitHub token to Vercel Secrets or Control Room -> Credentials.',
              ],
              [
                'Results pill reads `Deterministic` instead of `Groq AI + Embeddings`',
                '`GROQ_API_KEY` not configured or skipped',
                'Deterministic mode is fully functional; add `GROQ_API_KEY` only if you want AI semantic query expansion.',
              ],
            ],
          },
        ],
      },
      {
        id: 'faq',
        title: 'Frequently Asked Questions',
        blocks: [
          {
            kind: 'list',
            items: [
              {
                title: 'Do visitors need an account to read REPOSOUL documentation?',
                text: 'No. All `/docs` and `/docs/*` pages are completely public and readable without signing in. Only interactive workbench pages (`/dashboard`, `/discover`, `/workspaces/*`, etc.) require sign-in.',
              },
              {
                title: 'Does REPOSOUL push commits or modify my GitHub repositories automatically?',
                text: 'Never. REPOSOUL only inspects public metadata (or repos readable by your token), generates blueprints, and stages local changes if you run CLI or Local Agent commands.',
              },
              {
                title: 'Can I use REPOSOUL without Groq or an OpenAI key?',
                text: 'Yes. Search ranking, health scoring, abandonment telemetry, and base blueprints run deterministically without any LLM key.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'security',
    order: 10,
    category: 'Security',
    title: 'Security & Best Practices',
    readTime: '6 min read',
    description:
      'Authentication boundaries, OAuth 2.1 RS256 verification, SSRF & command-execution safeguards, and credential hygiene.',
    sections: [
      {
        id: 'auth-and-isolation',
        title: 'Multi-Layer Authentication & Isolation',
        blocks: [
          {
            kind: 'list',
            items: [
              {
                title: 'Edge + Handler Defense in Depth',
                text: 'Workbench pages and APIs are guarded both by Clerk middleware (`web/proxy.ts`) and per-route `await auth()` checks (`401` on missing session), eliminating reliance on client-side checks.',
              },
              {
                title: 'OAuth 2.1 with PKCE for MCP (`RFC 7591` / `RFC 9728`)',
                text: 'External IDEs like Kiro authorize via explicit user consent (`/oauth/authorize`), receiving short-lived RS256 JWTs signed with `OAUTH_SIGNING_PRIVATE_KEY` and scoped to least privilege (`repos:read`, `analysis:run`, `blueprints:generate`, `workspaces:read`, `tasks:execute`, `validation:run`).',
              },
              {
                title: 'Row-Level Security in Supabase',
                text: 'All user tables (`saved_repos`, `search_history`, `workspaces`, `mcp_audit_logs`, `local_agents`) enforce user ownership filters derived from verified session IDs.',
              },
            ],
          },
        ],
      },
      {
        id: 'execution-and-ssrf',
        title: 'Execution & Network Safeguards',
        blocks: [
          {
            kind: 'table',
            headers: ['Threat Control', 'Protection Implemented'],
            rows: [
              ['SSRF Prevention', 'GitHub targets are validated strictly against `owner/repo` syntax and safe HTTPS `github.com` origins; arbitrary internal/cloud metadata URLs (`169.254.169.254`, localhost relays) are rejected.'],
              ['Workspace Path Traversal', 'Workspace filesystem operations canonicalize paths and verify every read/write/diff stays strictly under the sandbox root directory.'],
              ['Safe Subprocess Execution', 'CLI & validation runners avoid unsanitized shell string interpolation and whitelist/validate workspace commands.'],
              ['Audit Logging', 'Every remote MCP tool execution records timestamp, scope, tool name, and status inside `mcp_audit_logs`.'],
            ],
          },
          {
            kind: 'callout',
            tone: 'danger',
            title: 'Production Secret Hygiene Checklist',
            text: 'Rotate `CLERK_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GITHUB_TOKEN`, or `OAUTH_SIGNING_PRIVATE_KEY` immediately if any secret is accidentally shared in logs, screenshots, or browser code. Store all secrets in Vercel Secrets—never in git commits or `NEXT_PUBLIC_*` keys.',
          },
        ],
      },
    ],
  },
  {
    slug: 'changelog',
    order: 11,
    category: 'Releases',
    title: 'Changelog',
    badge: 'v2.0.0',
    readTime: '4 min read',
    description:
      'Milestone history covering REPOSOUL v2.0.0 Cloud MCP architecture, UI overhaul, visual branding, strict auth lock, and interactive documentation launch.',
    sections: [
      {
        id: 'v2-docs-and-auth-lock',
        title: 'v2.1.0 — Interactive Product Docs, Two-Button Hero & Strict Auth Lock',
        blocks: [
          {
            kind: 'list',
            items: [
              { title: 'Interactive `/docs` Platform', text: 'Launched dedicated 11-category documentation hub with instant `Ctrl+K` / `Cmd+K` search, collapsible sidebar, right Table of Contents tracking, syntax-highlighted copyable code snippets, tutorials, and live 15-tool MCP explorer.' },
              { title: 'Streamlined Hero CTA', text: 'Simplified landing hero to two balanced primary/secondary actions: **Enter the Graveyard** and **Documentation & Setup**.' },
              { title: 'Strict Auth Boundary', text: 'Locked `/dashboard`, `/discover`, `/setup`, `/saved`, `/workspaces/*`, `/investigate/*`, `/blueprint/*`, `/settings/*`, and workbench APIs behind verified Clerk authentication while keeping `/` and `/docs/*` public.' },
            ],
          },
        ],
      },
      {
        id: 'v2-branding-and-mascots',
        title: 'v2.0.1 — Official RepoSoul Logo & Gothic Micro-Mascots',
        blocks: [
          {
            kind: 'list',
            items: [
              { title: 'Unified Identity', text: 'Introduced `RepoSoulLogo` mark across Navigation, Topbar, Sidebar, Clerk sign-in cards, and app favicons (`icon.png`, `apple-icon.png`).' },
              { title: 'Atmospheric Mascots', text: 'Added non-blocking animated mascots (`haunted-bat`, `haunted-crow`, `haunted-jack`, dual `haunted-pumpkin` guides) respecting Atmosphere settings and `prefers-reduced-motion`.' },
            ],
          },
        ],
      },
      {
        id: 'v2-cloud-mcp',
        title: 'v2.0.0 — Cloud Streamable-HTTP MCP, OAuth 2.1 & Full Next.js Workbench',
        blocks: [
          {
            kind: 'list',
            items: [
              { title: '15 Cloud MCP Tools', text: 'Added `/api/mcp` Streamable-HTTP transport with `jose` RS256 OAuth 2.1 PKCE + Dynamic Client Registration (`/.well-known/*`).' },
              { title: 'Full Resurrection Workbench UI', text: 'Shipped The Crypt, The Graveyard (Tombstone discovery), Autopsy Room, Blueprint view, Resurrection Chamber with live SSE feed, The Ritual, Control Room, and Kiro IDE one-click installer.' },
              { title: 'Core Engine + Serverless Tracing', text: 'Unified root TypeScript core (`src/` -> `dist/`) with Vercel webpack dependency tracing (`outputFileTracingIncludes`) and Supabase PostgreSQL persistence (`001`–`005`).' },
            ],
          },
        ],
      },
    ],
  },
];

