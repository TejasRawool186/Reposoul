# REPOSOUL — Phase 2 Implementation Report
# Remote MCP HTTP Server

**Phase:** 2  
**Date:** 2026-12-02  
**Head commit before phase:** `7d16ad1` (Phase 1)  
**Head commit after phase:** `6b5b9d4`  
**Tests before:** 496 / 496  
**Tests after:** 496 / 496  
**Live HTTP tests:** 37 / 37 PASSED  
**Build:** clean  
**Typecheck (CLI):** clean  
**Typecheck (web):** clean  

---

## 1. Phase Objective

Build a remote MCP server that Kiro can connect to via a URL instead of spawning a local process. The server uses Streamable HTTP transport from the official `@modelcontextprotocol/sdk`, exposes 8 cloud-safe tools, and runs as a Next.js API route at `/api/mcp`.

The existing stdio MCP server (`src/mcp/server.ts`) was **not modified**.

---

## 2. Existing Code Inspected

| File | Reason |
|---|---|
| `src/mcp/server.ts` | Confirmed stdio-only, manual JSON-RPC, no SDK — left untouched |
| `src/mcp/handlers.ts` | Existing 12-tool handlers — cloud-safe ones ported to new pattern |
| `src/types/index.ts` | Confirmed McpTool, SearchFilters interfaces |
| `web/proxy.ts` | Added `/api/mcp` to public paths (Clerk middleware bypass) |
| `web/app/api/mcp/route.ts` | New file — required reading own shape before writing |
| `node_modules/@modelcontextprotocol/sdk` | Inspected dist/cjs structure to find correct require paths |

---

## 3. Files Created

| File | Purpose |
|---|---|
| `web/lib/mcp/server-http.ts` | MCP HTTP server: McpServer + WebStandardStreamableHTTPServerTransport, 8 tool registrations, audit writer, context resolver |
| `web/lib/mcp/cloud-handlers.ts` | 8 tool handler implementations: rate limit enforcement, service calls via getDistModule, audit timing |
| `web/lib/mcp/rate-limiter.ts` | Per-user sliding window rate limiter (in-memory, Redis upgrade path) |
| `web/lib/mcp-server-info.ts` | Shared MCP server metadata (name, version, description) |
| `web/app/api/mcp/route.ts` | Next.js App Router route: pre-parses body, adds CORS headers, delegates to server-http.ts |
| `web/app/api/mcp/health/route.ts` | GET /api/mcp/health — reports server version, tools, GitHub/Groq/Supabase status |

---

## 4. Files Modified

| File | Change |
|---|---|
| `web/proxy.ts` | Added `/api/mcp` and `/api/mcp/` to PUBLIC_PREFIXES — MCP endpoint bypasses Clerk middleware (Phase 3 adds JWT validation internally) |

---

## 5. Architecture Decisions

### AD-13: MCP HTTP server lives in `web/lib/mcp/`, not `src/mcp/`

The `@modelcontextprotocol/sdk` is ESM-only. The CLI's `tsconfig.json` targets CommonJS (`"module": "commonjs"`). Loading the SDK through the CLI's TypeScript compilation caused Node.js heap-out-of-memory crashes during type checking (the SDK's type graph is very large).

**Solution:** Keep all HTTP MCP code in `web/lib/mcp/` where Next.js's Node.js runtime handles the import without TypeScript needing to type-check the SDK. The SDK is loaded via `createRequire` using absolute paths into `web/node_modules/@modelcontextprotocol/sdk/dist/cjs/`.

The stdio server remains in `src/mcp/` unchanged, still compiled by the CLI's `tsc`.

### AD-14: Stateless transport (no session IDs)

`WebStandardStreamableHTTPServerTransport` is configured with `sessionIdGenerator: undefined`. This means each request is fully independent — a new `McpServer` instance is created and destroyed per request.

**Trade-off:** No server-sent events (SSE) subscriptions or server-initiated messages. Tools that need streaming (progress updates during long analysis) must use a different pattern (e.g. polling or separate SSE endpoint).

**Benefit:** Fully compatible with Vercel serverless and horizontally scalable across any number of instances. No shared state.

### AD-15: Pre-parse body in Next.js route

Next.js App Router consumes the `Request` body stream before it reaches user code. `WebStandardStreamableHTTPServerTransport.handleRequest()` tries to read the body itself — causing "Body is unusable: Body has already been read".

**Fix:** The route handler calls `req.text()` to get the raw body, parses it as JSON, and passes `{ parsedBody }` as the second argument to `handleMcpRequest()`, which forwards it to `transport.handleRequest(request, { parsedBody })`. The transport uses the pre-parsed body instead of reading the stream.

### AD-16: Require both Accept headers

The MCP SDK's `WebStandardStreamableHTTPServerTransport` returns HTTP 406 unless the client sends `Accept: application/json, text/event-stream`. Real Kiro clients send this automatically. Test scripts must also include both.

---

## 6. Tools Exposed (8 total)

| # | Tool | Service | Rate limit | Existing handler |
|---|---|---|---|---|
| 1 | `search_repositories` | GitHubService | 60/hour | Yes (ported) |
| 2 | `search_repositories_semantic` | SemanticDiscoveryService | 30/hour | **New** |
| 3 | `analyze_repository` | ReposoulHunter | 20/hour | Yes (ported) |
| 4 | `get_repository_health` | ReposoulHunter | 20/hour | **New** |
| 5 | `generate_blueprint` | ReposoulHunter | 10/hour | Yes (ported) |
| 6 | `get_revival_recommendations` | ReposoulHunter | 10/hour | **New** |
| 7 | `analyze_forks` | ForkAnalyzer | 20/hour | Yes (ported) |
| 8 | `get_rate_limit` | GitHubService | unlimited | Yes (ported) |

**Not ported** (LOCAL_ONLY):
- `list_workspaces` — needs local filesystem / Supabase DB version (Phase 5)
- `get_workspace_status` — needs chokidar + simple-git (Phase 6 Local Agent)
- `report_task_*` — needs Supabase Realtime pub/sub (Phase 5)

---

## 7. Rate Limiting

Three categories, all 1-hour sliding windows:

| Category | Max/hour | Tools |
|---|---|---|
| `search` | 60 | search_repositories |
| `semantic` | 30 | search_repositories_semantic |
| `analysis` | 20 | analyze_repository, get_repository_health, analyze_forks |
| `blueprint` | 10 | generate_blueprint, get_revival_recommendations |
| `default` | 100 | get_rate_limit and any future tools |

Phase 2: in-memory Map (single-process, resets on restart).  
Phase 7: replace `store` Map with Redis `ZADD`/`ZCOUNT` for multi-instance.

---

## 8. Audit Logging

Every tool call writes an `AuditEntry` to `mcp_audit_logs` (Supabase) when:
- Supabase is configured (`NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set)
- The user is not `'anonymous'` (Phase 3: real userId from JWT)

Phase 2: all calls are `userId = 'anonymous'` → no audit writes yet. Phase 3 will populate real user IDs from OAuth JWT claims.

Audit entries never include raw arguments — only a 16-character SHA-256 hash of sorted argument JSON.

---

## 9. CORS

The route handles OPTIONS preflight and sets CORS headers on all responses:

| Header | Value |
|---|---|
| `Access-Control-Allow-Origin` | Caller's origin if in allowlist, else `*` |
| `Access-Control-Allow-Methods` | GET, POST, DELETE, OPTIONS |
| `Access-Control-Allow-Headers` | Content-Type, Authorization, x-github-token, Mcp-Session-Id |

Allowed origins: `https://kiro.dev`, `https://app.kiro.dev`, `vscode-webview://`, `http://localhost:3000`, `http://localhost:3001`.

---

## 10. Live Test Results

All 37 HTTP tests passed against the running Next.js dev server:

| Test group | Passed |
|---|---|
| Health endpoint (6 tests) | 6/6 |
| MCP initialize (5 tests) | 5/5 |
| tools/list (11 tests) | 11/11 |
| get_rate_limit call (4 tests) | 4/4 |
| search_repositories call (7 tests) | 7/7 |
| Error handling (1 test) | 1/1 |
| CORS preflight (3 tests) | 3/3 |

Key verified facts:
- `initialize` returns `protocolVersion: 2024-11-05`, `serverInfo.name: reposoul`
- `tools/list` returns exactly 8 tools, all with description and inputSchema
- `get_rate_limit` returns real GitHub remaining count (58) and REPOSOUL per-user counters
- `search_repositories` returns `total_count: 1136`, first result `railsware/upterm`
- Unknown tool returns `isError: true` with message `MCP error -32602: Tool nonexistent_tool not found`

---

## 11. How to Connect Kiro (Local Dev)

Add to `.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "reposoul-remote": {
      "url": "http://localhost:3000/api/mcp",
      "headers": {
        "Authorization": "Bearer ${env:GITHUB_TOKEN}"
      }
    }
  }
}
```

This connects Kiro to the HTTP transport instead of spawning a local process. Both `reposoul` (stdio) and `reposoul-remote` (HTTP) can coexist.

---

## 12. Known Limitations

1. **Anonymous user identity.** `userId = 'anonymous'` for all Phase 2 requests. Audit log writes are skipped. Rate limits are applied per anonymous bucket (all unauthenticated requests share the same counter). Phase 3 fixes this with JWT validation.

2. **In-memory rate limiter.** Resets on server restart. Not shared across Vercel instances. Redis upgrade required before production.

3. **Vercel timeout.** `generate_blueprint` and `analyze_repository` can exceed 10 seconds. `maxDuration = 60` is set but requires Vercel Pro. For Hobby plan, the MCP server must run on a persistent runtime (Railway, Render, Fly.io).

4. **No SSE streaming.** Stateless mode means no server-initiated messages. Long-running tools return only when complete.

5. **No session state.** Clients cannot maintain state across requests. Each MCP call is fully independent.

---

## 13. Acceptance Criteria Status

| Criterion | Status |
|---|---|
| Remote MCP initializes successfully | **IMPLEMENTED AND VERIFIED** — 200, protocolVersion 2024-11-05 |
| Tool discovery works | **IMPLEMENTED AND VERIFIED** — 8 tools returned |
| Permitted cloud tools execute | **IMPLEMENTED AND VERIFIED** — search, rate_limit tested live |
| Existing stdio server unchanged | **IMPLEMENTED AND VERIFIED** — src/mcp/server.ts not touched |

---

## 14. Next Phase Recommendations

**Phase 3 — OAuth Authorization** can begin.

Before Phase 3:
1. Verify which Kiro version is installed and what OAuth flow it uses (DCR vs pre-registered client)
2. Choose authorization server (Clerk machine-to-machine, Auth0, or custom)
3. Test connecting actual Kiro IDE to `http://localhost:3000/api/mcp` using the `.kiro/settings/mcp.json` config above

Phase 3 will:
- Add Protected Resource Metadata at `/.well-known/oauth-protected-resource`
- Add JWT validation middleware in `web/lib/mcp/server-http.ts`
- Replace `userId: 'anonymous'` with real user ID from token sub claim
- Replace `githubToken: process.env.GITHUB_TOKEN` with per-user OAuth token from Supabase profiles
- Enforce scope-per-tool
- Record authorization in `mcp_connections` table (already created in Phase 1)
