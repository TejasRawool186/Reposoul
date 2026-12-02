import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local workspace build/test/lint validation');
  }
  const { id } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    const { WorkspaceRegistry }  = getDistModule('./services/workspace-registry');
    const { ValidationService }  = getDistModule('./services/validation-service');
    const { globalEventService } = getDistModule('./services/workspace-events');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    registry.touch(id);
    const validator = new ValidationService(id, workspace.workspacePath);
    const result = await validator.run({
      runBuild:            body.runBuild !== false,
      runTests:            body.runTests !== false,
      runLint:             body.runLint  !== false,
      requireApproval:     true,  // SECURITY: never bypass approval — user must opt in to subprocess execution
      subprocessTimeoutMs: typeof body.subprocessTimeoutMs === 'number'
        ? Math.min(body.subprocessTimeoutMs, 300_000) : 60_000,
    });
    result.repository = workspace.repository;
    const allPassed = result.failed === 0;
    globalEventService.push({
      id: crypto.randomUUID(),
      workspaceId: id,
      type: allPassed ? 'validation_completed' : 'validation_failed',
      detail: `${result.passed}/${result.checks.length} checks passed (score: ${result.score})`,
      timestamp: new Date().toISOString(),
    });
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/validate POST]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Validation failed' }, { status: 500 });
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local workspace structural validation');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry } = getDistModule('./services/workspace-registry');
    const { ValidationService } = getDistModule('./services/validation-service');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    const validator = new ValidationService(id, workspace.workspacePath);
    const result = await validator.run({
      runBuild: false, runTests: false, runLint: false, requireApproval: true,
    });
    result.repository = workspace.repository;
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Validation failed' }, { status: 500 });
  }
}
