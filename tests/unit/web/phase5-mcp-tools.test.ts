import { describe, it, expect } from 'vitest';
import {
  getRequiredScopeForTool,
  hasRequiredScope,
  REMOTE_MCP_SCOPES,
} from '../../../web/lib/oauth/scopes';

describe('Phase 5 Cloud Workspace & Task MCP Tool Scopes', () => {
  it('maps workspace, task, and validation tools to their required scopes', () => {
    expect(getRequiredScopeForTool('list_workspaces')).toBe('workspaces:read');
    expect(getRequiredScopeForTool('get_workspace_status')).toBe('workspaces:read');
    expect(getRequiredScopeForTool('report_task_started')).toBe('tasks:execute');
    expect(getRequiredScopeForTool('report_task_progress')).toBe('tasks:execute');
    expect(getRequiredScopeForTool('report_task_completed')).toBe('tasks:execute');
    expect(getRequiredScopeForTool('report_task_failed')).toBe('tasks:execute');
    expect(getRequiredScopeForTool('report_validation_result')).toBe('validation:run');
  });

  it('enforces scope separation between read, workspace, task, and validation tools', () => {
    expect(hasRequiredScope(['repos:read'], 'list_workspaces')).toBe(false);
    expect(hasRequiredScope(['workspaces:read'], 'list_workspaces')).toBe(true);
    expect(hasRequiredScope(['workspaces:read'], 'report_task_started')).toBe(false);
    expect(hasRequiredScope(['tasks:execute'], 'report_task_started')).toBe(true);
    expect(hasRequiredScope(['tasks:execute'], 'report_validation_result')).toBe(false);
    expect(hasRequiredScope(['validation:run'], 'report_validation_result')).toBe(true);
  });

  it('advertises Phase 5 scopes in REMOTE_MCP_SCOPES', () => {
    expect(REMOTE_MCP_SCOPES).toContain('workspaces:read');
    expect(REMOTE_MCP_SCOPES).toContain('tasks:execute');
    expect(REMOTE_MCP_SCOPES).toContain('validation:run');
  });
});

