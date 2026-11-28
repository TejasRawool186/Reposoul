import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';

const execFileAsync = promisify(execFile);

/** Supported integration categories */
export type ToolCategory =
  | 'static-analysis'
  | 'security'
  | 'testing'
  | 'dependency'
  | 'formatting'
  | 'ci-cd';

/** Ecosystems a tool supports */
export type ToolEcosystem =
  | 'node'
  | 'python'
  | 'rust'
  | 'go'
  | 'java'
  | 'universal';

/** Installation status of a tool */
export type ToolAvailability =
  | 'available'
  | 'not-installed'
  | 'needs-config'
  | 'unsupported';

/** A single finding from a tool run */
export interface ToolFinding {
  ruleId: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  file?: string;
  line?: number;
  column?: number;
  source: string;
}

/** Result of a tool execution */
export interface ToolResult {
  toolId: string;
  toolName: string;
  availability: ToolAvailability;
  ran: boolean;
  exitCode: number | null;
  findings: ToolFinding[];
  summary: string;
  durationMs: number;
  error: string | null;
}

/** Tool adapter definition */
export interface ToolAdapter {
  id: string;
  name: string;
  category: ToolCategory;
  ecosystems: ToolEcosystem[];
  command: string;
  documentationUrl: string;
  /** Check if the tool is installed */
  checkAvailability(repoPath: string): Promise<ToolAvailability>;
  /** Run the tool and return normalised findings */
  run(repoPath: string, timeoutMs: number): Promise<ToolResult>;
}

// ─── npm audit adapter ────────────────────────────────────────────────────────

class NpmAuditAdapter implements ToolAdapter {
  id = 'npm-audit';
  name = 'npm audit';
  category: ToolCategory = 'security';
  ecosystems: ToolEcosystem[] = ['node'];
  command = 'npm';
  documentationUrl = 'https://docs.npmjs.com/cli/v10/commands/npm-audit';

  async checkAvailability(repoPath: string): Promise<ToolAvailability> {
    if (!fs.existsSync(path.join(repoPath, 'package.json'))) return 'unsupported';
    // npm is usually available with Node.js
    const result = await resolveCommand('npm');
    return result ? 'available' : 'not-installed';
  }

  async run(repoPath: string, timeoutMs: number): Promise<ToolResult> {
    const start = Date.now();
    try {
      const { stdout } = await execFileAsync(
        'npm', ['audit', '--json', '--audit-level=info'],
        { cwd: repoPath, timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024 },
      );

      const data = JSON.parse(stdout);
      const findings: ToolFinding[] = [];

      // npm audit JSON format varies between npm v6 and v7+
      const vulns = data.vulnerabilities ?? data.advisories ?? {};
      for (const [name, vuln] of Object.entries(vulns as Record<string, any>)) {
        const severity = vuln.severity ?? 'moderate';
        findings.push({
          ruleId:   `npm-${name}`,
          severity: severity === 'critical' || severity === 'high' ? 'error'
                  : severity === 'moderate' ? 'warning' : 'info',
          message:  `${name}@${vuln.range ?? vuln.version ?? 'unknown'}: ${vuln.title ?? vuln.name ?? name}`,
          source:   'npm audit',
        });
      }

      const totalVulns = findings.length;
      return {
        toolId: this.id, toolName: this.name,
        availability: 'available', ran: true,
        exitCode: 0,
        findings,
        summary: totalVulns === 0
          ? 'No vulnerabilities detected by npm audit.'
          : `${totalVulns} vulnerability${totalVulns !== 1 ? 'ies' : ''} found.`,
        durationMs: Date.now() - start,
        error: null,
      };
    } catch (err: any) {
      // npm audit exits non-zero when vulnerabilities are found (npm v6+)
      // Try to parse stdout anyway
      try {
        const data = JSON.parse(err.stdout ?? '{}');
        const vulns = data.vulnerabilities ?? data.advisories ?? {};
        const findings: ToolFinding[] = [];
        for (const [name, vuln] of Object.entries(vulns as Record<string, any>)) {
          const severity = vuln.severity ?? 'moderate';
          findings.push({
            ruleId:  `npm-${name}`,
            severity: severity === 'critical' || severity === 'high' ? 'error'
                    : severity === 'moderate' ? 'warning' : 'info',
            message: `${name}@${vuln.range ?? vuln.version ?? 'unknown'}: ${vuln.title ?? name}`,
            source:  'npm audit',
          });
        }
        return {
          toolId: this.id, toolName: this.name,
          availability: 'available', ran: true,
          exitCode: err.code ?? 1,
          findings,
          summary: `${findings.length} vulnerability${findings.length !== 1 ? 'ies' : ''} found by npm audit.`,
          durationMs: Date.now() - start,
          error: null,
        };
      } catch {
        return notRun(this.id, this.name, `npm audit failed: ${err.message?.slice(0, 200) ?? 'unknown error'}`, start);
      }
    }
  }
}

// ─── ESLint adapter ───────────────────────────────────────────────────────────

class EslintAdapter implements ToolAdapter {
  id = 'eslint';
  name = 'ESLint';
  category: ToolCategory = 'static-analysis';
  ecosystems: ToolEcosystem[] = ['node'];
  command = 'eslint';
  documentationUrl = 'https://eslint.org/docs/latest/';

  async checkAvailability(repoPath: string): Promise<ToolAvailability> {
    if (!fs.existsSync(path.join(repoPath, 'package.json'))) return 'unsupported';
    // Check local node_modules first, then global
    const local  = path.join(repoPath, 'node_modules', '.bin', os.platform() === 'win32' ? 'eslint.cmd' : 'eslint');
    if (fs.existsSync(local)) return 'available';
    const global = await resolveCommand('eslint');
    if (global) return 'available';
    // package.json exists but eslint not installed
    const pkg = JSON.parse(fs.readFileSync(path.join(repoPath, 'package.json'), 'utf-8'));
    const hasDep = pkg.devDependencies?.eslint || pkg.dependencies?.eslint;
    return hasDep ? 'needs-config' : 'not-installed';
  }

  async run(repoPath: string, timeoutMs: number): Promise<ToolResult> {
    const start = Date.now();

    // Prefer local eslint
    const local = path.join(repoPath, 'node_modules', '.bin',
      os.platform() === 'win32' ? 'eslint.cmd' : 'eslint');
    const cmd = fs.existsSync(local) ? local : 'eslint';

    try {
      const { stdout } = await execFileAsync(
        cmd,
        ['.', '--format=json', '--max-warnings=100', '--no-eslintignore'],
        { cwd: repoPath, timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024 },
      );

      return this.parseOutput(stdout, start);
    } catch (err: any) {
      // ESLint exits 1 when lint errors found — stdout still has JSON
      if (err.stdout) return this.parseOutput(err.stdout, start);
      return notRun(this.id, this.name, `ESLint failed: ${err.message?.slice(0, 200)}`, start);
    }
  }

  private parseOutput(stdout: string, start: number): ToolResult {
    try {
      const results = JSON.parse(stdout) as any[];
      const findings: ToolFinding[] = [];
      for (const file of results) {
        for (const msg of file.messages ?? []) {
          findings.push({
            ruleId:   msg.ruleId ?? 'eslint',
            severity: msg.severity === 2 ? 'error' : 'warning',
            message:  msg.message,
            file:     path.relative(process.cwd(), file.filePath),
            line:     msg.line,
            column:   msg.column,
            source:   'eslint',
          });
        }
      }
      const errors   = findings.filter(f => f.severity === 'error').length;
      const warnings = findings.filter(f => f.severity === 'warning').length;
      return {
        toolId: this.id, toolName: this.name,
        availability: 'available', ran: true,
        exitCode: errors > 0 ? 1 : 0,
        findings,
        summary: findings.length === 0
          ? 'No ESLint issues found.'
          : `${errors} error${errors !== 1 ? 's' : ''}, ${warnings} warning${warnings !== 1 ? 's' : ''}.`,
        durationMs: Date.now() - start,
        error: null,
      };
    } catch {
      return notRun(this.id, this.name, 'Could not parse ESLint output', start);
    }
  }
}

// ─── Tool registry + orchestrator ────────────────────────────────────────────

function notRun(id: string, name: string, error: string, start: number): ToolResult {
  return {
    toolId: id, toolName: name,
    availability: 'available', ran: false,
    exitCode: null, findings: [],
    summary: `Could not run ${name}: ${error}`,
    durationMs: Date.now() - start,
    error,
  };
}

async function resolveCommand(command: string): Promise<string | null> {
  const which = os.platform() === 'win32' ? 'where' : 'which';
  try {
    const { stdout } = await execFileAsync(which, [command], { timeout: 5_000 });
    return stdout.split(/\r?\n/)[0].trim() || null;
  } catch {
    return null;
  }
}

/**
 * ToolIntegrationService
 *
 * Registry of tool adapters. Callers can:
 * - List all tools and their availability for a given project
 * - Run one specific tool
 * - Run all available tools for a project
 */
export class ToolIntegrationService {
  private readonly adapters: ToolAdapter[];
  private readonly defaultTimeoutMs: number;

  constructor(timeoutMs = 60_000) {
    this.defaultTimeoutMs = timeoutMs;
    this.adapters = [
      new NpmAuditAdapter(),
      new EslintAdapter(),
    ];
  }

  /**
   * Check availability of all tools for the given repo directory.
   */
  async checkAll(repoPath: string): Promise<Array<{ tool: ToolAdapter; availability: ToolAvailability }>> {
    const results = await Promise.allSettled(
      this.adapters.map(async adapter => ({
        tool:         adapter,
        availability: await adapter.checkAvailability(repoPath),
      })),
    );
    return results
      .filter(r => r.status === 'fulfilled')
      .map(r => (r as PromiseFulfilledResult<{ tool: ToolAdapter; availability: ToolAvailability }>).value);
  }

  /**
   * Run a single tool by id.
   */
  async runTool(toolId: string, repoPath: string, timeoutMs?: number): Promise<ToolResult> {
    const adapter = this.adapters.find(a => a.id === toolId);
    if (!adapter) {
      return {
        toolId, toolName: toolId,
        availability: 'unsupported', ran: false,
        exitCode: null, findings: [],
        summary: `Unknown tool: ${toolId}`,
        durationMs: 0, error: `Tool "${toolId}" is not registered`,
      };
    }

    const availability = await adapter.checkAvailability(repoPath);
    if (availability === 'not-installed' || availability === 'unsupported') {
      return {
        toolId: adapter.id, toolName: adapter.name,
        availability, ran: false,
        exitCode: null, findings: [],
        summary: `${adapter.name} is ${availability === 'unsupported' ? 'not applicable for this project' : 'not installed'}.`,
        durationMs: 0, error: null,
      };
    }

    return adapter.run(repoPath, timeoutMs ?? this.defaultTimeoutMs);
  }

  /**
   * Run all available tools for a project.
   */
  async runAll(repoPath: string, timeoutMs?: number): Promise<ToolResult[]> {
    const checks = await this.checkAll(repoPath);
    const runnable = checks.filter(c =>
      c.availability === 'available' || c.availability === 'needs-config',
    );

    const results = await Promise.allSettled(
      runnable.map(c => c.tool.run(repoPath, timeoutMs ?? this.defaultTimeoutMs)),
    );

    return results.map((r, i) =>
      r.status === 'fulfilled'
        ? r.value
        : notRun(runnable[i].tool.id, runnable[i].tool.name, String((r as PromiseRejectedResult).reason), Date.now()),
    );
  }

  getAdapters(): ToolAdapter[] {
    return [...this.adapters];
  }
}
