import axios from 'axios';
import { KiroLauncherService } from '../services/kiro-launcher';
import { ValidationService } from '../services/validation-service';
import { WorkspaceManager } from '../services/workspace-manager';
import { WorkspaceMonitorService } from '../services/workspace-monitor';
import type { WorkspaceEvent } from '../types';
import { type StoredDeviceCredential } from './device-auth';
import {
  assertPathInAllowlist,
  assertValidRepoSlug,
  getAllowedWorkspaceRoots,
} from './path-guard';

export interface AgentCommand {
  id:           string;
  workspace_id: string;
  command_type: 'clone' | 'open_kiro' | 'validate';
  payload:      Record<string, unknown>;
}

export interface WorkspaceBridgeOptions {
  credential:        StoredDeviceCredential;
  allowedRoots?:     string[];
  pollIntervalMs?:   number;
  approveValidation?: (cmd: AgentCommand) => Promise<boolean>;
  onEventForwarded?: (event: WorkspaceEvent) => void;
  onRevoked?:        (reason: string) => void;
  onError?:          (err: Error) => void;
}

/**
 * WorkspaceBridge
 *
 * Runs on the user's machine and bridges LOCAL_ONLY services
 * (chokidar file watching, simple-git cloning, Kiro launching, approved
 * validation) to the REPOSOUL cloud API using a device-scoped Bearer token.
 */
export class WorkspaceBridge {
  private readonly credential: StoredDeviceCredential;
  private readonly allowedRoots: string[];
  private readonly pollIntervalMs: number;
  private readonly approveValidation: (cmd: AgentCommand) => Promise<boolean>;
  private readonly onEventForwarded?: (event: WorkspaceEvent) => void;
  private readonly onRevoked?: (reason: string) => void;
  private readonly onError?: (err: Error) => void;

  private readonly monitors = new Map<string, WorkspaceMonitorService>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;

  constructor(options: WorkspaceBridgeOptions) {
    this.credential       = options.credential;
    this.allowedRoots     = options.allowedRoots ?? getAllowedWorkspaceRoots();
    this.pollIntervalMs   = options.pollIntervalMs ?? 3_000;
    this.approveValidation = options.approveValidation ?? (async () => false);
    this.onEventForwarded = options.onEventForwarded;
    this.onRevoked        = options.onRevoked;
    this.onError          = options.onError;
  }

  private get baseUrl(): string {
    return this.credential.serverUrl.replace(/\/+$/, '');
  }

  private get authHeaders(): Record<string, string> {
    return {
      Authorization:  `Bearer ${this.credential.deviceToken}`,
      'Content-Type': 'application/json',
    };
  }

  async start(): Promise<void> {
    this.stopped = false;
    await this.pollOnce();
    this.pollTimer = setInterval(() => {
      if (!this.stopped) {
        this.pollOnce().catch((e) => this.handleNetworkError(e));
      }
    }, this.pollIntervalMs);
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    const stops = Array.from(this.monitors.values()).map((m) => m.stop().catch(() => {}));
    await Promise.all(stops);
    this.monitors.clear();
  }

  /**
   * Watch a local workspace directory (enforcing allowlist + symlink check)
   * and forward every chokidar/git event to POST /api/agent/events.
   */
  async watchWorkspace(workspaceId: string, workspacePath: string): Promise<void> {
    const canonicalPath = assertPathInAllowlist(workspacePath, this.allowedRoots);
    if (this.monitors.has(workspaceId)) return;

    const monitor = new WorkspaceMonitorService(workspaceId, canonicalPath);
    monitor.on('event', (evt: WorkspaceEvent) => {
      this.forwardEvent(evt).catch((e) => this.handleNetworkError(e));
    });
    this.monitors.set(workspaceId, monitor);
    await monitor.start();
  }

  async forwardEvent(event: WorkspaceEvent): Promise<void> {
    if (this.stopped) return;
    await axios.post(
      `${this.baseUrl}/api/agent/events`,
      { event },
      { headers: this.authHeaders, timeout: 10_000 },
    );
    this.onEventForwarded?.(event);
  }

  async pollOnce(): Promise<void> {
    if (this.stopped) return;
    try {
      const res = await axios.get(`${this.baseUrl}/api/agent/workspace`, {
        headers: this.authHeaders,
        timeout: 15_000,
      });

      const data = res.data as {
        workspaces?: Array<{ id: string; workspace_path: string; has_clone?: boolean }>;
        commands?:   AgentCommand[];
      };

      for (const ws of data.workspaces ?? []) {
        if (!ws.workspace_path) continue;
        try {
          const canonical = assertPathInAllowlist(ws.workspace_path, this.allowedRoots);
          if (!this.monitors.has(ws.id)) {
            await this.watchWorkspace(ws.id, canonical).catch(() => {});
          }
        } catch {
          // Skip workspaces outside this device's allowlist
        }
      }

      for (const cmd of data.commands ?? []) {
        await this.executeCommand(cmd);
      }
    } catch (err) {
      this.handleNetworkError(err);
    }
  }

  async executeCommand(cmd: AgentCommand): Promise<void> {
    let status: 'completed' | 'failed' = 'completed';
    let result: Record<string, unknown> = {};

    try {
      if (cmd.command_type === 'clone') {
        const repo      = assertValidRepoSlug(String(cmd.payload?.repository ?? ''));
        const targetDir = assertPathInAllowlist(
          String(cmd.payload?.workspacePath ?? ''),
          this.allowedRoots,
        );
        const manager     = new WorkspaceManager();
        const cloneResult = await manager.cloneOnly(repo, targetDir);
        result = { cloneResult };
        if (!cloneResult.success) {
          status = 'failed';
        } else {
          await this.watchWorkspace(cmd.workspace_id, targetDir).catch(() => {});
        }
      } else if (cmd.command_type === 'open_kiro') {
        const targetDir = assertPathInAllowlist(
          String(cmd.payload?.workspacePath ?? ''),
          this.allowedRoots,
        );
        const launcher     = new KiroLauncherService();
        const launchResult = await launcher.open(targetDir);
        result = { launchResult };
        if (!launchResult.success) status = 'failed';
      } else if (cmd.command_type === 'validate') {
        const targetDir = assertPathInAllowlist(
          String(cmd.payload?.workspacePath ?? ''),
          this.allowedRoots,
        );
        const approved = await this.approveValidation(cmd);
        const svc      = new ValidationService(cmd.workspace_id, targetDir);
        const valRes   = await svc.run({ requireApproval: !approved });
        result = { validation: valRes, approved };
      } else {
        throw new Error(`Unknown command_type: ${String(cmd.command_type)}`);
      }
    } catch (err: any) {
      status = 'failed';
      result = { error: err?.message ?? 'Command execution failed' };
    }

    await axios.post(
      `${this.baseUrl}/api/agent/workspace`,
      {
        commandId:   cmd.id,
        workspaceId: cmd.workspace_id,
        status,
        result,
      },
      { headers: this.authHeaders, timeout: 15_000 },
    ).catch((e) => this.handleNetworkError(e));
  }

  private handleNetworkError(err: unknown): void {
    if (axios.isAxiosError(err) && err.response?.status === 401) {
      const reason = 'Device credential rejected or revoked (401). Stopping Local Agent.';
      this.stop().catch(() => {});
      this.onRevoked?.(reason);
      return;
    }
    this.onError?.(err instanceof Error ? err : new Error(String(err)));
  }
}

