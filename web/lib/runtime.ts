import { NextResponse } from 'next/server';

export type ExecutionEnvironment = 'vercel-serverless' | 'local-node';

/**
 * Returns true when running inside Vercel's hosted serverless environment.
 */
export function isVercelServerless(): boolean {
  return process.env.VERCEL === '1' || process.env.VERCEL === 'true';
}

export function getExecutionEnvironment(): ExecutionEnvironment {
  return isVercelServerless() ? 'vercel-serverless' : 'local-node';
}

/**
 * Standard 503 response for local-machine-only capabilities (git clone, chokidar,
 * Kiro launch, local test/build subprocesses) when accessed on hosted Vercel.
 */
export function localAgentUnavailableResponse(capability: string): NextResponse {
  return NextResponse.json(
    {
      error: `${capability} requires the REPOSOUL Local Agent running on your machine and cannot execute inside Vercel serverless functions.`,
      code: 'LOCAL_AGENT_REQUIRED',
      capability,
      environment: 'vercel-serverless',
      hint: 'Run the REPOSOUL CLI/dashboard locally (`npm run build && cd web && npm run dev`) or connect a paired local agent.',
    },
    { status: 503 },
  );
}

