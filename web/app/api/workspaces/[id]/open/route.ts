import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Launching Kiro IDE / local editor');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry }   = getDistModule('./services/workspace-registry');
    const { KiroLauncherService } = getDistModule('./services/kiro-launcher');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    registry.touch(id);
    const launcher = new KiroLauncherService();
    const result   = await launcher.open(workspace.workspacePath);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error, workspacePath: result.workspacePath },
        { status: 422 },
      );
    }
    return NextResponse.json({
      success:       true,
      editor:        result.editor,
      editorPath:    result.editorPath,
      workspacePath: result.workspacePath,
    });
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/open POST]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed to open workspace' }, { status: 500 });
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local editor detection');
  }
  const { id } = await params;
  try {
    const { WorkspaceRegistry }   = getDistModule('./services/workspace-registry');
    const { KiroLauncherService } = getDistModule('./services/kiro-launcher');
    const registry  = new WorkspaceRegistry();
    const workspace = registry.get(id);
    if (!workspace) {
      return NextResponse.json({ error: `Workspace not found: ${id}` }, { status: 404 });
    }
    const launcher = new KiroLauncherService();
    const [editors, isKiro] = await Promise.all([
      launcher.detectEditors(),
      launcher.isKiroInstalled(),
    ]);
    return NextResponse.json({
      workspaceId:      id,
      workspacePath:    workspace.workspacePath,
      isKiroInstalled:  isKiro,
      availableEditors: editors.map((e: any) => ({
        name:   e.name,
        isKiro: e.isKiro,
        path:   e.path,
      })),
    });
  } catch (err: any) {
    console.error('[/api/workspaces/[id]/open GET]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Failed to check editor' }, { status: 500 });
  }
}
