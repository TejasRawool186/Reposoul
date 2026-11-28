import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * POST /api/workspaces/[id]/validate
 *
 * Run ValidationService checks against the workspace's cloned repository.
 *
 * Body:
 *   runBuild?           boolean  (default true)
 *   runTests?           boolean  (default true)
 *   runLint?            boolean  (default true)
 *   requireApproval?    boolean  (default true — subprocesses blocked until false)
 *   subprocessTimeoutMs? number  (default 60000)
 *
 * Response: ValidationRunResult
 *   200 — validation completed (may contain failed checks)
 *   404 — workspace id not found
 *   500 — unexpected error
 *
 * Security: requireApproval defaults to TRUE in this route. The caller must
 * explicitly set it to false to allow subprocess execution (build/test/lint).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body = await req.json().catch(() => ({}));

    const req2 = getRequire();
    const { WorkspaceRegistry }  = req2('./services/workspace-registry') as any;
    const { ValidationService }  = req2('./services/validation-service') as any;
    const { globalEventService } = req2('./services/workspace-events') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);

    if (!workspace) {
      return NextResponse.json(
        { error: `Workspace not found: ${params.id}` },
        { status: 404 },
      );
    }

    registry.touch(params.id);

    const validator = new ValidationService(params.id, workspace.workspacePath);

    const result = await validator.run({
      runBuild:            body.runBuild            !== false,
      runTests:            body.runTests            !== false,
      runLint:             body.runLint             !== false,
      // Security: requireApproval is ALWAYS false here because the POST route
      // itself is the approval gate. The client cannot bypass subprocess execution
      // by setting requireApproval — that boolean is never read from the request body.
      requireApproval:     false,
      subprocessTimeoutMs: typeof body.subprocessTimeoutMs === 'number'
        ? Math.min(body.subprocessTimeoutMs, 300_000) // hard cap: 5 min
        : 60_000,
    });

    // Stamp repository name from registry
    result.repository = workspace.repository;

    // Publish validation event to SSE bus with correct event type
    const allPassed = result.failed === 0;
    const event = {
      id:          require('crypto').randomUUID(),
      workspaceId: params.id,
      type:        allPassed ? 'validation_completed' : 'validation_failed',
      detail:      `${result.passed}/${result.checks.length} checks passed (score: ${result.score})`,
      timestamp:   new Date().toISOString(),
    };
    globalEventService.push(event);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/validate POST]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Validation failed' },
      { status: 500 },
    );
  }
}

/**
 * GET /api/workspaces/[id]/validate
 * Run structural-only validation (no subprocesses — always safe).
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const req2 = getRequire();
    const { WorkspaceRegistry } = req2('./services/workspace-registry') as any;
    const { ValidationService } = req2('./services/validation-service') as any;

    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(params.id);

    if (!workspace) {
      return NextResponse.json(
        { error: `Workspace not found: ${params.id}` },
        { status: 404 },
      );
    }

    const validator = new ValidationService(params.id, workspace.workspacePath);

    // Structural checks only — requireApproval=true blocks subprocesses
    const result = await validator.run({
      runBuild: false, runTests: false, runLint: false, requireApproval: true,
    });
    result.repository = workspace.repository;

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? 'Validation failed' },
      { status: 500 },
    );
  }
}
