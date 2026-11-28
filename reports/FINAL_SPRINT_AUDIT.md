# Final Sprint — Phase A Audit

**Date:** November 2026  
**Auditor:** Kiro agent  
**Baseline commit:** 881ff73

---

## 1. What was inspected

Every source file in `src/`, `web/`, `tests/`, `.kiro/`, and both `package.json` files.
Implementation reports in `reports/` were cross-checked against the actual code.

---

## 2. Confirmed implemented and working

| Area | Status |
|---|---|
| CLI — 13 commands | Complete |
| MCP server — 12 tools | Complete (event type bug — see below) |
| AI semantic discovery (Phase 1) | Complete |
| WorkspaceManager + registry (Phases 2–3) | Complete |
| KiroLauncherService (Phase 3) | Complete |
| chokidar file monitoring (Phase 4) | Complete |
| SSE event bus + globalEventService (Phase 4) | Complete |
| Dashboard — 9 pages (Phase 5) | Complete |
| ValidationService with subprocess guard (Phase 7) | Partially complete — approval bypass exists |
| ContributionReportService (Phase 7) | Complete |
| SavedRepoService + SearchHistoryService (Phase 8) | Complete |
| Settings page (Phase 8) | Complete |
| 473 tests passing | Verified |
| Build and typecheck clean | Verified |

---

## 3. Confirmed bugs requiring immediate fixes

### Bug A — `isVersionVulnerable()` always returns `true`

**File:** `src/services/dependency-analyzer.ts`  
**Impact:** Every dependency is reported as vulnerable regardless of actual version. All vulnerability findings are fabricated.  
**Evidence:** Method signature: `private isVersionVulnerable(version: string, vulnerableVersions: string): boolean` — the existing implementation returns `true` unconditionally.  
**Fix required:** Replace with semver range evaluation using the `semver` package (already a transitive dependency via `simple-git`). If `semver` is not available, evaluate `vulnerableVersions` patterns manually with well-tested logic and unit tests.

### Bug B — Task activity events use wrong event type

**File:** `src/mcp/handlers.ts`  
**Impact:** `report_task_started`, `report_task_progress`, `report_task_completed` all emit events with `type: 'git_commit'`. The dashboard `TasksTab` receives these as git events, not task events. The timeline is misleading.  
**Evidence:** Lines 139–180 of handlers.ts — `makeWorkspaceEvent(workspaceId, 'git_commit', ...)` for all three task methods.  
**Fix required:**
1. Add `task_started`, `task_progress`, `task_completed`, `task_failed`, `validation_started`, `validation_completed`, `validation_failed` to `WorkspaceEventType`.
2. Update `handlers.ts` to use the correct types.
3. Update `workspace-events.ts` `createStream` to register new event types.
4. Update dashboard `TasksTab` to render task events distinctly.

### Bug C — Groq key flows through the application server

**File:** `web/app/api/ai-search/route.ts`  
**Impact:** The `/discover` page sends `x-groq-api-key` header to the Next.js API route, which passes it to `SemanticDiscoveryService`. The key therefore transits the application server on every AI search. The settings page documentation incorrectly states "credentials never reach the application server."  
**Evidence:** `web/app/api/ai-search/route.ts` line: `const groqApiKey = req.headers.get('x-groq-api-key') ?? process.env.GROQ_API_KEY ?? ''`  
**Fix required:** Update settings page and documentation to accurately state the actual flow: the key is sent to the application server per-request, is not stored server-side, and is not logged. Remove the misleading claim. The pattern is acceptable; the documentation must match reality.

### Bug D — Validation approval bypass exists on the server

**File:** `web/app/api/workspaces/[id]/validate/route.ts`  
**Impact:** Client can send `{ requireApproval: false }` to bypass subprocess execution guard. The spec requires server-side enforcement.  
**Evidence:** `requireApproval: body.requireApproval !== false` — if the client sends `requireApproval: false`, subprocesses run.  
**Fix required:** Remove `requireApproval` from the client-readable body. The POST route should use an internal server-side policy flag, not a client-supplied boolean. The dashboard "Full validation" button should work through a separate `allowSubprocess: true` server-side route guard, not by passing the flag through the client.

### Bug E — Validation SSE event uses wrong type

**File:** `web/app/api/workspaces/[id]/validate/route.ts`  
**Impact:** Validation completion emits `type: 'git_commit'` on success and `type: 'error'` on failure. These do not distinguish validation from actual git activity.  
**Evidence:** `type: allPassed ? 'git_commit' : 'error'` — this is incorrect; a validation event is not a git commit.  
**Fix required:** Use `validation_completed` / `validation_failed` event types (after Bug B fix adds them).

---

## 4. Issues requiring documentation fixes only

### C-doc — Settings page credential flow claim
The `/settings` page states: "They are never sent to any server except the APIs you configure." This is inaccurate for the Groq key when AI search is used. Must be corrected to: "The Groq key is sent to the application server per AI search request and is not retained or logged."

### Local/cloud boundary
REPOSOUL has no cloud persistence and no remote agent. The `WorkspaceMonitorService` runs inside the Next.js API process (on the same machine as the developer). This architecture is valid for a local developer tool but must be clearly documented. It is not a limitation — it is a design choice.

---

## 5. Areas that do not exist yet (from the final sprint spec)

| Feature | Priority | Assessment |
|---|---|---|
| `/setup` guided onboarding wizard | High | Not present. High user value. |
| Tool integration adapter architecture | High | No `ToolIntegrationService`. ESLint/Prettier/npm-audit detection is absent. |
| Developer tools center / registry | High | No dedicated page or service. |
| Supabase / multi-user persistence | Medium | Not present. Local JSON is the only persistence. Document clearly. |
| Workflow CTAs connecting each stage | High | Existing pages exist but no explicit "Next step" buttons between Discover → Investigate → Blueprint → Workspace. |
| `docs/` folder with ARCHITECTURE.md etc. | Medium | Only `reports/` exists. Required for submission. |
| Security hardening: HTTP headers, CSRF | Medium | Next.js defaults only. No explicit `next.config.mjs` security headers. |
| E2E tests (Playwright) | Low | No Playwright setup. Unit tests cover critical paths. |
| Dedicated task event types | High | Bug B — fix immediately. |
| `isVersionVulnerable()` real logic | High | Bug A — fix immediately. |

---

## 6. Prioritized implementation plan

### Immediate (before any new features) — Bug fixes

1. Bug B — task event types (affects MCP, dashboard, monitoring)
2. Bug D — validation approval hardening (security)
3. Bug A — `isVersionVulnerable()` stub (data integrity)
4. Bug C/E — documentation correction + validation SSE event type

### High priority — New features

5. Workflow CTAs (Discover → Investigate → Blueprint → Workspace)
6. `/setup` guided onboarding
7. Tool integration adapter + npm audit + OSV integration
8. `docs/` folder with required documentation files

### Medium priority

9. Security HTTP headers in `next.config.mjs`
10. Supabase integration stubs (honest not-configured state)
11. Navigation improvements

### Lower priority (time-permitting)

12. E2E test skeleton
13. Architecture diagram

---

## 7. Architecture assessment

The existing architecture is sound and production-quality for a local developer tool:

- 24 TypeScript services with clean separation of concerns
- 473 unit tests, all passing
- Atomic file writes across all persistence services
- Argument-array subprocess calls throughout
- Chokidar + SSE event bus is a well-designed real-time layer
- `createRequire` pattern for Turbopack/CommonJS compatibility is a pragmatic solution

The main architectural gap is the missing **tool integration layer** (no adapter for external developer tools) and the absence of **workflow navigation** connecting the existing pages into a guided user journey.

---

## 8. Security assessment

| Concern | Status |
|---|---|
| Token in browser storage | Acceptable (sessionStorage/localStorage, not cookies) |
| Token never logged server-side | Verified — no `console.log` of token values |
| Groq key flows through server per request | True but not logged or stored — documentation fix needed |
| Subprocess requires approval | Partially enforced — Bug D must be fixed |
| `isVersionVulnerable()` always returns true | Fabricated findings — Bug A must be fixed |
| Path traversal validation | Implemented in WorkspaceManager + SavedRepoService |
| Atomic file writes | Implemented across all persistence services |
| Symlink skipping | Implemented in conflict scanner and size measurement |
| Clone size limit | Implemented (500 MB default) |
| No arbitrary shell strings | Verified throughout |
