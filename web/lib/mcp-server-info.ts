/**
 * Shared MCP server metadata — used by health endpoint and integration UI.
 * Kept in web/lib/ so it doesn't require loading dist/.
 */
export const MCP_SERVER_INFO = {
  name:        'reposoul',
  version:     '2.0.0',
  description: 'REPOSOUL — Open Source Resurrection Workbench',
} as const;
