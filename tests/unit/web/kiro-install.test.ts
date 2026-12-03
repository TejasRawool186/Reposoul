import { describe, it, expect } from 'vitest';
import {
  assertNoCredentialsInInstallUrl,
  buildKiroInstallLinks,
  buildKiroMcpConfig,
  KIRO_DEEP_LINK_BASE,
  KIRO_WEB_INSTALL_BASE,
  REMOTE_MCP_TOOLS,
} from '../../../web/lib/kiro-install';

describe('Kiro One-Click Install Link Generator (Phase 4)', () => {
  it('generates official kiro.dev web launch and kiro:// deep link URLs', () => {
    const links = buildKiroInstallLinks({
      mcpServerUrl: 'https://api.reposoul.com/api/mcp/',
    });

    expect(links.serverName).toBe('REPOSOUL');
    expect(links.config).toEqual({
      url:         'https://api.reposoul.com/api/mcp',
      disabled:    false,
      autoApprove: [],
    });
    expect(links.installUrl.startsWith(`${KIRO_WEB_INSTALL_BASE}?name=REPOSOUL&config=`)).toBe(true);
    expect(links.deepLinkUrl.startsWith(`${KIRO_DEEP_LINK_BASE}?name=REPOSOUL&config=`)).toBe(true);

    const parsed = new URL(links.installUrl);
    expect(parsed.searchParams.get('name')).toBe('REPOSOUL');
    expect(JSON.parse(parsed.searchParams.get('config')!)).toEqual(links.config);
  });

  it('never includes headers, env, tokens, or credentials in generated URLs', () => {
    const links = buildKiroInstallLinks({
      mcpServerUrl: 'http://localhost:3000/api/mcp',
    });

    const decoded = decodeURIComponent(links.installUrl);
    expect(decoded).not.toContain('headers');
    expect(decoded).not.toContain('Authorization');
    expect(decoded).not.toContain('Bearer');
    expect(decoded).not.toContain('GITHUB_TOKEN');
    expect(() => assertNoCredentialsInInstallUrl(links.installUrl)).not.toThrow();
  });

  it('rejects URLs with embedded credentials, query strings, or invalid protocols', () => {
    expect(() =>
      buildKiroMcpConfig('https://user:secret@api.reposoul.com/api/mcp'),
    ).toThrow(/credentials/i);
    expect(() =>
      buildKiroMcpConfig('https://api.reposoul.com/api/mcp?token=ghp_12345'),
    ).toThrow(/query/i);
    expect(() =>
      buildKiroMcpConfig('javascript:alert(1)'),
    ).toThrow(/protocol/i);
    expect(() =>
      assertNoCredentialsInInstallUrl('https://kiro.dev/launch/mcp/add?token=gho_secret123'),
    ).toThrow(/Security violation/i);
  });

  it('exposes all 15 remote MCP tools across Discovery, Analysis, Workspaces, Tasks, and Validation', () => {
    expect(REMOTE_MCP_TOOLS).toHaveLength(15);
    expect(REMOTE_MCP_TOOLS.map((t) => t.name)).toEqual([
      'search_repositories',
      'search_repositories_semantic',
      'get_repository_health',
      'get_rate_limit',
      'analyze_repository',
      'analyze_forks',
      'get_revival_recommendations',
      'generate_blueprint',
      'list_workspaces',
      'get_workspace_status',
      'report_task_started',
      'report_task_progress',
      'report_task_completed',
      'report_task_failed',
      'report_validation_result',
    ]);
  });
});

