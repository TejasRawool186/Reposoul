import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getReposoulHunter } from '@/lib/reposoul-server';
import { personalizeBlueprintWithGroq } from '@/lib/ai-blueprint';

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
    const deterministic = await hunter.generateBlueprint(repo);
    const blueprint = await personalizeBlueprintWithGroq(deterministic, repo, token);

    return NextResponse.json(blueprint);
  } catch (err: any) {
    console.error('[/api/blueprint]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'Blueprint generation failed' }, { status: 500 });
  }
}
