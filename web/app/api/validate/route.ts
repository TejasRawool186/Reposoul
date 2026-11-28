import { NextRequest, NextResponse } from 'next/server';
import { createRequire } from 'module';
import path from 'path';

function getRequire() {
  const distDir = path.resolve(process.cwd(), '..', 'dist');
  return createRequire(path.join(distDir, '__placeholder__.js'));
}

/**
 * GET /api/validate?repo=owner/repo
 *
 * Run REPOSOUL's revival validation checks against a repository.
 * Returns scored check results matching the CLI `reposoul validate` output.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('x-github-token') ?? '';
    const { searchParams } = new URL(req.url);
    const repo = searchParams.get('repo');

    if (!repo) {
      return NextResponse.json({ error: 'repo query param is required' }, { status: 400 });
    }

    const req2 = getRequire();
    const { ReposoulHunter } = req2('./reposoul') as any;

    const auth = token
      ? token.startsWith('gho_') || token.length > 100
        ? { oauthToken: token, tokenType: 'oauth' }
        : { token, tokenType: 'pat' }
      : {};

    const reposoul  = new ReposoulHunter(auth);
    const analysis  = await reposoul.analyzeRepository(repo);

    const checks = [
      {
        name: 'Has a license',
        pass: !!analysis.repository.license,
        severity: 'high' as const,
        detail: analysis.repository.license?.name ?? 'No license found',
      },
      {
        name: 'Revival potential above 30%',
        pass: analysis.revivalPotential >= 30,
        severity: 'high' as const,
        detail: `Revival potential: ${analysis.revivalPotential}%`,
      },
      {
        name: 'At least 10 stars',
        pass: analysis.repository.stargazers_count >= 10,
        severity: 'medium' as const,
        detail: `Stars: ${analysis.repository.stargazers_count}`,
      },
      {
        name: 'Repository is not disabled',
        pass: !analysis.repository.disabled,
        severity: 'high' as const,
        detail: analysis.repository.disabled ? 'Repository is disabled' : 'Repository is accessible',
      },
      {
        name: 'Has a description',
        pass: !!analysis.repository.description,
        severity: 'low' as const,
        detail: analysis.repository.description ?? 'No description',
      },
    ];

    const passed = checks.filter(c => c.pass).length;
    const score  = Math.round((passed / checks.length) * 100);

    return NextResponse.json({
      repository: repo,
      score,
      checks,
      passed,
      failed: checks.length - passed,
    });
  } catch (err: any) {
    console.error('[/api/validate]', err?.message);
    return NextResponse.json(
      { error: err?.message ?? 'Validation failed' },
      { status: 500 },
    );
  }
}
