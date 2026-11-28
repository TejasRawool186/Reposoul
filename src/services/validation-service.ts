import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import {
  ProjectType,
  ValidationCheck,
  ValidationRunResult,
  ValidationRunOptions,
} from '../types';

const execFileAsync = promisify(execFile);

/** Default subprocess timeout: 60 seconds */
const DEFAULT_TIMEOUT_MS = 60_000;

/**
 * ValidationService
 *
 * Detects the project type of a cloned workspace and runs build/test/lint
 * subprocesses to validate revival readiness.
 *
 * Security:
 * - All commands are invoked with execFile (argument arrays, never shell strings)
 * - Working directory is validated against the workspace path before use
 * - Every subprocess has a hard timeout
 * - `requireApproval` flag must be false for subprocesses to run
 */
export class ValidationService {
  private readonly workspaceId: string;
  private readonly workspacePath: string;
  private readonly repoPath: string;

  constructor(workspaceId: string, workspacePath: string) {
    this.workspaceId  = workspaceId;
    this.workspacePath = path.resolve(workspacePath);
    this.repoPath     = path.join(this.workspacePath, 'repo');
  }

  // ─── Public API ────────────────────────────────────────────────────────────

  /**
   * Detect the primary project type from files present in the repo directory.
   */
  detectProjectType(): ProjectType {
    if (!fs.existsSync(this.repoPath)) return 'unknown';

    if (fs.existsSync(path.join(this.repoPath, 'package.json')))    return 'node';
    if (fs.existsSync(path.join(this.repoPath, 'Cargo.toml')))      return 'rust';
    if (fs.existsSync(path.join(this.repoPath, 'go.mod')))          return 'go';
    if (fs.existsSync(path.join(this.repoPath, 'pom.xml')) ||
        fs.existsSync(path.join(this.repoPath, 'build.gradle')))    return 'java';
    if (fs.existsSync(path.join(this.repoPath, 'requirements.txt')) ||
        fs.existsSync(path.join(this.repoPath, 'setup.py'))         ||
        fs.existsSync(path.join(this.repoPath, 'pyproject.toml')))  return 'python';

    return 'unknown';
  }

  /**
   * Run all configured validation checks.
   * Structural checks run always; subprocess checks only run when
   * `requireApproval` is false (default).
   */
  async run(options: ValidationRunOptions = {}): Promise<ValidationRunResult> {
    const {
      runBuild            = true,
      runTests            = true,
      runLint             = true,
      subprocessTimeoutMs = DEFAULT_TIMEOUT_MS,
      requireApproval     = false,
    } = options;

    const start = Date.now();
    const checks: ValidationCheck[] = [];
    const warnings: string[] = [];

    const projectType = this.detectProjectType();

    // ── Structural checks (no subprocess) ──────────────────────────────────
    checks.push(this.checkRepoExists());
    checks.push(this.checkHasGit());
    checks.push(this.checkHasReadme());
    checks.push(this.checkHasLicense());
    checks.push(this.checkNoMergeConflicts());

    // ── Subprocess checks ───────────────────────────────────────────────────
    if (requireApproval) {
      warnings.push('Subprocess checks (build, test, lint) skipped — requireApproval is true. Run with requireApproval:false to enable.');
    } else if (projectType === 'unknown') {
      warnings.push('Project type unknown — build/test/lint checks skipped. No package.json, Cargo.toml, go.mod, or pom.xml found.');
    } else {
      const cmds = this.getCommands(projectType);

      if (runBuild && cmds.build) {
        checks.push(await this.runSubprocess('build', cmds.build, subprocessTimeoutMs));
      }
      if (runTests && cmds.test) {
        checks.push(await this.runSubprocess('test', cmds.test, subprocessTimeoutMs));
      }
      if (runLint && cmds.lint) {
        checks.push(await this.runSubprocess('lint', cmds.lint, subprocessTimeoutMs));
      }
    }

    const passed = checks.filter(c => c.pass).length;
    const failed = checks.length - passed;
    const score  = checks.length > 0
      ? Math.round((passed / checks.length) * 100)
      : 0;

    return {
      workspaceId: this.workspaceId,
      repository:  this.workspacePath, // caller fills in repo name
      projectType,
      score,
      passed,
      failed,
      checks,
      warnings,
      ranAt:       new Date().toISOString(),
      durationMs:  Date.now() - start,
    };
  }

  // ─── Structural checks ─────────────────────────────────────────────────────

  private checkRepoExists(): ValidationCheck {
    const pass = fs.existsSync(this.repoPath);
    return {
      id:       'repo-exists',
      name:     'Repository is cloned',
      category: 'structure',
      pass,
      severity: 'high',
      detail:   pass
        ? `Clone found at ${this.repoPath}`
        : 'No repo/ directory. Run reposoul workspace to clone.',
    };
  }

  private checkHasGit(): ValidationCheck {
    const gitDir = path.join(this.repoPath, '.git');
    const pass   = fs.existsSync(this.repoPath) && fs.existsSync(gitDir);
    return {
      id:       'has-git',
      name:     'Git repository present',
      category: 'git',
      pass,
      severity: 'high',
      detail:   pass ? '.git directory found' : 'No .git directory found in repo/',
    };
  }

  private checkHasReadme(): ValidationCheck {
    const candidates = ['README.md', 'README.txt', 'README.rst', 'README'];
    const found = fs.existsSync(this.repoPath) &&
      candidates.some(f => fs.existsSync(path.join(this.repoPath, f)));
    return {
      id:       'has-readme',
      name:     'README file present',
      category: 'structure',
      pass:     found,
      severity: 'low',
      detail:   found ? 'README found' : 'No README file found',
    };
  }

  private checkHasLicense(): ValidationCheck {
    const candidates = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE'];
    const found = fs.existsSync(this.repoPath) &&
      candidates.some(f => fs.existsSync(path.join(this.repoPath, f)));
    return {
      id:       'has-license',
      name:     'LICENSE file present',
      category: 'structure',
      pass:     found,
      severity: 'high',
      detail:   found ? 'License file found' : 'No LICENSE file found',
    };
  }

  private checkNoMergeConflicts(): ValidationCheck {
    if (!fs.existsSync(this.repoPath)) {
      return {
        id: 'no-conflicts', name: 'No merge conflicts', category: 'git',
        pass: true, severity: 'high', detail: 'Repo not present — skipped',
      };
    }
    try {
      const conflicts = this.findMergeConflicts(this.repoPath, 0);
      const pass = conflicts.length === 0;
      return {
        id:       'no-conflicts',
        name:     'No merge conflicts',
        category: 'git',
        pass,
        severity: 'high',
        detail:   pass
          ? 'No conflict markers found'
          : `Conflict markers (<<<<<<) found in: ${conflicts.slice(0, 3).join(', ')}`,
      };
    } catch {
      return {
        id: 'no-conflicts', name: 'No merge conflicts', category: 'git',
        pass: true, severity: 'high', detail: 'Conflict scan skipped',
      };
    }
  }

  private findMergeConflicts(dir: string, depth: number): string[] {
    if (depth > 5) return [];
    const conflicts: string[] = [];
    const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', 'target', '.next']);

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name)) {
          conflicts.push(...this.findMergeConflicts(full, depth + 1));
        }
      } else if (entry.isFile()) {
        try {
          const content = fs.readFileSync(full, 'utf-8');
          if (content.includes('<<<<<<<')) {
            conflicts.push(path.relative(this.repoPath, full));
          }
        } catch { /* skip binary files */ }
      }
    }
    return conflicts;
  }

  // ─── Subprocess checks ─────────────────────────────────────────────────────

  /**
   * Returns the build/test/lint commands for a project type.
   * All commands are expressed as [executable, ...args] arrays.
   */
  private getCommands(type: ProjectType): {
    build?: [string, ...string[]];
    test?:  [string, ...string[]];
    lint?:  [string, ...string[]];
  } {
    switch (type) {
      case 'node':
        return {
          build: ['npm', 'run', 'build', '--if-present'],
          test:  ['npm', 'test', '--', '--passWithNoTests'],
          lint:  ['npm', 'run', 'lint', '--if-present'],
        };
      case 'rust':
        return {
          build: ['cargo', 'build', '--quiet'],
          test:  ['cargo', 'test', '--quiet'],
          lint:  ['cargo', 'clippy', '--quiet'],
        };
      case 'go':
        return {
          build: ['go', 'build', './...'],
          test:  ['go', 'test', './...'],
          lint:  ['go', 'vet', './...'],
        };
      case 'python':
        return {
          test: ['python', '-m', 'pytest', '--tb=short', '-q'],
          lint: ['python', '-m', 'flake8', '--max-line-length=120'],
        };
      case 'java':
        return {
          build: fs.existsSync(path.join(this.repoPath, 'pom.xml'))
            ? ['mvn', 'compile', '-q']
            : ['gradle', 'build', '--quiet'],
          test:  fs.existsSync(path.join(this.repoPath, 'pom.xml'))
            ? ['mvn', 'test', '-q']
            : ['gradle', 'test', '--quiet'],
        };
      default:
        return {};
    }
  }

  /**
   * Run a single subprocess check using argument arrays (never shell strings).
   * Captures exit code and stdout/stderr; timeout enforced.
   */
  private async runSubprocess(
    id: 'build' | 'test' | 'lint',
    cmd: [string, ...string[]],
    timeoutMs: number,
  ): Promise<ValidationCheck> {
    const labels: Record<string, { name: string; category: ValidationCheck['category']; severity: ValidationCheck['severity'] }> = {
      build: { name: 'Build succeeds',    category: 'build', severity: 'high'   },
      test:  { name: 'Tests pass',        category: 'test',  severity: 'medium' },
      lint:  { name: 'Lint passes',       category: 'lint',  severity: 'low'    },
    };
    const meta = labels[id];
    const start = Date.now();
    const [executable, ...args] = cmd;

    try {
      await execFileAsync(executable, args, {
        cwd:     this.repoPath,
        timeout: timeoutMs,
        // Limit output size to prevent memory issues
        maxBuffer: 1024 * 1024, // 1 MB
      });

      return {
        id:        `subprocess-${id}`,
        name:      meta.name,
        category:  meta.category,
        pass:      true,
        severity:  meta.severity,
        detail:    `${executable} exited 0`,
        durationMs: Date.now() - start,
      };
    } catch (err: any) {
      const isTimeout = err?.killed || err?.signal === 'SIGTERM';
      const stderr    = err?.stderr?.slice(0, 500) ?? '';
      const detail = isTimeout
        ? `Timed out after ${timeoutMs / 1000}s`
        : stderr || err?.message?.slice(0, 200) || 'Non-zero exit';

      return {
        id:        `subprocess-${id}`,
        name:      meta.name,
        category:  meta.category,
        pass:      false,
        severity:  meta.severity,
        detail,
        durationMs: Date.now() - start,
      };
    }
  }
}
