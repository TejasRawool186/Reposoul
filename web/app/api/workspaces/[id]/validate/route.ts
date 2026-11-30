import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const body = await req.json().catch(() => ({}));
    const req2 = getRequire();
    const { WorkspaceRegistry }  = req2('./services/workspace-registry') as any;
    const { ValidationService }  = req2('./services/validation-service') as any;
    const { globalEventService } = req2('./services/workspace-events') as any;
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    registry.touch(id);
    const validator = new ValidationService(id, workspace.workspacePath);
    const result = await validator.run({
      runBuild:            body.runBuild  !== false,
      runTests:            body.runTests  !== false,
      runLint:             body.runLint   !== false,
      requireApproval:     false,
      subprocessTimeoutMs: typeof body.subprocessTimeoutMs === 'number'
        ? Math.min(body.subprocessTimeoutMs, 300_000) : 60_000,
    });
    result.repository = workspace.repository;
    const allPassed = result.failed === 0;
    globalEventService.push({
      id: require('crypto').randomUUID(), workspaceId: id,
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
  const { id } = await params;
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry } = req2('./services/workspace-registry') as any;
    const { ValidationService } = req2('./services/validation-service') as any;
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
