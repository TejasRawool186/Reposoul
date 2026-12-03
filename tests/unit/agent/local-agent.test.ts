import fs from 'fs';
import os from 'os';
import path from 'path';
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeviceAuthStore, type KeychainBackend, type StoredDeviceCredential } from '../../../src/agent/device-auth';
import { handleLocalMcpCall } from '../../../src/agent/mcp-local';
import {
  assertPathInAllowlist,
  assertValidRepoSlug,
  getAllowedWorkspaceRoots,
  PathAllowlistError,
} from '../../../src/agent/path-guard';
import { WorkspaceBridge } from '../../../src/agent/workspace-bridge';
import { KiroLauncherService } from '../../../src/services/kiro-launcher';
import { ValidationService } from '../../../src/services/validation-service';

describe('Phase 6 — Local Agent security & bridge', () => {
  let tmpBase: string;
  let allowedRoot: string;
  let outsideRoot: string;
  let runSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    tmpBase     = fs.mkdtempSync(path.join(os.tmpdir(), 'reposoul-agent-test-'));
    allowedRoot = path.join(tmpBase, 'allowed');
    outsideRoot = path.join(tmpBase, 'outside');
    fs.mkdirSync(allowedRoot, { recursive: true });
    fs.mkdirSync(outsideRoot, { recursive: true });

    runSpy = vi.spyOn(ValidationService.prototype, 'run').mockResolvedValue({
      workspaceId:    'ws-test',
      overallStatus:  'skipped',
      detectedStack:  'node',
      commandsRun:    [],
      skippedReason:  'Requires user approval',
      requiresApproval: true,
      durationMs:     1,
      validatedAt:    new Date().toISOString(),
    });
    vi.spyOn(KiroLauncherService.prototype, 'open').mockResolvedValue({
      success: true,
      method:  'cli',
      error:   undefined,
    } as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tmpBase, { recursive: true, force: true });
  });

  // ─── Path Allowlist & Symlink Guard ─────────────────────────────────────────

  describe('path-guard', () => {
    it('allows existing and non-existent paths strictly inside allowlist', () => {
      const existing = path.join(allowedRoot, 'ws1');
      fs.mkdirSync(existing, { recursive: true });

      const resolvedExisting = assertPathInAllowlist(existing, [allowedRoot]);
      expect(resolvedExisting.toLowerCase()).toBe(fs.realpathSync(existing).toLowerCase());

      const future = path.join(allowedRoot, 'new-repo', 'sub');
      const resolvedFuture = assertPathInAllowlist(future, [allowedRoot]);
      expect(resolvedFuture.toLowerCase()).toContain('new-repo');
    });

    it('rejects parent traversal (..) escaping allowlist', () => {
      const escaped = path.join(allowedRoot, '..', 'outside', 'secret');
      expect(() => assertPathInAllowlist(escaped, [allowedRoot])).toThrow(PathAllowlistError);
    });

    it('rejects symlinks / junctions inside allowlist pointing outside allowlist', () => {
      const linkPath = path.join(allowedRoot, 'escape-link');
      const linkType = process.platform === 'win32' ? 'junction' : 'dir';
      let createdRealSymlink = false;
      try {
        fs.symlinkSync(outsideRoot, linkPath, linkType);
        createdRealSymlink = true;
      } catch {
        // Windows sandboxes without symlink privilege disallow fs.symlinkSync;
        // simulate OS symlink resolution by making linkPath exist and resolve to outsideRoot.
        fs.mkdirSync(linkPath, { recursive: true });
        const origRealpath = fs.realpathSync;
        vi.spyOn(fs, 'realpathSync').mockImplementation((p: fs.PathLike) => {
          const str = String(p);
          if (str.toLowerCase().startsWith(linkPath.toLowerCase())) {
            const suffix = str.slice(linkPath.length);
            return path.join(outsideRoot, suffix);
          }
          return origRealpath(p);
        });
      }

      const targetViaLink = path.join(linkPath, 'secret.txt');
      expect(() => assertPathInAllowlist(targetViaLink, [allowedRoot])).toThrow(PathAllowlistError);
      expect(createdRealSymlink || fs.existsSync(linkPath)).toBe(true);
    });

    it('parses comma-separated WORKSPACE_DIR_ALLOWLIST', () => {
      const roots = getAllowedWorkspaceRoots(`${allowedRoot}, ${outsideRoot}`);
      expect(roots).toHaveLength(2);
    });

    it('validates GitHub owner/repo slugs strictly', () => {
      expect(assertValidRepoSlug('octocat/Hello-World')).toBe('octocat/Hello-World');
      expect(() => assertValidRepoSlug('../evil/repo')).toThrow(PathAllowlistError);
      expect(() => assertValidRepoSlug('https://github.com/a/b')).toThrow(PathAllowlistError);
      expect(() => assertValidRepoSlug('noslash')).toThrow(PathAllowlistError);
    });
  });

  // ─── Keychain DeviceAuthStore ───────────────────────────────────────────────

  describe('DeviceAuthStore', () => {
    it('stores, loads, rotates, and deletes credentials via KeychainBackend', async () => {
      let secretSlot: string | null = null;
      const memoryBackend: KeychainBackend = {
        get:    async () => secretSlot,
        set:    async (s: string) => { secretSlot = s; },
        delete: async () => { secretSlot = null; },
      };

      const store = new DeviceAuthStore(memoryBackend);
      expect(await store.load()).toBeNull();

      const cred: StoredDeviceCredential = {
        agentId:     'agent-1',
        serverUrl:   'http://localhost:3000',
        deviceToken: 'rs_dev_initial',
        deviceName:  'Testbox',
        expiresAt:   '2030-01-01T00:00:00.000Z',
      };

      await store.save(cred);
      expect(secretSlot).toContain('rs_dev_initial');
      expect(await store.load()).toEqual(cred);

      const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
        data: { deviceToken: 'rs_dev_rotated', expiresAt: '2030-02-01T00:00:00.000Z' },
      });

      const rotated = await store.rotate(cred);
      expect(postSpy).toHaveBeenCalledWith(
        'http://localhost:3000/api/agent/rotate',
        {},
        expect.objectContaining({ headers: { Authorization: 'Bearer rs_dev_initial' } }),
      );
      expect(rotated.deviceToken).toBe('rs_dev_rotated');
      expect((await store.load())?.deviceToken).toBe('rs_dev_rotated');

      await store.clear();
      expect(await store.load()).toBeNull();
    });
  });

  // ─── Local MCP Guardrails ───────────────────────────────────────────────────

  describe('handleLocalMcpCall', () => {
    it('blocks outside-allowlist paths on all path-taking local MCP tools', async () => {
      await expect(
        handleLocalMcpCall('get_local_workspace_status', { workspace_path: outsideRoot }, [allowedRoot]),
      ).rejects.toThrow(PathAllowlistError);

      await expect(
        handleLocalMcpCall('open_in_kiro', { workspace_path: outsideRoot }, [allowedRoot]),
      ).rejects.toThrow(PathAllowlistError);

      await expect(
        handleLocalMcpCall(
          'validate_workspace',
          { workspace_id: 'ws-1', workspace_path: outsideRoot, approved: true },
          [allowedRoot],
        ),
      ).rejects.toThrow(PathAllowlistError);
    });

    it('enforces requireApproval=true unless approved=true on validate_workspace', async () => {
      const wsDir = path.join(allowedRoot, 'proj');
      fs.mkdirSync(wsDir, { recursive: true });

      await handleLocalMcpCall(
        'validate_workspace',
        { workspace_id: 'ws-1', workspace_path: wsDir },
        [allowedRoot],
      );
      expect(runSpy).toHaveBeenLastCalledWith({ requireApproval: true });

      await handleLocalMcpCall(
        'validate_workspace',
        { workspace_id: 'ws-1', workspace_path: wsDir, approved: true },
        [allowedRoot],
      );
      expect(runSpy).toHaveBeenLastCalledWith({ requireApproval: false });
    });
  });

  // ─── WorkspaceBridge Command & Revocation Handling ──────────────────────────

  describe('WorkspaceBridge', () => {
    const cred: StoredDeviceCredential = {
      agentId:     'agent-1',
      serverUrl:   'http://localhost:3000',
      deviceToken: 'rs_dev_abc',
      deviceName:  'Workstation',
      expiresAt:   '2030-01-01T00:00:00.000Z',
    };

    it('reports failed status when clone command targets path outside allowlist', async () => {
      const postSpy = vi.spyOn(axios, 'post').mockResolvedValue({ data: { ok: true } });

      const bridge = new WorkspaceBridge({
        credential:   cred,
        allowedRoots: [allowedRoot],
      });

      await bridge.executeCommand({
        id:           'cmd-1',
        workspace_id: 'ws-1',
        command_type: 'clone',
        payload:      { repository: 'owner/repo', workspacePath: outsideRoot },
      });

      expect(postSpy).toHaveBeenCalledWith(
        'http://localhost:3000/api/agent/workspace',
        expect.objectContaining({
          commandId:   'cmd-1',
          workspaceId: 'ws-1',
          status:      'failed',
          result:      expect.objectContaining({ error: expect.stringContaining('WORKSPACE_DIR_ALLOWLIST') }),
        }),
        expect.any(Object),
      );
    });

    it('requires validation approval callback before running unapproved validation', async () => {
      const wsDir = path.join(allowedRoot, 'proj-val');
      fs.mkdirSync(wsDir, { recursive: true });
      vi.spyOn(axios, 'post').mockResolvedValue({ data: { ok: true } });

      const bridge = new WorkspaceBridge({
        credential:        cred,
        allowedRoots:      [allowedRoot],
        approveValidation: async () => false,
      });

      await bridge.executeCommand({
        id:           'cmd-2',
        workspace_id: 'ws-val',
        command_type: 'validate',
        payload:      { workspacePath: wsDir },
      });

      expect(runSpy).toHaveBeenCalledWith({ requireApproval: true });
    });

    it('calls onRevoked and stops immediately when cloud responds with 401', async () => {
      const onRevoked = vi.fn();
      const err401 = Object.assign(new Error('Unauthorized'), {
        isAxiosError: true,
        response:     { status: 401 },
      });
      vi.spyOn(axios, 'get').mockRejectedValueOnce(err401);
      vi.spyOn(axios, 'isAxiosError').mockReturnValue(true);

      const bridge = new WorkspaceBridge({
        credential:   cred,
        allowedRoots: [allowedRoot],
        onRevoked,
      });

      await bridge.pollOnce();
      expect(onRevoked).toHaveBeenCalledTimes(1);
    });
  });
});
