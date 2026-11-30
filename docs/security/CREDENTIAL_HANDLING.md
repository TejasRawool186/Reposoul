# Security

## Credential handling

| Credential | Storage | Server exposure |
|---|---|---|
| GitHub token (PAT/OAuth) | Browser `sessionStorage` | Sent as `x-github-token` header per request; never stored server-side or logged |
| Groq API key | Browser `localStorage` | Sent as `x-groq-api-key` header per AI search request; not stored server-side, not logged |
| `GITHUB_TOKEN` (CLI/MCP) | `.env` file (git-ignored) | Process environment only |
| `GROQ_API_KEY` (CLI/server) | `.env` file (git-ignored) | Process environment only |

## Subprocess execution

REPOSOUL executes subprocesses (build, test, lint) only under these conditions:

1. The workspace POST `/api/workspaces/[id]/validate` route is called — the
   server-side code uses `requireApproval: false` internally (the client cannot
   override this via request body)
2. The user explicitly clicks "Full validation" in the dashboard
3. All commands are invoked via `execFile` with argument arrays — no shell
   string interpolation of untrusted input
4. Every subprocess has a hard timeout (default 60 s, max 300 s)
5. Output is capped at 1 MB per command

**Repository content is treated as untrusted.** REPOSOUL does not:
- Run `npm install` or any package lifecycle scripts automatically
- Execute files from the cloned repository
- Follow symlinks in size measurements or conflict scanning

## Path security

- All workspace paths are `path.resolve()`'d before use
- Repository names are validated against `^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$`
  before being used in git clone URLs
- Saved repository `full_name` values are validated against the same regex
- `WorkspaceRegistry` paths are canonicalised on every read/write

## HTTP security headers

Applied to all responses via `next.config.mjs`:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- API routes: `Cache-Control: no-store`

## Dependency security

```bash
npm audit --omit=dev
```

Run `npm audit --omit=dev` in both root and `web/` regularly to monitor upstream production advisories (for example `simple-git`, `uuid`, and `zod`), as well as dev-only advisories (such as Vitest's `tinypool`).

## Reporting vulnerabilities

Report security issues privately to the maintainers before creating public issues.
See [.github/SECURITY.md](../../.github/SECURITY.md) and [SECURITY_OVERVIEW.md](SECURITY_OVERVIEW.md).
