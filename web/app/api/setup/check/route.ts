import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import os from 'os';
import { isVercelServerless, localAgentUnavailableResponse } from '@/lib/runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const execFileAsync = promisify(execFile);

async function which(cmd: string): Promise<string | null> {
  const tool = os.platform() === 'win32' ? 'where' : 'which';
  try {
    const { stdout } = await execFileAsync(tool, [cmd], { timeout: 5_000 });
    return stdout.split(/\r?\n/)[0].trim() || null;
  } catch {
    return null;
  }
}

async function runVersion(cmd: string, args: string[]): Promise<string | null> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 5_000 });
    return (stdout || stderr).trim().split('\n')[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * GET /api/setup/check
 *
 * Returns a snapshot of the local environment required to run the REPOSOUL Local Agent.
 */
export async function GET(_req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (isVercelServerless()) {
    return localAgentUnavailableResponse('Local environment inspection (Node, Git, Kiro IDE)');
  }

  const [
    nodePath, gitPath, kiroPath, codePath,
    nodeVersion, gitVersion,
  ] = await Promise.all([
    which('node'),
    which('git'),
    which('kiro'),
    which('code'),
    runVersion('node', ['--version']),
    runVersion('git', ['--version']),
  ]);

  const nodeVersionNum = nodeVersion?.match(/v?(\d+)/)?.[1];
  const nodeMajor      = nodeVersionNum ? parseInt(nodeVersionNum, 10) : 0;

  const checks = [
    {
      id:     'node',
      label:  'Node.js',
      status: nodePath
        ? nodeMajor >= 18 ? 'ok' : 'needs-update'
        : 'missing',
      version:  nodeVersion,
      required: true,
      detail:   nodePath
        ? nodeMajor >= 18
          ? `Node.js ${nodeVersion} — ready`
          : `Node.js ${nodeVersion} detected, but v18+ is required`
        : 'Node.js not found on PATH',
      instructions: 'Download from https://nodejs.org/en/download',
    },
    {
      id:     'git',
      label:  'Git',
      status: gitPath ? 'ok' : 'missing',
      version: gitVersion,
      required: true,
      detail:   gitPath ? `Git detected: ${gitVersion}` : 'Git not found on PATH',
      instructions: 'Download from https://git-scm.com/downloads',
    },
    {
      id:     'kiro',
      label:  'Kiro IDE',
      status: kiroPath ? 'ok' : 'optional-missing',
      version: null,
      required: false,
      detail:   kiroPath
        ? `Kiro IDE detected at ${kiroPath}`
        : 'Kiro IDE not found. Required for workspace integration and MCP tools.',
      instructions: 'Install Kiro IDE from https://kiro.dev',
    },
    {
      id:     'vscode',
      label:  'VS Code (fallback editor)',
      status: codePath ? 'ok' : 'optional-missing',
      version: null,
      required: false,
      detail:   codePath
        ? `VS Code detected at ${codePath}`
        : 'VS Code not found. REPOSOUL will use Kiro IDE instead.',
      instructions: 'Download from https://code.visualstudio.com',
    },
  ];

  const allRequired = checks.filter(c => c.required).every(c => c.status === 'ok');

  return NextResponse.json({
    platform:   os.platform(),
    arch:       os.arch(),
    homedir:    os.homedir(),
    checks,
    ready:      allRequired,
    readyLevel: allRequired ? 'full' : 'partial',
  });
}
