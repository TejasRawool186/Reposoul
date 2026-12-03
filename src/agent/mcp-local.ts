import readline from 'readline';
import { KiroLauncherService } from '../services/kiro-launcher';
import { ValidationService } from '../services/validation-service';
import { WorkspaceMonitorService } from '../services/workspace-monitor';
import { WorkspaceRegistry } from '../services/workspace-registry';
import { assertPathInAllowlist, getAllowedWorkspaceRoots } from './path-guard';

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const LOCAL_TOOLS = [
  {
    name:        'list_local_workspaces',
    description: 'List local workspaces registered on this machine inside WORKSPACE_DIR_ALLOWLIST.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name:        'get_local_workspace_status',
    description: 'Read local git status and recent file events for an allowlisted workspace.',
    inputSchema: {
      type: 'object',
      required: ['workspace_path'],
      properties: { workspace_path: { type: 'string' } },
    },
  },
  {
    name:        'open_in_kiro',
    description: 'Open an allowlisted local workspace in Kiro IDE.',
    inputSchema: {
      type: 'object',
      required: ['workspace_path'],
      properties: { workspace_path: { type: 'string' } },
    },
  },
  {
    name:        'validate_workspace',
    description: 'Run structural validation checks (subprocess checks require approved=true).',
    inputSchema: {
      type: 'object',
      required: ['workspace_id', 'workspace_path'],
      properties: {
        workspace_id:   { type: 'string' },
        workspace_path: { type: 'string' },
        approved:       { type: 'boolean', default: false },
      },
    },
  },
];

export async function handleLocalMcpCall(
  name: string,
  args: Record<string, unknown>,
  allowedRoots: readonly string[] = getAllowedWorkspaceRoots(),
): Promise<unknown> {
  if (name === 'list_local_workspaces') {
    const reg = new WorkspaceRegistry();
    reg.reconcile();
    const all = reg.list().filter((w) => {
      try {
        assertPathInAllowlist(w.workspacePath, allowedRoots);
        return true;
      } catch {
        return false;
      }
    });
    return { workspaces: all, allowedRoots };
  }

  if (name === 'get_local_workspace_status') {
    const safePath = assertPathInAllowlist(String(args.workspace_path ?? ''), allowedRoots);
    const monitor  = new WorkspaceMonitorService('local', safePath);
    return monitor.getStatus();
  }

  if (name === 'open_in_kiro') {
    const safePath = assertPathInAllowlist(String(args.workspace_path ?? ''), allowedRoots);
    const launcher = new KiroLauncherService();
    return launcher.open(safePath);
  }

  if (name === 'validate_workspace') {
    const safePath = assertPathInAllowlist(String(args.workspace_path ?? ''), allowedRoots);
    const approved = Boolean(args.approved);
    const svc      = new ValidationService(String(args.workspace_id ?? 'local'), safePath);
    // Security requirement: require explicit approval before running repo subprocesses
    return svc.run({ requireApproval: !approved });
  }

  throw new Error(`Unknown local MCP tool: ${name}`);
}

export function startLocalAgentMcpStdio(
  allowedRoots: readonly string[] = getAllowedWorkspaceRoots(),
): void {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });

  const send = (payload: unknown) => {
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  };

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let req: JsonRpcRequest;
    try {
      req = JSON.parse(trimmed) as JsonRpcRequest;
    } catch {
      return;
    }

    if (req.id === undefined) return; // notification

    try {
      if (req.method === 'initialize') {
        send({
          jsonrpc: '2.0',
          id:      req.id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities:    { tools: {} },
            serverInfo:      { name: 'reposoul-local-agent', version: '1.0.0' },
          },
        });
        return;
      }

      if (req.method === 'tools/list') {
        send({ jsonrpc: '2.0', id: req.id, result: { tools: LOCAL_TOOLS } });
        return;
      }

      if (req.method === 'tools/call') {
        const params = (req.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
        const result = await handleLocalMcpCall(
          String(params.name ?? ''),
          params.arguments ?? {},
          allowedRoots,
        );
        send({
          jsonrpc: '2.0',
          id:      req.id,
          result:  { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] },
        });
        return;
      }

      send({
        jsonrpc: '2.0',
        id:      req.id,
        error:   { code: -32601, message: `Method not found: ${req.method}` },
      });
    } catch (err: any) {
      send({
        jsonrpc: '2.0',
        id:      req.id,
        result: {
          isError: true,
          content: [{ type: 'text', text: err?.message ?? 'Local agent tool error' }],
        },
      });
    }
  });
}

