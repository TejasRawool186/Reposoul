# Kiro IDE Integration

## What Kiro integration provides

REPOSOUL integrates with Kiro IDE through three mechanisms:

1. **MCP tools** — REPOSOUL exposes 12 tools Kiro can call to discover repos, manage
   workspaces, and report task progress back to the dashboard
2. **Steering documents** — Repository context, coding standards, and architecture
   are loaded automatically into Kiro's context via `.kiro/steering/`
3. **Workspace instructions** — Each prepared workspace contains a `WORKSPACE.md` and
   `blueprint.md` that Kiro loads as onboarding context

## Setup

The MCP configuration is already present in `.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "reposoul": {
      "command": "node",
      "args": ["dist/mcp/server.js"],
      "env": {
        "GITHUB_TOKEN": "${env:GITHUB_TOKEN}"
      }
    }
  }
}
```

Build the MCP server before using it:

```bash
npm run build   # compiles src/ → dist/
```

## Available MCP tools (12)

| Tool | Description |
|---|---|
| `search_repositories` | Search GitHub for abandoned repositories |
| `analyze_repository` | Full REPOSOUL analysis — scores, recommendations |
| `generate_blueprint` | Revival blueprint (json/markdown/text) |
| `analyze_forks` | Fork ecosystem comparison |
| `get_rate_limit` | GitHub API quota check |
| `list_workspaces` | List registered REPOSOUL workspaces |
| `get_workspace_status` | Git + filesystem status snapshot |
| `report_task_started` | Publish task-started event (visible in dashboard) |
| `report_task_progress` | Publish progress update |
| `report_task_completed` | Publish task-completed event |
| `report_task_failed` | Publish task-failure event |
| `report_validation_result` | Run or record validation checks |

## Task reporting workflow

When Kiro works on a revival task, it uses MCP tools to report progress:

```
Kiro calls: report_task_started(workspace_id, "Update dependencies")
  → Event type: task_started
  → Appears in: Dashboard /workspaces/[id] Events tab

Kiro calls: report_task_progress(workspace_id, "Updated 12 of 24 packages")
  → Event type: task_progress

Kiro calls: report_task_completed(workspace_id, "All dependencies updated")
  → Event type: task_completed
```

These events appear in the REPOSOUL dashboard in real time via SSE.

## Opening a workspace in Kiro

1. Run `reposoul workspace owner/repo` from the CLI
2. Open the REPOSOUL dashboard → Workspaces
3. Click **Open in Kiro** on the workspace card
4. REPOSOUL calls `KiroLauncherService` which runs `kiro /path/to/workspace`
5. Kiro opens the directory and loads steering files automatically

## Troubleshooting

**MCP tools not appearing in Kiro**
- Run `npm run build` to ensure `dist/mcp/server.js` exists
- Check `GITHUB_TOKEN` is set in your environment
- Restart the Kiro MCP server from its configuration panel

**"Workspace not found" error from MCP tools**
- Run `reposoul workspace owner/repo` first to register the workspace
- Check `~/.reposoul/workspaces.json` for the registered entry

**Events not appearing in the dashboard**
- Ensure the Next.js development server is running (`cd web && npm run dev`)
- Check the browser Events tab on the workspace detail page for connection status
- Click Reconnect if the SSE connection was dropped
