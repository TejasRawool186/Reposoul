import os from 'os';
import readline from 'readline';
import { DeviceAuthStore, type StoredDeviceCredential } from './device-auth';
import { detectAgentCapabilities, pairLocalAgent } from './pairing';
import { getAllowedWorkspaceRoots } from './path-guard';
import { WorkspaceBridge, type AgentCommand } from './workspace-bridge';

export interface StartAgentOptions {
  serverUrl?:   string;
  deviceName?:  string;
  allowlist?:   string;
  autoApproveValidation?: boolean;
}

async function promptTerminalApproval(cmd: AgentCommand): Promise<boolean> {
  if (!process.stdin.isTTY) {
    // Non-interactive background mode never auto-executes untrusted repo scripts
    return false;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(
      `\n[REPOSOUL Agent] Approve validation subprocesses (build/test/lint) in workspace ${cmd.workspace_id}? (y/N): `,
      (ans) => {
        rl.close();
        resolve(ans.trim().toLowerCase() === 'y' || ans.trim().toLowerCase() === 'yes');
      },
    );
  });
}

export async function runLocalAgent(options: StartAgentOptions = {}): Promise<void> {
  const allowedRoots = getAllowedWorkspaceRoots(options.allowlist);
  const authStore    = new DeviceAuthStore();
  let cred: StoredDeviceCredential | null = await authStore.load();

  const serverUrl = (
    options.serverUrl ||
    cred?.serverUrl ||
    process.env.REPOSOUL_SERVER_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');

  const caps = await detectAgentCapabilities();
  console.log('REPOSOUL Local Agent');
  console.log(`  Server:       ${serverUrl}`);
  console.log(`  Git:          ${caps.gitAvailable ? caps.gitVersion : 'NOT FOUND'}`);
  console.log(`  Kiro IDE:     ${caps.kiroAvailable ? 'Detected' : 'Not detected'}`);
  console.log(`  Allowlist:    ${allowedRoots.join(', ')}`);

  if (!cred || cred.serverUrl !== serverUrl) {
    console.log('\nDevice is not paired yet. Starting 60-second pairing flow…');
    cred = await pairLocalAgent({
      serverUrl,
      deviceName:   options.deviceName || os.hostname(),
      allowedRoots,
      authStore,
      onCodeIssued: ({ code, expiresAt }) => {
        console.log(`\n  Pairing Code:  ${code}`);
        console.log(`  Expires At:    ${expiresAt}`);
        console.log(`  Enter this code at ${serverUrl}/settings/devices\n`);
      },
    });
    console.log(`Paired as "${cred.deviceName}" (agentId=${cred.agentId}). Credential saved in OS keychain.\n`);
  } else {
    console.log(`  Paired As:    ${cred.deviceName} (${cred.agentId})\n`);
  }

  const bridge = new WorkspaceBridge({
    credential: cred,
    allowedRoots,
    approveValidation: async (cmd) =>
      options.autoApproveValidation ? true : promptTerminalApproval(cmd),
    onEventForwarded: (evt) => {
      console.log(`[event] ${evt.type} (${evt.workspaceId}) ${evt.path ?? evt.detail ?? ''}`);
    },
    onRevoked: (reason) => {
      console.error(`\n[revoked] ${reason}`);
      process.exit(1);
    },
    onError: (err) => {
      console.warn(`[bridge] ${err.message}`);
    },
  });

  const shutdown = async () => {
    console.log('\nShutting down REPOSOUL Local Agent…');
    await bridge.stop();
    process.exit(0);
  };

  process.on('SIGINT', () => { void shutdown(); });
  process.on('SIGTERM', () => { void shutdown(); });

  await bridge.start();
  console.log('Local Agent running and listening for workspace events/commands. Press Ctrl+C to stop.');
}

if (require.main === module) {
  runLocalAgent().catch((err) => {
    console.error('Local Agent failed:', err?.message ?? err);
    process.exit(1);
  });
}

