# Local REPOSOUL Agent Deployment & Architecture

## Why a Local Agent Is Required

Operations that touch a developer's local machine cannot execute inside hosted serverless functions:
- Cloning repositories onto local disk (`simple-git`)
- Watching live filesystem edits (`chokidar` + SSE)
- Inspecting uncommitted git diffs (`git status`, `git diff`)
- Launching Kiro IDE or VS Code (`KiroLauncherService`)
- Running local validation subprocesses (`npm test`, `npm run build`, `eslint`, `npm audit`, `cargo test`, `go test`, `pytest`)
- Serving the 12-tool stdio MCP server for Kiro IDE (`dist/mcp/server.js`)

## Running Full Workbench Locally

```bash
# 1. Build core CLI, services, and MCP server (outputs to dist/)
npm ci
npm run build

# 2. Start local web workbench connected to your local filesystem
cd web
npm ci
npm run dev   # or: npm run build && npm start
```

When running locally (`VERCEL` unset), all `/api/setup/check` and `/api/workspaces/**` routes execute directly against your local `~/.reposoul/` registry and cloned workspaces.

## Running CLI & MCP Server Standalone

```bash
# CLI
node dist/cli.js hunt --language typescript --min-stars 100
node dist/cli.js workspace owner/repo

# MCP server (configured in .kiro/settings/mcp.json)
node dist/mcp/server.js
```

## Security Model for Local-to-Cloud Communication

If exposing a local agent to a hosted dashboard in a future release, enforce:
1. **Explicit user pairing:** One-time short-lived pairing code bound to the authenticated Clerk user ID.
2. **Token authentication:** Every request from cloud to local agent must carry a signed bearer token (`Authorization: Bearer ...`) validated locally.
3. **Origin & host validation:** Bind local agent to `127.0.0.1` only (never `0.0.0.0` unauthenticated) and reject arbitrary shell commands.
4. **Workspace path sandboxing:** Restrict all filesystem/git operations strictly inside canonicalized `REPOSOUL_WORKSPACE_DIR` paths.

