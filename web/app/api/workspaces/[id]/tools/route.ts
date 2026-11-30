import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local developer tool detection');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry }      = getDistModule('./services/workspace-registry');
    const { ToolIntegrationService } = getDistModule('./services/tool-integration-service');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    const repoPath = `${workspace.workspacePath}/repo`;
    const svc      = new ToolIntegrationService();
    const checks   = await svc.checkAll(repoPath);
    return NextResponse.json({
      workspaceId: id,
      repoPath,
      tools: checks.map((c: any) => ({
        id:               c.tool.id,
        name:             c.tool.name,
        category:         c.tool.category,
        ecosystems:       c.tool.ecosystems,
        availability:     c.availability,
        documentationUrl: c.tool.documentationUrl,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to check tools' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local developer tool execution');
  }
  const { id } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    const { WorkspaceRegistry }      = getDistModule('./services/workspace-registry');
    const { ToolIntegrationService } = getDistModule('./services/tool-integration-service');
    const { globalEventService }     = getDistModule('./services/workspace-events');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    const repoPath  = `${workspace.workspacePath}/repo`;
    const timeoutMs = typeof body.timeoutMs === 'number' ? Math.min(body.timeoutMs, 300_000) : 60_000;
    const svc       = new ToolIntegrationService(timeoutMs);
    globalEventService.push({
      id: crypto.randomUUID(),
      workspaceId: id,
      type: 'validation_started',
      detail: body.toolId ? `Running ${body.toolId}` : 'Running all tools',
      timestamp: new Date().toISOString(),
    });
    const results: any[] = body.toolId
      ? [await svc.runTool(body.toolId, repoPath, timeoutMs)]
      : await svc.runAll(repoPath, timeoutMs);
    const totalFindings = results.reduce((s: number, r: any) => s + (r.findings?.length ?? 0), 0);
    const anyFailed     = results.some((r: any) => r.ran && r.exitCode !== 0);
    globalEventService.push({
      id: crypto.randomUUID(),
      workspaceId: id,
      type: anyFailed ? 'validation_failed' : 'validation_completed',
      detail: `${results.length} tool${results.length !== 1 ? 's' : ''} ran, ${totalFindings} finding${totalFindings !== 1 ? 's' : ''}`,
      timestamp: new Date().toISOString(),
    });
    return NextResponse.json({ results, totalFindings });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Tool run failed' }, { status: 500 });
  }
}
