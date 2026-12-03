import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getReposoulHunter } from '@/lib/reposoul-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const token = req.headers.get('x-github-token') ?? '';
    const repo = req.nextUrl.searchParams.get('repo');

    if (!repo || !repo.includes('/')) {
      return NextResponse.json({ error: 'repo parameter must be owner/name' }, { status: 400 });
    }

    const hunter = getReposoulHunter(token);
    const analysis = await hunter.analyzeRepository(repo);

    return NextResponse.json(analysis);
  } catch (err: any) {
    console.error('[/api/analyze]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Analysis failed' }, { status: 500 });
  }
}
