import { NextRequest, NextResponse } from 'next/server';
import { getDistModule } from '@/lib/reposoul-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  try {
    const { SearchHistoryService } = getDistModule('./services/search-history-service');
    const svc = new SearchHistoryService();
    return NextResponse.json({ history: svc.list() });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.query) return NextResponse.json({ error: 'query required' }, { status: 400 });
    const { SearchHistoryService } = getDistModule('./services/search-history-service');
    const svc = new SearchHistoryService();
    const entry = svc.record(body.query, body.type ?? 'structured', body.resultsCount ?? 0);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { SearchHistoryService } = getDistModule('./services/search-history-service');
    const svc = new SearchHistoryService();
    const id = new URL(req.url).searchParams.get('id');
    if (id) {
      svc.remove(id);
    } else {
      svc.clear();
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}
