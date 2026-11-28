# Getting Started with REPOSOUL

## Prerequisites

- Node.js 18 or later (`node --version`)
- npm 9 or later
- Git
- A GitHub personal access token (strongly recommended)
- Kiro IDE (optional — required for workspace integration)

## Installation

```bash
git clone https://github.com/TejasRawool186/Reposoul.git
cd Reposoul
npm install
npm run build
```

## Configuration

### GitHub token (required for useful rate limits)

```bash
# .env in the project root
GITHUB_TOKEN=ghp_your_token_here
```

Create a token at https://github.com/settings/tokens with `public_repo` scope.

### Groq API key (optional — enables AI semantic search)

```bash
# .env in the project root
GROQ_API_KEY=gsk_your_key_here
```

Get a free key at https://console.groq.com.

## Running the CLI

```bash
# Discover abandoned repositories
npx reposoul hunt --language typescript --min-stars 100

# Analyze a specific repository
npx reposoul analyze facebook/create-react-app

# Generate a revival blueprint
npx reposoul blueprint expressjs/express

# Create a workspace (clone + blueprint)
npx reposoul workspace jquery/jquery

# Validate a repository
npx reposoul validate facebook/create-react-app
```

## Running the Dashboard

```bash
# Build the CLI first (dashboard loads from dist/)
npm run build

cd web
npm install
npm run dev
```

Open http://localhost:3000

Use the **Setup** page (linked in the header) for a guided configuration walkthrough.

## Running the MCP server

The MCP server starts automatically when configured in Kiro:

```json
{
  "mcpServers": {
    "reposoul": {
      "command": "node",
      "args": ["dist/mcp/server.js"],
      "env": { "GITHUB_TOKEN": "${env:GITHUB_TOKEN}" }
    }
  }
}
```

This configuration is already present in `.kiro/settings/mcp.json`.

## Complete workflow

1. `reposoul hunt` — find an abandoned repository
2. `reposoul analyze owner/repo` — assess its condition
3. `reposoul blueprint owner/repo` — generate a revival plan
4. `reposoul workspace owner/repo` — clone it and create a workspace
5. Open the workspace in Kiro (from the dashboard Workspaces page)
6. Work on the codebase — changes appear in the dashboard in real time
7. `reposoul validate owner/repo` — check revival readiness
8. The dashboard release page generates a contribution report and PR draft
