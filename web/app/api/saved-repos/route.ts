import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  try {
    const { SavedRepoService } = getDistModule('./services/saved-repo-service');
    const svc = new SavedRepoService();
    const list = svc.list();
    return NextResponse.json({ repos: list, total: list.length });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to list saved repos' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.repository?.full_name) {
      return NextResponse.json({ error: 'repository.full_name is required' }, { status: 400 });
    }
    const { SavedRepoService } = getDistModule('./services/saved-repo-service');
    const svc = new SavedRepoService();
    const entry = svc.save(body.repository, body.note ?? null, body.tags ?? []);
    return NextResponse.json({ repo: entry }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to save repo' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'id query param required' }, { status: 400 });
    const { SavedRepoService } = getDistModule('./services/saved-repo-service');
    const svc = new SavedRepoService();
    const removed = svc.remove(id);
    if (!removed) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed to remove' }, { status: 500 });
  }
}
