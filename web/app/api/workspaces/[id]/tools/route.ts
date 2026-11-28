import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * GET /api/workspaces/[id]/tools
 * Check availability of all registered tools for this workspace.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry }        = req2('./services/workspace-registry') as any;
    const { ToolIntegrationService }   = req2('./services/tool-integration-service') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${params.id}` }, { status: 404 });
    }

    const repoPath = `${workspace.workspacePath}/repo`;
    const svc      = new ToolIntegrationService();
    const checks   = await svc.checkAll(repoPath);

    return NextResponse.json({
      workspaceId: params.id,
      repoPath,
      tools: checks.map((c: any) => ({
        id:           c.tool.id,
        name:         c.tool.name,
        category:     c.tool.category,
        ecosystems:   c.tool.ecosystems,
        availability: c.availability,
        documentationUrl: c.tool.documentationUrl,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to check tools' }, { status: 500 });
  }
}

/**
 * POST /api/workspaces/[id]/tools
 * Run one or all tools. Body: { toolId?: string, timeoutMs?: number }
 * Requires the workspace to have a cloned repo/.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body = await req.json().catch(() => ({}));
    const req2 = getRequire();
    const { WorkspaceRegistry }        = req2('./services/workspace-registry') as any;
    const { ToolIntegrationService }   = req2('./services/tool-integration-service') as any;
    const { globalEventService }       = req2('./services/workspace-events') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${params.id}` }, { status: 404 });
    }

    const repoPath  = `${workspace.workspacePath}/repo`;
    const timeoutMs = typeof body.timeoutMs === 'number'
      ? Math.min(body.timeoutMs, 300_000)
      : 60_000;

    const svc = new ToolIntegrationService(timeoutMs);

    // Publish validation_started event
    globalEventService.push({
      id:          require('crypto').randomUUID(),
      workspaceId: params.id,
      type:        'validation_started',
      detail:      body.toolId ? `Running ${body.toolId}` : 'Running all tools',
      timestamp:   new Date().toISOString(),
    });

    let results: any[];
    if (body.toolId) {
      results = [await svc.runTool(body.toolId, repoPath, timeoutMs)];
    } else {
      results = await svc.runAll(repoPath, timeoutMs);
    }

    const totalFindings = results.reduce((s: number, r: any) => s + (r.findings?.length ?? 0), 0);
    const anyFailed     = results.some((r: any) => r.ran && r.exitCode !== 0);

    // Publish completion event
    globalEventService.push({
      id:          require('crypto').randomUUID(),
      workspaceId: params.id,
      type:        anyFailed ? 'validation_failed' : 'validation_completed',
      detail:      `${results.length} tool${results.length !== 1 ? 's' : ''} ran, ${totalFindings} finding${totalFindings !== 1 ? 's' : ''}`,
      timestamp:   new Date().toISOString(),
    });

    return NextResponse.json({ results, totalFindings });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Tool run failed' }, { status: 500 });
  }
}
