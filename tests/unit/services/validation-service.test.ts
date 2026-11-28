/**
 * Tests for ValidationService
 *
 * child_process.execFile is mocked — no real subprocesses run.
 * Real temp directories are used for filesystem checks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { ValidationService } from '../../../src/services/validation-service';

// ─── Mock child_process ───────────────────────────────────────────────────────

const { mockExecFile } = vi.hoisted(() => ({ mockExecFile: vi.fn() }));

vi.mock('child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('child_process')>();
  return { ...actual, execFile: mockExecFile };
});

function resolveExec(stdout = '') {
  mockExecFile.mockImplementation(
    (_cmd: string, _args: string[], _opts: any, cb: Function) =>
      cb(null, { stdout, stderr: '' }),
  );
}

function rejectExec(stderr: string, exitCode = 1) {
  mockExecFile.mockImplementation(
    (_cmd: string, _args: string[], _opts: any, cb: Function) => {
      const err: any = new Error('Command failed');
      err.stderr  = stderr;
      err.code    = exitCode;
      cb(err, { stdout: '', stderr });
    },
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTempWorkspace(files: string[] = []): string {
  const wsDir  = fs.mkdtempSync(path.join(os.tmpdir(), 'reposoul-val-'));
  const repoDir = path.join(wsDir, 'repo');
  fs.mkdirSync(repoDir, { recursive: true });
  for (const f of files) {
    const full = path.join(repoDir, f);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, '');
  }
  return wsDir;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ValidationService', () => {
  let wsDir: string;

  beforeEach(() => { vi.clearAllMocks(); });

  afterEach(() => {
    if (wsDir && fs.existsSync(wsDir)) {
      fs.rmSync(wsDir, { recursive: true, force: true });
    }
  });

  // ─── detectProjectType ──────────────────────────────────────────────────────

  describe('detectProjectType', () => {
    it('returns "unknown" when repo/ does not exist', () => {
      const svc = new ValidationService('ws-1', '/nonexistent/workspace');
      expect(svc.detectProjectType()).toBe('unknown');
    });

    it('detects "node" from package.json', () => {
      wsDir = makeTempWorkspace(['package.json']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('node');
    });

    it('detects "rust" from Cargo.toml', () => {
      wsDir = makeTempWorkspace(['Cargo.toml']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('rust');
    });

    it('detects "go" from go.mod', () => {
      wsDir = makeTempWorkspace(['go.mod']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('go');
    });

    it('detects "java" from pom.xml', () => {
      wsDir = makeTempWorkspace(['pom.xml']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('java');
    });

    it('detects "java" from build.gradle', () => {
      wsDir = makeTempWorkspace(['build.gradle']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('java');
    });

    it('detects "python" from requirements.txt', () => {
      wsDir = makeTempWorkspace(['requirements.txt']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('python');
    });

    it('detects "python" from pyproject.toml', () => {
      wsDir = makeTempWorkspace(['pyproject.toml']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('python');
    });

    it('node takes priority when package.json coexists with requirements.txt', () => {
      wsDir = makeTempWorkspace(['package.json', 'requirements.txt']);
      const svc = new ValidationService('ws-1', wsDir);
      expect(svc.detectProjectType()).toBe('node');
    });
  });

  // ─── Structural checks ─────────────────────────────────────────────────────

  describe('structural checks', () => {
    it('repo-exists check fails when repo/ is missing', async () => {
      const svc = new ValidationService('ws-1', '/nonexistent/ws');
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'repo-exists');
      expect(check?.pass).toBe(false);
      expect(check?.severity).toBe('high');
    });

    it('repo-exists check passes when repo/ exists', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'repo-exists');
      expect(check?.pass).toBe(true);
    });

    it('has-git check fails without .git directory', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'has-git');
      expect(check?.pass).toBe(false);
    });

    it('has-git check passes when .git directory exists', async () => {
      wsDir = makeTempWorkspace(['.git/config']);
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'has-git');
      expect(check?.pass).toBe(true);
    });

    it('has-readme check passes when README.md exists', async () => {
      wsDir = makeTempWorkspace(['README.md']);
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'has-readme');
      expect(check?.pass).toBe(true);
    });

    it('has-readme check fails when no README', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'has-readme');
      expect(check?.pass).toBe(false);
    });

    it('has-license check passes when LICENSE exists', async () => {
      wsDir = makeTempWorkspace(['LICENSE']);
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'has-license');
      expect(check?.pass).toBe(true);
    });

    it('no-conflicts check passes with no source files', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'no-conflicts');
      expect(check?.pass).toBe(true);
    });

    it('no-conflicts check fails when conflict markers exist', async () => {
      wsDir = makeTempWorkspace();
      const conflictFile = path.join(wsDir, 'repo', 'merge-conflict.ts');
      fs.writeFileSync(conflictFile, '<<<<<<< HEAD\nfoo\n=======\nbar\n>>>>>>> branch');

      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'no-conflicts');
      expect(check?.pass).toBe(false);
      expect(check?.detail).toContain('merge-conflict.ts');
    });
  });

  // ─── run() result shape ────────────────────────────────────────────────────

  describe('run() result shape', () => {
    it('returns all required fields', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });

      expect(result).toHaveProperty('workspaceId', 'ws-1');
      expect(result).toHaveProperty('projectType');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('passed');
      expect(result).toHaveProperty('failed');
      expect(result).toHaveProperty('checks');
      expect(result).toHaveProperty('warnings');
      expect(result).toHaveProperty('ranAt');
      expect(result).toHaveProperty('durationMs');
      expect(Array.isArray(result.checks)).toBe(true);
    });

    it('score is 0–100', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    });

    it('passed + failed = total checks', async () => {
      wsDir = makeTempWorkspace();
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: false, runTests: false, runLint: false });
      expect(result.passed + result.failed).toBe(result.checks.length);
    });

    it('warns when requireApproval=true and project type is known', async () => {
      wsDir = makeTempWorkspace(['package.json']);
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: true, runBuild: true, runTests: true, runLint: true });
      expect(result.warnings.some(w => w.includes('requireApproval'))).toBe(true);
    });

    it('warns when project type is unknown', async () => {
      wsDir = makeTempWorkspace(); // no package.json etc.
      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: false, runBuild: true, runTests: true, runLint: true });
      expect(result.warnings.some(w => w.includes('unknown'))).toBe(true);
    });
  });

  // ─── subprocess checks ─────────────────────────────────────────────────────

  describe('subprocess checks', () => {
    it('build check passes when npm run build exits 0', async () => {
      wsDir = makeTempWorkspace(['package.json']);
      resolveExec('Build complete');

      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: false, runBuild: true, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'subprocess-build');
      expect(check?.pass).toBe(true);
    });

    it('build check fails when npm run build exits non-zero', async () => {
      wsDir = makeTempWorkspace(['package.json']);
      rejectExec('error TS2304: Cannot find name');

      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: false, runBuild: true, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'subprocess-build');
      expect(check?.pass).toBe(false);
      expect(check?.detail).toContain('TS2304');
    });

    it('test check passes when npm test exits 0', async () => {
      wsDir = makeTempWorkspace(['package.json']);
      resolveExec('All tests passed');

      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: false, runBuild: false, runTests: true, runLint: false });
      const check = result.checks.find(c => c.id === 'subprocess-test');
      expect(check?.pass).toBe(true);
    });

    it('records durationMs on subprocess checks', async () => {
      wsDir = makeTempWorkspace(['package.json']);
      resolveExec('');

      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: false, runBuild: true, runTests: false, runLint: false });
      const check = result.checks.find(c => c.id === 'subprocess-build');
      expect(check?.durationMs).toBeGreaterThanOrEqual(0);
    });

    it('skips checks when runBuild/runTests/runLint are false', async () => {
      wsDir = makeTempWorkspace(['package.json']);
      resolveExec('');

      const svc = new ValidationService('ws-1', wsDir);
      const result = await svc.run({ requireApproval: false, runBuild: false, runTests: false, runLint: false });
      const subprocessChecks = result.checks.filter(c => c.id.startsWith('subprocess-'));
      expect(subprocessChecks).toHaveLength(0);
    });
  });
});
