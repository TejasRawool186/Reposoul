# Troubleshooting

## GitHub API rate limit errors

**Symptom:** `403 API rate limit exceeded` or searches return no results

**Fix:**
1. Create a GitHub token at https://github.com/settings/tokens
2. Add it to `.env`: `GITHUB_TOKEN=ghp_...`
3. Or enter it in the dashboard header / Settings page

Without a token: 60 requests/hour. With a token: 5,000 requests/hour.

## Dashboard API routes fail with "Cannot find module"

**Symptom:** Dashboard returns 500 with `Cannot find module './services/...'`

**Fix:**
```bash
# Build the CLI first — dashboard loads from dist/
npm run build
```

Then restart the Next.js dev server.

## Git clone fails in workspace command

**Symptom:** `reposoul workspace owner/repo` exits with clone error

**Common causes:**
- Repository does not exist or is private (check the URL manually)
- Network timeout — use `--max-size-mb 100` to limit clone size
- Repository is too large — use `--no-clone` to skip cloning

```bash
reposoul workspace owner/repo --no-clone          # blueprint only
reposoul workspace owner/repo --max-size-mb 200   # limit clone size
```

## MCP server not starting

**Symptom:** Kiro shows MCP server as disconnected

**Fix:**
```bash
npm run build                        # ensure dist/mcp/server.js exists
node dist/mcp/server.js              # test it starts (Ctrl+C to stop)
```

Check that `GITHUB_TOKEN` is in your shell environment:
```bash
echo $GITHUB_TOKEN   # Unix
echo %GITHUB_TOKEN%  # Windows
```

## Workspace monitor not receiving events

**Symptom:** Dashboard Events tab shows "disconnected" or no events appear

**Fix:**
1. Ensure the Next.js dev server is running: `cd web && npm run dev`
2. Click **Start watching** on the Overview tab (monitor is off by default)
3. If the SSE connection is in error state, click **Reconnect**
4. File events are debounced by 300 ms — rapid changes appear as batches

## Validation checks fail even after fixing issues

**Symptom:** "Build fails" check still fails after fixing code

**Fix:** The validation route runs in the workspace `repo/` directory. Ensure:
1. The cloned repository has `node_modules` installed (`npm install` in `repo/`)
2. The build command succeeds locally before triggering validation

## AI search returns no results

**Symptom:** `/discover` page shows empty results

**Fix:**
1. Check GitHub token is set (AI search also uses GitHub search)
2. Try a more specific query or fewer filters
3. If Groq key is not set, deterministic fallback is used — results are ranked
   by abandonment/revival scores rather than semantic similarity

## "Invalid repository format" error

**Symptom:** `reposoul workspace` or saved repos reject a repository name

**Fix:** Use `owner/repo` format (e.g. `facebook/react`), not a full GitHub URL.
Full URLs are accepted by the dashboard Quick Analyze input but not by all CLI commands.
