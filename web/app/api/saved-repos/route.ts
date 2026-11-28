import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * GET /api/saved-repos
 * Returns all saved repositories.
 */
export async function GET(_req: NextRequest) {
  try {
    const req2 = getRequire();
    const { SavedRepoService } = req2('./services/saved-repo-service') as any;
    const svc = new SavedRepoService();
    return NextResponse.json({ repos: svc.list(), total: svc.list().length });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to list saved repos' }, { status: 500 });
  }
}

/**
 * POST /api/saved-repos
 * Save a repository. Body: { repository: GitHubRepository, note?, tags? }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.repository?.full_name) {
      return NextResponse.json({ error: 'repository.full_name is required' }, { status: 400 });
    }
    const req2 = getRequire();
    const { SavedRepoService } = req2('./services/saved-repo-service') as any;
    const svc = new SavedRepoService();
    const entry = svc.save(body.repository, body.note ?? null, body.tags ?? []);
    return NextResponse.json({ repo: entry }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to save repo' }, { status: 500 });
  }
}

/**
 * DELETE /api/saved-repos?id=<uuid>
 * Remove a saved repository by id.
 */
export async function DELETE(req: NextRequest) {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id query param required' }, { status: 400 });
    const req2 = getRequire();
    const { SavedRepoService } = req2('./services/saved-repo-service') as any;
    const svc = new SavedRepoService();
    const removed = svc.remove(id);
    if (!removed) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to remove' }, { status: 500 });
  }
}
