import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import axios from 'axios';

const execFileAsync = promisify(execFile);

const KEYCHAIN_SERVICE = 'reposoul-local-agent';
const KEYCHAIN_ACCOUNT = 'device-credential';

export interface StoredDeviceCredential {
  agentId:     string;
  serverUrl:   string;
  deviceToken: string;
  deviceName:  string;
  expiresAt:   string;
}

export interface KeychainBackend {
  get(): Promise<string | null>;
  set(secret: string): Promise<void>;
  delete(): Promise<void>;
}

/**
 * Windows DPAPI keychain backend:
 * Uses `System.Security.Cryptography.ProtectedData` (CurrentUser scope) via
 * `powershell.exe` (`execFile`, no shell string interpolation of secret data —
 * secret passes via stdin/base64). Ciphertext is stored at `~/.reposoul/agent-credential.dpapi`.
 */
class WindowsDpapiBackend implements KeychainBackend {
  private readonly filePath: string;

  constructor(filePath = path.join(os.homedir(), '.reposoul', 'agent-credential.dpapi')) {
    this.filePath = filePath;
  }

  async get(): Promise<string | null> {
    if (!fs.existsSync(this.filePath)) return null;
    const b64Cipher = fs.readFileSync(this.filePath, 'utf8').trim();
    if (!b64Cipher) return null;

    const script = [
      'Add-Type -AssemblyName System.Security;',
      '$in = [Console]::In.ReadToEnd().Trim();',
      '$bytes = [Convert]::FromBase64String($in);',
      '$plain = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser);',
      '[Console]::Out.Write([System.Text.Encoding]::UTF8.GetString($plain));',
    ].join(' ');

    return new Promise<string | null>((resolve, reject) => {
      const child = execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', script],
        { timeout: 10_000 },
        (err, stdout) => {
          if (err) return reject(new Error(`Windows DPAPI unprotect failed: ${err.message}`));
          resolve(stdout || null);
        },
      );
      child.stdin?.end(b64Cipher, 'utf8');
    });
  }

  async set(secret: string): Promise<void> {
    const script = [
      'Add-Type -AssemblyName System.Security;',
      '$in = [Console]::In.ReadToEnd();',
      '$bytes = [System.Text.Encoding]::UTF8.GetBytes($in);',
      '$enc = [System.Security.Cryptography.ProtectedData]::Protect($bytes, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser);',
      '[Console]::Out.Write([Convert]::ToBase64String($enc));',
    ].join(' ');

    const b64Cipher = await new Promise<string>((resolve, reject) => {
      const child = execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', script],
        { timeout: 10_000 },
        (err, stdout) => {
          if (err) return reject(new Error(`Windows DPAPI protect failed: ${err.message}`));
          resolve(stdout.trim());
        },
      );
      child.stdin?.end(secret, 'utf8');
    });

    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.filePath, b64Cipher, { mode: 0o600 });
  }

  async delete(): Promise<void> {
    if (fs.existsSync(this.filePath)) fs.unlinkSync(this.filePath);
  }
}

class MacKeychainBackend implements KeychainBackend {
  async get(): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync(
        'security',
        ['find-generic-password', '-s', KEYCHAIN_SERVICE, '-a', KEYCHAIN_ACCOUNT, '-w'],
        { timeout: 10_000 },
      );
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  async set(secret: string): Promise<void> {
    await execFileAsync(
      'security',
      ['add-generic-password', '-U', '-s', KEYCHAIN_SERVICE, '-a', KEYCHAIN_ACCOUNT, '-w', secret],
      { timeout: 10_000 },
    );
  }

  async delete(): Promise<void> {
    try {
      await execFileAsync(
        'security',
        ['delete-generic-password', '-s', KEYCHAIN_SERVICE, '-a', KEYCHAIN_ACCOUNT],
        { timeout: 10_000 },
      );
    } catch {
      // Ignore if absent
    }
  }
}

class LinuxSecretToolBackend implements KeychainBackend {
  async get(): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync(
        'secret-tool',
        ['lookup', 'service', KEYCHAIN_SERVICE, 'account', KEYCHAIN_ACCOUNT],
        { timeout: 10_000 },
      );
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  async set(secret: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const child = execFile(
        'secret-tool',
        ['store', `--label=${KEYCHAIN_SERVICE}`, 'service', KEYCHAIN_SERVICE, 'account', KEYCHAIN_ACCOUNT],
        { timeout: 10_000 },
        (err) => (err ? reject(err) : resolve()),
      );
      child.stdin?.end(secret, 'utf8');
    });
  }

  async delete(): Promise<void> {
    try {
      await execFileAsync(
        'secret-tool',
        ['clear', 'service', KEYCHAIN_SERVICE, 'account', KEYCHAIN_ACCOUNT],
        { timeout: 10_000 },
      );
    } catch {
      // Ignore if absent
    }
  }
}

export function createDefaultKeychainBackend(): KeychainBackend {
  if (process.platform === 'win32') return new WindowsDpapiBackend();
  if (process.platform === 'darwin') return new MacKeychainBackend();
  return new LinuxSecretToolBackend();
}

export class DeviceAuthStore {
  private readonly backend: KeychainBackend;

  constructor(backend: KeychainBackend = createDefaultKeychainBackend()) {
    this.backend = backend;
  }

  async load(): Promise<StoredDeviceCredential | null> {
    const raw = await this.backend.get();
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as StoredDeviceCredential;
      if (!parsed?.deviceToken || !parsed?.agentId) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  async save(cred: StoredDeviceCredential): Promise<void> {
    await this.backend.set(JSON.stringify(cred));
  }

  async clear(): Promise<void> {
    await this.backend.delete();
  }

  async rotate(current: StoredDeviceCredential): Promise<StoredDeviceCredential> {
    const base = current.serverUrl.replace(/\/+$/, '');
    const res  = await axios.post(
      `${base}/api/agent/rotate`,
      {},
      {
        headers: { Authorization: `Bearer ${current.deviceToken}` },
        timeout: 15_000,
      },
    );
    const updated: StoredDeviceCredential = {
      ...current,
      deviceToken: res.data.deviceToken,
      expiresAt:   res.data.expiresAt,
    };
    await this.save(updated);
    return updated;
  }
}

