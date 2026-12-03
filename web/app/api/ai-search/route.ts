import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { buildGitHubAuth, getDistModule } from '@/lib/reposoul-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const token = req.headers.get('x-github-token') ?? '';
    // SECURITY: Groq key must come from server env only — never from client headers
    const groqApiKey = process.env.GROQ_API_KEY ?? '';

    const body = await req.json();
    const { query, maxResults = 12, analyzeAll = false } = body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return NextResponse.json({ error: 'query is required' }, { status: 400 });
    }

    const { GitHubService }            = getDistModule('./services/github');
    const { RepositoryAnalyzer }       = getDistModule('./services/analyzer');
    const { SemanticDiscoveryService } = getDistModule('./services/semantic-discovery');

    const githubAuth = buildGitHubAuth(token);
    const github     = new GitHubService(githubAuth);
    const analyzer = new RepositoryAnalyzer(github);

    const discovery = new SemanticDiscoveryService(github, analyzer, {
      aiConfig: groqApiKey ? { groqApiKey } : {},
      maxCandidates: 30,
      maxResults: Math.min(Number(maxResults) || 12, 24),
      analyzeAll: Boolean(analyzeAll),
    });

    const result = await discovery.search(query.trim());

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[/api/ai-search]', err?.message);
    return NextResponse.json({ error: err?.message ?? 'AI search failed' }, { status: 500 });
  }
}
