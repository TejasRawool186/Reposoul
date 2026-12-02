# REPOSOUL — Data Flow

**Version:** 1.0  
**Date:** 2026-12-02  
**Source:** Phase 0 audit of actual source code

This document describes every data flow in REPOSOUL — where data enters the system, how it moves between services, and where it is stored or discarded. It covers the current state and the target production state side by side.

---

## 1. GitHub Token Flow

### Current state

```
User browser
  │
  ├─ Pastes token manually in Topbar UI
  │    OR
  └─ Signs in with GitHub via Clerk OAuth
       └─ Clerk returns OAuth access token
            └─ token-context.tsx: session.getToken({ template: 'github-oauth' })

web/lib/token-context.tsx stores token in:
  ├─ React state (in-memory, current tab only)
  └─ sessionStorage key 'reposoul_github_token' (tab-scoped, cleared on close)

Browser sends token on every API call:
  request header: x-github-token: <token>

Next.js API routes receive token from header:
  const token = req.headers.get('x-github-token') ?? '';
  const github = new GitHubService(token);  // token used directly
```

**Problems in current state:**
- Token travels from browser to Next.js server on every request (necessary but must be over HTTPS only)
- No server-side user identity — the token IS the identity
- Groq key stored in `localStorage` (browser-persisted, not session-scoped)
- No token validation on server — any string is accepted

### Target production state

```
User browser
  └─ Signs in with GitHub via Clerk OAuth
       └─ Clerk issues session JWT (httpOnly cookie)
            └─ GitHub OAuth token stored server-side by Clerk

Next.js API routes:
  const { userId } = await auth();          // Clerk JWT validation
  const githubToken = await clerkClient     // Fetched server-side
    .users.getUserOauthAccessToken(userId, 'oauth_github');

Remote MCP server:
  Authorization: Bearer <oauth_access_token>
  └─ Token validated against OAuth server (JWKS)
       └─ User identity resolved from token claims
            └─ GitHub token fetched from Supabase user profile
```

---

## 2. Repository Discovery Flow

### Current state (structured search)

```
User (browser /discover page)
  └─ Submits search form
       └─ POST /api/search
            body: { language, minStars, maxStars, pushedBefore, limit }
            header: x-github-token

/api/search route.ts
  └─ new GitHubService(token)
       └─ axios GET https://api.github.com/search/repositories
            └─ Returns GitHubSearchResponse { total_count, items[] }

Response sent to browser
  └─ GraveyardCard components rendered
       └─ User clicks ♥ Save
            └─ POST /api/saved-repos
                 body: { repository: GitHubRepository }
                      └─ SavedRepoService.save()
                           └─ writes ~/.reposoul/saved-repos.json
```

### Current state (AI semantic search)

```
User (browser /discover page, AI mode)
  └─ Submits natural language query
       └─ POST /api/ai-search
            body: { query, maxResults }
            headers: x-github-token, x-groq-api-key

/api/ai-search route.ts
  └─ new QueryUnderstandingService({ groqApiKey })
       └─ POST https://api.groq.com/openai/v1/chat/completions
            model: openai/gpt-oss-20b
            └─ Returns SearchIntent { keywords, languages, pushedBefore, ... }
                 (falls back to regex parser if Groq fails)
  └─ new GitHubService(token)
  └─ new RepositoryAnalyzer(github)
  └─ new SemanticDiscoveryService(github, analyzer, { groqApiKey })
       └─ GitHubService.searchRepositories(filters)        → GitHub API
       └─ EmbeddingService.embed(query)                    → deterministic BOW
       └─ EmbeddingService.embedRepository(repo)           → deterministic BOW
       └─ RepositoryRanker.rank(query_embedding, repos)    → pure computation
       └─ [optional] RepositoryAnalyzer.analyzeRepository()→ GitHub API + npm/etc.
  └─ Returns SemanticSearchResult { intent, results[], aiProvider, embeddingModel }

Response sent to browser
```

**Note:** `x-groq-api-key` header is currently sent from browser → Next.js server. In production this key must be a server-side secret (`GROQ_API_KEY` env var), never client-supplied.

### Target production state

```
User (Kiro IDE or browser)
  └─ MCP tool call: search_repositories / search_repositories_semantic
       └─ Remote MCP server validates OAuth token
            └─ Resolves user identity
                 └─ Calls GitHubService with server-managed GitHub token
                      └─ OR calls SemanticDiscoveryService with server GROQ_API_KEY
                           └─ Returns results
                                └─ Optionally persists to Supabase search_history
```

---

## 3. Repository Analysis Flow

```
Input: owner/repo string
  │
  ├─ GitHubService.getRepository(owner, repo)
  │    └─ GET https://api.github.com/repos/{owner}/{repo}
  │         Returns: GitHubRepository
  │
  ├─ GitHubService.getRepositoryIssues(owner, repo, 'all')
  │    └─ GET https://api.github.com/repos/{owner}/{repo}/issues?state=all
  │
  ├─ GitHubService.getRepositoryCommits(owner, repo)
  │    └─ GET https://api.github.com/repos/{owner}/{repo}/commits
  │
  ├─ DependencyAnalyzer.analyzeDependencies(repo)
  │    └─ GitHubService.getFileContent(owner, repo, 'package.json')
  │         └─ GET https://api.github.com/repos/{owner}/{repo}/contents/package.json
  │    └─ For each dependency: GET https://registry.npmjs.org/{pkg}/latest
  │    └─ For Python: GET https://pypi.org/pypi/{pkg}/json
  │    └─ For Rust: GET https://crates.io/api/v1/crates/{pkg}
  │    └─ For Go: GET https://proxy.golang.org/{module}/@latest
  │    └─ For Java: GET https://search.maven.org/solrsearch/select
  │
  ├─ RepositoryAnalyzer.scoreAbandonment(repo, issues, commits)
  │    └─ Pure computation — no I/O
  │         Returns: abandonmentScore (0–100)
  │
  ├─ RepositoryAnalyzer.scoreRevival(repo, dependencyAnalysis)
  │    └─ Pure computation
  │         Returns: revivalPotential (0–100)
  │
  └─ MLPredictor.predict(features)  [optional, if models available]
       └─ fs.readFileSync('data/ml-models.json')   ← filesystem read
            └─ Pure computation
                 Returns: MLPrediction { score, confidence }

Final output: RepositoryAnalysis {
  repository, abandonmentScore, revivalPotential,
  lastCommitAge, dependencyHealth, communityEngagement,
  technicalComplexity, reasons[], recommendations[]
}

Stored: nowhere (stateless — recalculated on each request)
```

---

## 4. Blueprint Generation Flow

```
Input: owner/repo string + BlueprintOptions

  └─ ReposoulHunter.analyzeRepository(repo)   [full analysis — see §3]
       │
       └─ [optional] DependencyAnalyzer.analyzeDependencies(repo)
       └─ [optional] ForkAnalyzer.analyzeForks(owner, repo)
            └─ fetch https://api.github.com/repos/{owner}/{repo}/forks
                 └─ per-fork: fetch https://api.github.com/repos/{fork_owner}/{fork_repo}

  └─ BlueprintGenerator.generate(analysis, dependencyAnalysis?, forkComparison?)
       └─ Pure computation — no I/O
            Derives: { recommendation, effortEstimate, riskRegister[], actionItems[],
                       dependencyUpgrades[], sections[], overallScore }

  └─ [optional] BlueprintFormatter.format(blueprint, 'markdown' | 'text')
       └─ Pure string formatting — no I/O

Output: RevivalBlueprint object (or formatted string)
Stored: nowhere — recalculated on each request
         (CLI: written to file on disk via reposoul report command)
```

---

## 5. Persistence Flow — Current State

```
~/.reposoul/workspaces.json
  Written by: WorkspaceRegistry.register() / update() / remove()
  Read by:    WorkspaceRegistry.list() / get() / findByRepository()
  Read by:    MCP tool list_workspaces, get_workspace_status
  Read by:    /api/workspaces GET, /api/workspaces/[id] GET/PATCH/DELETE
  Atomic write: tmp file → fs.renameSync

~/.reposoul/saved-repos.json
  Written by: SavedRepoService.save() / remove()
  Read by:    SavedRepoService.list() / get()
  Read by:    /api/saved-repos GET/POST/DELETE
  Atomic write: same pattern

~/.reposoul/search-history.json
  Written by: SearchHistoryService.record() / clear() / remove()
  Read by:    SearchHistoryService.list()
  Read by:    /api/search-history GET/POST/DELETE
  Atomic write: same pattern

data/ml-models.json
  Written by: MLTrainer after reposoul train command
  Read by:    MLPredictor on each prediction (file read per call)
  Not cloud-safe as a fixed path

Browser sessionStorage['reposoul_github_token']
  Written by: token-context.tsx setToken()
  Read by:    token-context.tsx on mount
  Cleared:    on tab/window close

Browser localStorage['reposoul:groq-api-key']
  Written by: settings page
  Read by:    /discover page, sent as x-groq-api-key header
  Persists:   indefinitely until cleared by user
```

---

## 6. Persistence Flow — Target Production State (Phase 1)

```
Supabase PostgreSQL
  ├─ profiles (id, clerk_user_id, github_username, created_at)
  ├─ repositories (id, user_id, github_data JSONB, saved_at, note, tags[])
  ├─ search_history (id, user_id, query, type, results_count, searched_at)
  ├─ workspaces (id, user_id, repository, workspace_path, status, has_clone,
  │              has_blueprint, default_branch, head_commit, tags[], created_at,
  │              last_accessed_at, status_note)
  ├─ mcp_connections (id, user_id, client_id, granted_scopes[], authorized_at,
  │                   last_used_at, revoked_at)
  └─ tasks (id, user_id, workspace_id, type, status, detail, created_at, updated_at)

Row-level security: every query filtered by auth.uid() = user_id

Local Agent still uses:
  ~/.reposoul/workspaces.json  (path-existence reconciliation only)
  data/ml-models.json          (local ML model cache)
```

---

## 7. MCP Data Flow — Current (stdio)

```
Kiro IDE
  └─ Spawns: node dist/mcp/server.js
       Environment: GITHUB_TOKEN=<token from mcp.json env>
       │
       stdin  ──────────────────────────────► readline in server.ts
                                                   │
                     JSON-RPC request line         │
                                               handleRequest()
                                                   │
                                               McpHandlers.dispatch()
                                                   │
                                     ┌─────────────┴────────────────┐
                                     │                              │
                              CLOUD_SAFE tools               LOCAL_ONLY tools
                              (GitHub API calls)             (filesystem/subprocess)
                                     │                              │
                                     └─────────────┬────────────────┘
                                                   │
                                               JSON-RPC response
                                                   │
       stdout ◄────────────────────────────────────┘

No network port opened. No HTTP. No auth beyond GITHUB_TOKEN env var.
```

---

## 8. MCP Data Flow — Target Production (Streamable HTTP)

```
Kiro IDE
  └─ HTTP POST https://api.reposoul.com/mcp
       headers:
         Authorization: Bearer <oauth_access_token>
         Content-Type: application/json
       body: { jsonrpc: "2.0", method: "tools/call", params: { name, arguments } }
       │
       Remote MCP Server (persistent HTTP runtime)
         │
         ├─ Validate Bearer token (JWKS signature + issuer + audience + expiry)
         ├─ Resolve user_id from token claims
         ├─ Check required scope for requested tool
         ├─ Check resource ownership (for workspace/saved tools)
         ├─ Validate input schema
         │
         ├─ Execute CLOUD_SAFE service
         │    └─ GitHubService with server-managed token (from Supabase user profile
         │         OR user's own token passed as tool argument — TBD in Phase 3)
         │
         ├─ [optional] Persist result to Supabase
         ├─ Write audit log entry
         │
         └─ HTTP response (or SSE stream for long-running tools)
              body: { jsonrpc: "2.0", result: { content: [{ type: "text", text: ... }] } }
```

---

## 9. Credential Flow — Current vs Target

| Credential | Current location | Current risk | Target location |
|---|---|---|---|
| GitHub PAT | sessionStorage (browser) | Cleared on tab close, visible in JS | Clerk OAuth token (server-side) |
| GitHub OAuth token | Clerk session, React state | Dev keys only | Clerk + Supabase user profile |
| Groq API key | localStorage (browser) | Persists indefinitely, sent in HTTP header | Server env var `GROQ_API_KEY` |
| MCP GitHub token | `GITHUB_TOKEN` env var in mcp.json | Local machine only | OAuth Bearer token per-user |
| Supabase service role | Not yet present | — | Server-side only, never browser |
| Clerk secret key | `web/.env.local` | Local dev only | Vercel env var, never committed |

---

## 10. Event / SSE Flow — Current vs Target

### Current

```
WorkspaceMonitorService (chokidar watcher)
  └─ emits WorkspaceEvent
       └─ globalEventService.push(event)
            ├─ appends to in-memory ring buffer (100 events per workspace)
            └─ fans out to active SSE subscribers via ReadableStream

Browser /workspaces/[id] page
  └─ GET /api/workspaces/[id]/events
       └─ Returns ReadableStream (SSE)
            └─ Receives events from globalEventService

Problem: globalEventService is in-process. If the Next.js server restarts
or runs as multiple instances, events are lost and subscribers disconnect.
```

### Target

```
Local Agent (WorkspaceMonitor)
  └─ detects file change
       └─ POST https://api.reposoul.com/api/agent/events
            body: WorkspaceEvent
            auth: device credential
                 └─ Supabase: insert into tasks table
                      └─ Supabase Realtime broadcasts to subscribed clients
                           └─ Browser dashboard receives real-time update
```
