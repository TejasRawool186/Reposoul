import { execFile } from 'child_process';
import os from 'os';
import { promisify } from 'util';
import axios from 'axios';
import { KiroLauncherService } from '../services/kiro-launcher';
import { DeviceAuthStore, type StoredDeviceCredential } from './device-auth';

const execFileAsync = promisify(execFile);

export interface AgentCapabilities {
  gitAvailable:  boolean;
  gitVersion:    string | null;
  kiroAvailable: boolean;
  platform:      string;
  hostname:      string;
}

export async function detectAgentCapabilities(): Promise<AgentCapabilities> {
  let gitAvailable = false;
  let gitVersion: string | null = null;

  try {
    const { stdout } = await execFileAsync('git', ['--version'], { timeout: 5_000 });
    gitAvailable = true;
    gitVersion   = stdout.trim() || null;
  } catch {
    gitAvailable = false;
  }

  let kiroAvailable = false;
  try {
    const launcher = new KiroLauncherService();
    kiroAvailable  = await launcher.isKiroInstalled();
  } catch {
    kiroAvailable = false;
  }

  return {
    gitAvailable,
    gitVersion,
    kiroAvailable,
    platform: process.platform,
    hostname: os.hostname(),
  };
}

export interface PairAgentOptions {
  serverUrl:     string;
  deviceName?:   string;
  allowedRoots:  string[];
  authStore?:    DeviceAuthStore;
  pollIntervalMs?: number;
  onCodeIssued?: (info: { code: string; expiresAt: string }) => void;
  signal?:       AbortSignal;
}

export async function pairLocalAgent(options: PairAgentOptions): Promise<StoredDeviceCredential> {
  const baseUrl        = options.serverUrl.replace(/\/+$/, '');
  const authStore      = options.authStore ?? new DeviceAuthStore();
  const pollIntervalMs = options.pollIntervalMs ?? 2_000;
  const capabilities   = await detectAgentCapabilities();
  const deviceName     = options.deviceName || os.hostname() || 'REPOSOUL Local Agent';

  const startRes = await axios.post(
    `${baseUrl}/api/agent/pair`,
    {
      action:       'start',
      deviceName,
      platform:     capabilities.platform,
      hostname:     capabilities.hostname,
      allowedRoots: options.allowedRoots,
      capabilities,
    },
    { timeout: 15_000 },
  );

  const { code, pairingSecret, expiresAt } = startRes.data as {
    code:          string;
    pairingSecret: string;
    expiresAt:     string;
  };

  options.onCodeIssued?.({ code, expiresAt });

  const deadline = Date.parse(expiresAt) || Date.now() + 60_000;
  while (Date.now() < deadline + 5_000) {
    if (options.signal?.aborted) {
      throw new Error('Pairing cancelled');
    }

    await new Promise((r) => setTimeout(r, pollIntervalMs));

    const pollRes = await axios.post(
      `${baseUrl}/api/agent/pair`,
      { action: 'poll', code, pairingSecret },
      { timeout: 15_000 },
    );

    const body = pollRes.data as {
      status:       'pending' | 'claimed' | 'expired';
      deviceToken?: string;
      agent?:       { id: string; device_name: string };
      expiresAt?:   string;
    };

    if (body.status === 'expired') {
      throw new Error('Pairing code expired (60-second limit). Restart pairing to generate a new code.');
    }

    if (body.status === 'claimed' && body.deviceToken && body.agent) {
      const cred: StoredDeviceCredential = {
        agentId:     body.agent.id,
        serverUrl:   baseUrl,
        deviceToken: body.deviceToken,
        deviceName:  body.agent.device_name,
        expiresAt:   body.expiresAt ?? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
      };
      await authStore.save(cred);
      return cred;
    }
  }

  throw new Error('Pairing timed out after 60 seconds.');
}

