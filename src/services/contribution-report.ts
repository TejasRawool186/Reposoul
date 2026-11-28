import fs from 'fs';
import path from 'path';
import {
  ContributionReport,
  ContributionFile,
  PrSection,
} from '../types';

/**
 * ContributionReportService
 *
 * Generates a contribution report for a workspace: summarises changed files,
 * computes diff statistics, and builds a draft PR title + body.
 *
 * Uses simple-git for diff data. Falls back gracefully when git is unavailable.
 */
export class ContributionReportService {
  private readonly workspaceId: string;
  private readonly workspacePath: string;
  private readonly repoPath: string;

  constructor(workspaceId: string, workspacePath: string) {
    this.workspaceId   = workspaceId;
    this.workspacePath = path.resolve(workspacePath);
    this.repoPath      = path.join(this.workspacePath, 'repo');
  }

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Generate a full contribution report for the workspace.
   * Reads diff data from git, computes statistics, and builds a PR draft.
   */
  async generate(repository: string): Promise<ContributionReport> {
    const hasRepo = fs.existsSync(this.repoPath) &&
                    fs.existsSync(path.join(this.repoPath, '.git'));

    if (!hasRepo) {
      return this.emptyReport(repository, 'No git repository found in repo/');
    }

    try {
      const { simpleGit } = await import('simple-git');
      const git = simpleGit(this.repoPath, { timeout: { block: 15_000 } });

      const [statusResult, logResult, branchResult, diffStatResult] =
        await Promise.allSettled([
          git.status(),
          git.log(['-1']),
          git.revparse(['--abbrev-ref', 'HEAD']),
          git.diff(['--stat']),
        ]);

      const status      = statusResult.status      === 'fulfilled' ? statusResult.value      : null;
      const log         = logResult.status         === 'fulfilled' ? logResult.value         : null;
      const branch      = branchResult.status      === 'fulfilled' ? branchResult.value.trim() : null;
      const diffStat    = diffStatResult.status    === 'fulfilled' ? diffStatResult.value    : '';

      const headCommit    = log?.latest?.hash ?? null;
      const currentBranch = branch ?? null;

      // Build changed-files list from status
      const changedFiles: ContributionFile[] = [];
      const warnings: string[] = [];

      if (status) {
        this.addFiles(changedFiles, status.modified,  'modified');
        this.addFiles(changedFiles, status.created,   'added');
        this.addFiles(changedFiles, status.deleted,   'deleted');
        this.addFiles(changedFiles, status.not_added, 'untracked');
        status.renamed?.forEach(r => {
          changedFiles.push({
            path:         r.to ?? String(r),
            status:       'renamed',
            linesAdded:   0,
            linesRemoved: 0,
          });
        });
      }

      // Parse line counts from diff --stat
      this.applyDiffStat(changedFiles, diffStat);

      const totalLinesAdded   = changedFiles.reduce((s, f) => s + f.linesAdded,   0);
      const totalLinesRemoved = changedFiles.reduce((s, f) => s + f.linesRemoved, 0);

      if (changedFiles.length === 0) {
        warnings.push('No uncommitted changes found. Commit your revival work before generating a contribution report.');
      }

      // Build PR draft
      const { prTitle, prBody, prSections } = this.buildPrDraft(
        repository,
        currentBranch,
        headCommit,
        changedFiles,
        totalLinesAdded,
        totalLinesRemoved,
      );

      return {
        workspaceId:        this.workspaceId,
        repository,
        generatedAt:        new Date().toISOString(),
        headCommit,
        currentBranch,
        changedFiles,
        totalFilesChanged:  changedFiles.length,
        totalLinesAdded,
        totalLinesRemoved,
        prTitle,
        prBody,
        prSections,
        warnings,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return this.emptyReport(repository, `Git error: ${msg}`);
    }
  }

  // ─── PR draft builder ──────────────────────────────────────────────────────

  private buildPrDraft(
    repository: string,
    branch: string | null,
    headCommit: string | null,
    files: ContributionFile[],
    linesAdded: number,
    linesRemoved: number,
  ): { prTitle: string; prBody: string; prSections: PrSection[] } {
    const prTitle = `[Revival] Resurrect ${repository.split('/')[1]} — dependency updates, CI/CD, and documentation`;

    const sections: PrSection[] = [];

    // Summary
    sections.push({
      title:   'Summary',
      content: `This PR revives the abandoned \`${repository}\` repository. ` +
               `Changes were generated and validated using REPOSOUL — an open-source resurrection workbench.`,
    });

    // Changes
    if (files.length > 0) {
      const byStatus: Record<string, string[]> = {};
      for (const f of files) {
        (byStatus[f.status] = byStatus[f.status] ?? []).push(f.path);
      }
      const lines: string[] = [];
      if (byStatus['modified']?.length)  lines.push(`- Modified: ${byStatus['modified'].slice(0, 5).join(', ')}${byStatus['modified'].length > 5 ? ` and ${byStatus['modified'].length - 5} more` : ''}`);
      if (byStatus['added']?.length)     lines.push(`- Added: ${byStatus['added'].slice(0, 5).join(', ')}`);
      if (byStatus['deleted']?.length)   lines.push(`- Removed: ${byStatus['deleted'].slice(0, 5).join(', ')}`);

      sections.push({
        title:   'Changes',
        content: lines.join('\n') + `\n\n**${files.length} files changed, +${linesAdded} -${linesRemoved} lines**`,
      });
    }

    // Revival context
    sections.push({
      title:   'Revival context',
      content: `Generated with [REPOSOUL](https://github.com/TejasRawool186/Reposoul) on branch \`${branch ?? 'unknown'}\`.\n` +
               (headCommit ? `HEAD commit: \`${headCommit.slice(0, 12)}\`` : ''),
    });

    // Testing
    sections.push({
      title:   'Testing',
      content: '- [ ] All existing tests pass\n- [ ] New functionality is covered by tests\n- [ ] Manual smoke test completed',
    });

    const prBody = sections
      .map(s => `## ${s.title}\n\n${s.content}`)
      .join('\n\n---\n\n');

    return { prTitle, prBody, prSections: sections };
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────

  private addFiles(
    list: ContributionFile[],
    paths: string[],
    status: ContributionFile['status'],
  ): void {
    for (const p of paths) {
      list.push({ path: p, status, linesAdded: 0, linesRemoved: 0 });
    }
  }

  /**
   * Parse `git diff --stat` output and populate linesAdded/linesRemoved
   * on the matching ContributionFile entries.
   *
   * Example stat line: " src/index.ts | 12 +++---"
   */
  private applyDiffStat(files: ContributionFile[], stat: string): void {
    const lines = stat.split('\n');
    for (const line of lines) {
      const match = line.match(/^\s+(.+?)\s+\|\s+\d+\s+([+\-]+)/);
      if (!match) continue;
      const filePath = match[1].trim();
      const markers  = match[2];
      const added    = (markers.match(/\+/g) ?? []).length;
      const removed  = (markers.match(/-/g) ?? []).length;

      const entry = files.find(f => f.path === filePath || filePath.endsWith(f.path));
      if (entry) {
        entry.linesAdded   += added;
        entry.linesRemoved += removed;
      }
    }
  }

  private emptyReport(repository: string, warning: string): ContributionReport {
    return {
      workspaceId:       this.workspaceId,
      repository,
      generatedAt:       new Date().toISOString(),
      headCommit:        null,
      currentBranch:     null,
      changedFiles:      [],
      totalFilesChanged: 0,
      totalLinesAdded:   0,
      totalLinesRemoved: 0,
      prTitle:           `[Revival] ${repository.split('/')[1]}`,
      prBody:            '',
      prSections:        [],
      warnings:          [warning],
    };
  }
}
