import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * GET /api/search-history
 */
export async function GET(_req: NextRequest) {
  try {
    const req2 = getRequire();
    const { SearchHistoryService } = req2('./services/search-history-service') as any;
    const svc = new SearchHistoryService();
    return NextResponse.json({ history: svc.list() });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}

/**
 * POST /api/search-history
 * Record a search. Body: { query, type?, resultsCount? }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body?.query) return NextResponse.json({ error: 'query required' }, { status: 400 });
    const req2 = getRequire();
    const { SearchHistoryService } = req2('./services/search-history-service') as any;
    const svc = new SearchHistoryService();
    const entry = svc.record(body.query, body.type ?? 'structured', body.resultsCount ?? 0);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message ?? 'Failed' }, { status: 500 });
  }
}

/**
 * DELETE /api/search-history  — clears all, or ?id= removes one
 */
export async function DELETE(req: NextRequest) {
  try {
    const req2 = getRequire();
    const { SearchHistoryService } = req2('./services/search-history-service') as any;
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
