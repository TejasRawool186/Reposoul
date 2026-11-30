# Security Overview — REPOSOUL

REPOSOUL adheres to strict least-privilege and untrusted-input boundaries across the CLI, MCP server, and Next.js dashboard.

See [`.github/SECURITY.md`](../../.github/SECURITY.md) for vulnerability reporting instructions and [Credential Handling](CREDENTIAL_HANDLING.md) for detailed implementation controls.

## Security Guarantees
1. **No Secret Exposure:** Private credentials are never placed in `NEXT_PUBLIC_*` environment variables, logged to stdout/stderr, or committed to Git.
2. **Untrusted Repository Handling:** Cloned repositories are treated as untrusted — REPOSOUL never auto-runs `npm install` or package lifecycle hooks, never follows symlinks during size/conflict scans, and caps subprocess execution output and timeouts.
3. **Command Injection Prevention:** All local git and validation commands execute via Node.js `execFile` with explicit argument arrays (no shell string interpolation).
4. **Path Traversal Protection:** Repository names are validated against `^[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+$` and paths are canonicalized via `path.resolve()`.
5. **Serverless Boundary Protection:** Local workspace and subprocess endpoints detect hosted Vercel (`VERCEL=1`) and refuse execution with `503 LOCAL_AGENT_REQUIRED`.
6. **HTTP Hardening:** `web/next.config.mjs` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, and `Cache-Control: no-store` on `/api/*`.

