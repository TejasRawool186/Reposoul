/**
 * Tests for ContributionReportService
 *
 * simple-git is mocked — no real git calls. Real temp dirs for fs checks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { ContributionReportService } from '../../../src/services/contribution-report';

// ─── Mock simple-git ─────────────────────────────────────────────────────────

const mockStatus   = vi.fn();
const mockLog      = vi.fn();
const mockRevparse = vi.fn();
const mockDiff     = vi.fn();

vi.mock('simple-git', () => ({
  simpleGit: vi.fn().mockReturnValue({
    status:   mockStatus,
    log:      mockLog,
    revparse: mockRevparse,
    diff:     mockDiff,
  }),
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeTempWorkspace(withGit = true): string {
  const wsDir   = fs.mkdtempSync(path.join(os.tmpdir(), 'reposoul-rel-'));
  const repoDir = path.join(wsDir, 'repo');
  fs.mkdirSync(repoDir, { recursive: true });
  if (withGit) {
    fs.mkdirSync(path.join(repoDir, '.git'), { recursive: true });
  }
  return wsDir;
}

function mockGitData(overrides: Partial<{
  status: any; log: any; branch: string; diff: string;
}> = {}) {
  mockStatus.mockResolvedValue(overrides.status ?? {
    modified: [], created: [], deleted: [], renamed: [], not_added: [],
  });
  mockLog.mockResolvedValue(overrides.log ?? { latest: { hash: 'abc123def456789' } });
  mockRevparse.mockResolvedValue(overrides.branch ?? 'revival/main\n');
  mockDiff.mockResolvedValue(overrides.diff ?? '');
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ContributionReportService', () => {
  let wsDir: string;

  beforeEach(() => { vi.clearAllMocks(); });

  afterEach(() => {
    if (wsDir && fs.existsSync(wsDir)) {
      fs.rmSync(wsDir, { recursive: true, force: true });
    }
  });

  // ─── Empty / missing repo ──────────────────────────────────────────────────

  describe('missing repository', () => {
    it('returns empty report when repo/ does not exist', async () => {
      wsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reposoul-empty-'));
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.totalFilesChanged).toBe(0);
      expect(report.changedFiles).toEqual([]);
      expect(report.warnings.some(w => w.includes('No git repository'))).toBe(true);
    });

    it('returns empty report when repo/ exists but has no .git', async () => {
      wsDir = makeTempWorkspace(false); // no .git
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.totalFilesChanged).toBe(0);
      expect(report.warnings.length).toBeGreaterThan(0);
    });
  });

  // ─── Report shape ──────────────────────────────────────────────────────────

  describe('report shape', () => {
    it('has all required fields', async () => {
      wsDir = makeTempWorkspace();
      mockGitData();
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report).toHaveProperty('workspaceId', 'ws-1');
      expect(report).toHaveProperty('repository', 'owner/repo');
      expect(report).toHaveProperty('generatedAt');
      expect(report).toHaveProperty('headCommit');
      expect(report).toHaveProperty('currentBranch');
      expect(report).toHaveProperty('changedFiles');
      expect(report).toHaveProperty('totalFilesChanged');
      expect(report).toHaveProperty('totalLinesAdded');
      expect(report).toHaveProperty('totalLinesRemoved');
      expect(report).toHaveProperty('prTitle');
      expect(report).toHaveProperty('prBody');
      expect(report).toHaveProperty('prSections');
      expect(report).toHaveProperty('warnings');
    });

    it('captures headCommit from git log', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({ log: { latest: { hash: 'deadbeef12345678' } } });
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');
      expect(report.headCommit).toBe('deadbeef12345678');
    });

    it('captures currentBranch from revparse', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({ branch: 'feature/revival\n' });
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');
      expect(report.currentBranch).toBe('feature/revival');
    });
  });

  // ─── Changed files ─────────────────────────────────────────────────────────

  describe('changed files', () => {
    it('lists modified files', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({
        status: {
          modified: ['src/index.ts', 'README.md'],
          created: [], deleted: [], renamed: [], not_added: [],
        },
      });

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.totalFilesChanged).toBe(2);
      const paths = report.changedFiles.map(f => f.path);
      expect(paths).toContain('src/index.ts');
      expect(paths).toContain('README.md');
      expect(report.changedFiles.every(f => f.status === 'modified')).toBe(true);
    });

    it('lists added and deleted files with correct status', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({
        status: {
          modified: [],
          created:  ['new-module.ts'],
          deleted:  ['old-file.js'],
          renamed:  [],
          not_added: [],
        },
      });

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      const added   = report.changedFiles.find(f => f.path === 'new-module.ts');
      const deleted = report.changedFiles.find(f => f.path === 'old-file.js');
      expect(added?.status).toBe('added');
      expect(deleted?.status).toBe('deleted');
    });

    it('lists untracked files', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({
        status: {
          modified: [], created: [], deleted: [], renamed: [],
          not_added: ['scratch.txt'],
        },
      });

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      const untracked = report.changedFiles.find(f => f.path === 'scratch.txt');
      expect(untracked?.status).toBe('untracked');
    });

    it('warns when there are no changes', async () => {
      wsDir = makeTempWorkspace();
      mockGitData(); // all-empty status

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.warnings.some(w => w.includes('No uncommitted changes'))).toBe(true);
    });
  });

  // ─── Diff stat parsing ──────────────────────────────────────────────────────

  describe('diff stat parsing', () => {
    it('parses lines added/removed from git diff --stat', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({
        status: {
          modified: ['src/index.ts'], created: [], deleted: [], renamed: [], not_added: [],
        },
        diff: ' src/index.ts | 12 ++++++++----\n 1 file changed, 8 insertions(+), 4 deletions(-)\n',
      });

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      const file = report.changedFiles.find(f => f.path === 'src/index.ts');
      expect(file?.linesAdded).toBe(8);
      expect(file?.linesRemoved).toBe(4);
    });

    it('aggregates total lines added/removed', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({
        status: {
          modified: ['a.ts', 'b.ts'], created: [], deleted: [], renamed: [], not_added: [],
        },
        diff: ' a.ts | 5 +++\n b.ts | 3 +--\n',
      });

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.totalLinesAdded).toBe(4);   // a.ts: 3+, b.ts: 1+
      expect(report.totalLinesRemoved).toBe(2); // a.ts: 0-, b.ts: 2-
    });
  });

  // ─── PR draft ───────────────────────────────────────────────────────────────

  describe('PR draft', () => {
    it('prTitle includes [Revival] prefix and repo name', async () => {
      wsDir = makeTempWorkspace();
      mockGitData();
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/my-repo');

      expect(report.prTitle).toContain('[Revival]');
      expect(report.prTitle).toContain('my-repo');
    });

    it('prBody has Summary section', async () => {
      wsDir = makeTempWorkspace();
      mockGitData();
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.prSections.some(s => s.title === 'Summary')).toBe(true);
      expect(report.prBody).toContain('## Summary');
    });

    it('prBody includes Changes section when files changed', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({
        status: {
          modified: ['src/app.ts'], created: [], deleted: [], renamed: [], not_added: [],
        },
      });

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.prSections.some(s => s.title === 'Changes')).toBe(true);
      expect(report.prBody).toContain('src/app.ts');
    });

    it('prBody has Testing section with checkboxes', async () => {
      wsDir = makeTempWorkspace();
      mockGitData();
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.prBody).toContain('## Testing');
      expect(report.prBody).toContain('[ ]');
    });

    it('prBody has Revival context section', async () => {
      wsDir = makeTempWorkspace();
      mockGitData({ log: { latest: { hash: 'abcdef123456' } } });
      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      expect(report.prBody).toContain('## Revival context');
      expect(report.prBody).toContain('abcdef123456'.slice(0, 12));
    });
  });

  // ─── Git failure ────────────────────────────────────────────────────────────

  describe('git failure', () => {
    it('returns empty report or warning when git status fails', async () => {
      wsDir = makeTempWorkspace();
      // All git calls fail — allSettled swallows individual rejections,
      // leaving empty status → "No uncommitted changes" warning
      mockStatus.mockRejectedValue(new Error('git command failed'));
      mockLog.mockRejectedValue(new Error('git command failed'));
      mockRevparse.mockRejectedValue(new Error('git command failed'));
      mockDiff.mockRejectedValue(new Error('git command failed'));

      const svc = new ContributionReportService('ws-1', wsDir);
      const report = await svc.generate('owner/repo');

      // Service degrades gracefully — no crash
      expect(report.totalFilesChanged).toBe(0);
      // Either "Git error" or "No uncommitted changes" is acceptable
      expect(report.warnings.length).toBeGreaterThan(0);
    });
  });
});
