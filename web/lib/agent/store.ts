/**
 * REPOSOUL — Dual-Mode Local Agent Store (Phase 6)
 *
 * Manages 60-second 6-character pairing codes, `local_agents`,
 * `local_agent_sessions` (rotatable, revocable device credentials),
 * and `local_agent_commands` (cloud -> agent work queue).
 *
 * Cloud mode (`isSupabaseConfigured() === true`): Supabase PostgreSQL.
 * Local fallback (`isSupabaseConfigured() === false`): `~/.reposoul/local-agents.json`.
 */

import crypto from 'crypto';
import type * as FsModule from 'fs';
import type * as OsModule from 'os';
import path from 'path';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { decryptSecret, encryptSecret } from '@/lib/oauth/crypto';

declare const __non_webpack_require__: NodeRequire | undefined;

function getRuntimeFs(): typeof FsModule {
  const builtin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  if (typeof builtin === 'function') return builtin('fs') as typeof FsModule;
  return __non_webpack_require__!('fs') as typeof FsModule;
}

function getRuntimeHomeDir(): string {
  const builtin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  const osMod = (typeof builtin === 'function' ? builtin('os') : __non_webpack_require__!('os')) as typeof OsModule;
  return osMod.homedir();
}

function getLocalAgentFile(): string {
  const baseDir = process.env.REPOSOUL_DATA_DIR || path.resolve(getRuntimeHomeDir(), '.reposoul');
  return path.resolve(baseDir, 'local-agents.json');
}

export interface LocalAgentRecord {
  id:            string;
  user_id:       string;
  device_name:   string;
  platform:      string;
  hostname:      string | null;
  allowed_roots: string[];
  capabilities:  Record<string, unknown>;
  paired_at:     string;
  last_seen_at:  string | null;
  revoked_at:    string | null;
}

export interface LocalAgentSessionRecord {
  id:           string;
  agent_id:     string;
  user_id:      string;
  token_hash:   string;
  expires_at:   string;
  last_used_at: string | null;
  revoked_at:   string | null;
}

export interface PairingCodeRecord {
  code_hash:                     string;
  device_name:                   string;
  platform:                      string;
  hostname:                      string | null;
  allowed_roots:                 string[];
  capabilities:                  Record<string, unknown>;
  pairing_secret_hash:           string;
  user_id:                       string | null;
  agent_id:                      string | null;
  issued_device_token_encrypted: string | null;
  expires_at:                    string;
  claimed_at:                    string | null;
}

export interface AgentCommandRecord {
  id:           string;
  agent_id:     string;
  user_id:      string;
  workspace_id: string;
  command_type: 'clone' | 'open_kiro' | 'validate';
  payload:      Record<string, unknown>;
  status:       'pending' | 'running' | 'completed' | 'failed';
  result:       Record<string, unknown> | null;
  created_at:   string;
  updated_at:   string;
}

interface LocalAgentStoreData {
  pairingCodes: Record<string, PairingCodeRecord>;
  agents:       Record<string, LocalAgentRecord>;
  sessions:     Record<string, LocalAgentSessionRecord>;
  commands:     Record<string, AgentCommandRecord>;
}

function readLocalStore(): LocalAgentStoreData {
  const fs       = getRuntimeFs();
  const filePath = getLocalAgentFile();
  if (!fs.existsSync(filePath)) {
    return { pairingCodes: {}, agents: {}, sessions: {}, commands: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<LocalAgentStoreData>;
    return {
      pairingCodes: parsed.pairingCodes ?? {},
      agents:       parsed.agents       ?? {},
      sessions:     parsed.sessions     ?? {},
      commands:     parsed.commands     ?? {},
    };
  } catch {
    return { pairingCodes: {}, agents: {}, sessions: {}, commands: {} };
  }
}

function writeLocalStore(data: LocalAgentStoreData): void {
  const fs       = getRuntimeFs();
  const filePath = getLocalAgentFile();
  const dir      = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, filePath);
}

function sha256Hex(v: string): string {
  return crypto.createHash('sha256').update(v, 'utf8').digest('hex');
}

const PAIRING_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function generate6CharCode(): string {
  const bytes = crypto.randomBytes(6);
  let out     = '';
  for (let i = 0; i < 6; i++) {
    out += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return out;
}

function normalizePairingCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// ─── Pairing Flow (60-second expiry) ──────────────────────────────────────────

export async function startAgentPairing(params: {
  deviceName:   string;
  platform:     string;
  hostname?:    string | null;
  allowedRoots: string[];
  capabilities?: Record<string, unknown>;
  ttlSeconds?:  number;
}): Promise<{ code: string; pairingSecret: string; expiresAt: string }> {
  const code          = generate6CharCode();
  const pairingSecret = `rs_ps_${crypto.randomBytes(24).toString('base64url')}`;
  const ttlSec        = params.ttlSeconds ?? 60;
  const expiresAt     = new Date(Date.now() + ttlSec * 1000).toISOString();

  const record: PairingCodeRecord = {
    code_hash:                     sha256Hex(code),
    device_name:                   params.deviceName.slice(0, 100),
    platform:                      params.platform.slice(0, 40),
    hostname:                      params.hostname?.slice(0, 120) ?? null,
    allowed_roots:                 params.allowedRoots.slice(0, 20),
    capabilities:                  params.capabilities ?? {},
    pairing_secret_hash:           sha256Hex(pairingSecret),
    user_id:                       null,
    agent_id:                      null,
    issued_device_token_encrypted: null,
    expires_at:                    expiresAt,
    claimed_at:                    null,
  };

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { error } = await db.from('local_agent_pairing_codes').insert(record);
    if (error) throw new Error(`Failed to create pairing code: ${error.message}`);
  } else {
    const store = readLocalStore();
    store.pairingCodes[record.code_hash] = record;
    writeLocalStore(store);
  }

  return { code, pairingSecret, expiresAt };
}

export async function claimAgentPairing(params: {
  code:      string;
  profileId: string;
}): Promise<LocalAgentRecord | null> {
  const normalized = normalizePairingCode(params.code);
  if (normalized.length !== 6) return null;

  const codeHash = sha256Hex(normalized);
  const nowIso   = new Date().toISOString();

  let pairing: PairingCodeRecord | null = null;

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('local_agent_pairing_codes')
      .select('*')
      .eq('code_hash', codeHash)
      .is('claimed_at', null)
      .gt('expires_at', nowIso)
      .single();

    if (error || !data) return null;
    pairing = data as PairingCodeRecord;
  } else {
    const store = readLocalStore();
    const row   = store.pairingCodes[codeHash];
    if (!row || row.claimed_at || Date.parse(row.expires_at) <= Date.now()) {
      return null;
    }
    pairing = row;
  }

  // Create local_agents row + initial rotatable session credential
  const rawToken    = `rs_dev_${crypto.randomBytes(32).toString('base64url')}`;
  const sessionExp  = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  const encToken    = encryptSecret(rawToken);

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data: agent, error: aErr } = await db
      .from('local_agents')
      .insert({
        user_id:       params.profileId,
        device_name:   pairing.device_name,
        platform:      pairing.platform,
        hostname:      pairing.hostname,
        allowed_roots: pairing.allowed_roots,
        capabilities:  pairing.capabilities,
        paired_at:     nowIso,
      })
      .select('*')
      .single();

    if (aErr || !agent) {
      throw new Error(`Failed to create local agent: ${aErr?.message}`);
    }

    const { error: sErr } = await db.from('local_agent_sessions').insert({
      agent_id:   agent.id,
      user_id:    params.profileId,
      token_hash: sha256Hex(rawToken),
      expires_at: sessionExp,
    });
    if (sErr) throw new Error(`Failed to create agent session: ${sErr.message}`);

    const { error: uErr } = await db
      .from('local_agent_pairing_codes')
      .update({
        user_id:                       params.profileId,
        agent_id:                      agent.id,
        issued_device_token_encrypted: encToken,
        claimed_at:                    nowIso,
      })
      .eq('code_hash', codeHash)
      .is('claimed_at', null);

    if (uErr) throw new Error(`Failed to claim pairing code: ${uErr.message}`);
    return agent as LocalAgentRecord;
  }

  const store   = readLocalStore();
  const agentId = crypto.randomUUID();
  const agent: LocalAgentRecord = {
    id:            agentId,
    user_id:       params.profileId,
    device_name:   pairing.device_name,
    platform:      pairing.platform,
    hostname:      pairing.hostname,
    allowed_roots: pairing.allowed_roots,
    capabilities:  pairing.capabilities,
    paired_at:     nowIso,
    last_seen_at:  null,
    revoked_at:    null,
  };
  store.agents[agentId] = agent;

  const sessId = crypto.randomUUID();
  store.sessions[sessId] = {
    id:           sessId,
    agent_id:     agentId,
    user_id:      params.profileId,
    token_hash:   sha256Hex(rawToken),
    expires_at:   sessionExp,
    last_used_at: null,
    revoked_at:   null,
  };

  store.pairingCodes[codeHash].user_id                       = params.profileId;
  store.pairingCodes[codeHash].agent_id                      = agentId;
  store.pairingCodes[codeHash].issued_device_token_encrypted = encToken;
  store.pairingCodes[codeHash].claimed_at                    = nowIso;
  writeLocalStore(store);

  return agent;
}

export async function pollAgentPairing(params: {
  code:          string;
  pairingSecret: string;
}): Promise<{
  status:       'pending' | 'claimed' | 'expired';
  deviceToken?: string;
  agent?:       LocalAgentRecord;
  expiresAt?:   string;
}> {
  const codeHash   = sha256Hex(normalizePairingCode(params.code));
  const secretHash = sha256Hex(params.pairingSecret);

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data: row } = await db
      .from('local_agent_pairing_codes')
      .select('*')
      .eq('code_hash', codeHash)
      .eq('pairing_secret_hash', secretHash)
      .single();

    if (!row) return { status: 'expired' };

    const rec = row as PairingCodeRecord;
    if (!rec.claimed_at) {
      return Date.parse(rec.expires_at) <= Date.now()
        ? { status: 'expired' }
        : { status: 'pending' };
    }

    if (!rec.issued_device_token_encrypted || !rec.agent_id) {
      return { status: 'expired' };
    }

    const deviceToken = decryptSecret(rec.issued_device_token_encrypted);
    if (!deviceToken) return { status: 'expired' };

    // Wipe one-time handoff ciphertext after delivery
    await db
      .from('local_agent_pairing_codes')
      .update({ issued_device_token_encrypted: null })
      .eq('code_hash', codeHash);

    const { data: agent } = await db
      .from('local_agents')
      .select('*')
      .eq('id', rec.agent_id)
      .single();

    const { data: sess } = await db
      .from('local_agent_sessions')
      .select('expires_at')
      .eq('agent_id', rec.agent_id)
      .is('revoked_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    return {
      status:      'claimed',
      deviceToken,
      agent:       agent as LocalAgentRecord,
      expiresAt:   (sess?.expires_at as string | undefined) ?? undefined,
    };
  }

  const store = readLocalStore();
  const rec   = store.pairingCodes[codeHash];
  if (!rec || rec.pairing_secret_hash !== secretHash) {
    return { status: 'expired' };
  }
  if (!rec.claimed_at) {
    return Date.parse(rec.expires_at) <= Date.now()
      ? { status: 'expired' }
      : { status: 'pending' };
  }
  if (!rec.issued_device_token_encrypted || !rec.agent_id) {
    return { status: 'expired' };
  }

  const deviceToken = decryptSecret(rec.issued_device_token_encrypted);
  if (!deviceToken) return { status: 'expired' };

  rec.issued_device_token_encrypted = null;
  writeLocalStore(store);

  const agent = store.agents[rec.agent_id];
  const sess  = Object.values(store.sessions).find(
    (s) => s.agent_id === rec.agent_id && !s.revoked_at,
  );

  return {
    status:      'claimed',
    deviceToken,
    agent,
    expiresAt:   sess?.expires_at,
  };
}

// ─── Device Authentication, Rotation & Revocation ─────────────────────────────

export interface AuthenticatedDevice {
  agentId:      string;
  sessionId:    string;
  profileId:    string;
  deviceName:   string;
  allowedRoots: string[];
}

export async function authenticateDeviceToken(
  rawToken: string,
): Promise<AuthenticatedDevice | null> {
  if (!rawToken || !rawToken.startsWith('rs_dev_')) return null;

  const tokenHash = sha256Hex(rawToken);
  const nowIso    = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data: sess } = await db
      .from('local_agent_sessions')
      .select('id, agent_id, user_id, expires_at, revoked_at')
      .eq('token_hash', tokenHash)
      .is('revoked_at', null)
      .gt('expires_at', nowIso)
      .single();

    if (!sess) return null;

    const { data: agent } = await db
      .from('local_agents')
      .select('id, user_id, device_name, allowed_roots, revoked_at')
      .eq('id', sess.agent_id)
      .is('revoked_at', null)
      .single();

    if (!agent) return null;

    // Touch timestamps asynchronously
    db.from('local_agent_sessions').update({ last_used_at: nowIso }).eq('id', sess.id).then(() => {});
    db.from('local_agents').update({ last_seen_at: nowIso }).eq('id', agent.id).then(() => {});

    return {
      agentId:      agent.id as string,
      sessionId:    sess.id as string,
      profileId:    agent.user_id as string,
      deviceName:   agent.device_name as string,
      allowedRoots: (agent.allowed_roots as string[]) ?? [],
    };
  }

  const store = readLocalStore();
  const sess  = Object.values(store.sessions).find(
    (s) => s.token_hash === tokenHash && !s.revoked_at && Date.parse(s.expires_at) > Date.now(),
  );
  if (!sess) return null;

  const agent = store.agents[sess.agent_id];
  if (!agent || agent.revoked_at) return null;

  sess.last_used_at  = nowIso;
  agent.last_seen_at = nowIso;
  writeLocalStore(store);

  return {
    agentId:      agent.id,
    sessionId:    sess.id,
    profileId:    agent.user_id,
    deviceName:   agent.device_name,
    allowedRoots: agent.allowed_roots,
  };
}

export async function rotateDeviceCredential(rawToken: string): Promise<{
  deviceToken: string;
  expiresAt:   string;
} | null> {
  const auth = await authenticateDeviceToken(rawToken);
  if (!auth) return null;

  const newToken   = `rs_dev_${crypto.randomBytes(32).toString('base64url')}`;
  const expiresAt  = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
  const nowIso     = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    await db
      .from('local_agent_sessions')
      .update({ revoked_at: nowIso })
      .eq('id', auth.sessionId);

    const { error } = await db.from('local_agent_sessions').insert({
      agent_id:   auth.agentId,
      user_id:    auth.profileId,
      token_hash: sha256Hex(newToken),
      expires_at: expiresAt,
    });
    if (error) throw new Error(`Failed to rotate device token: ${error.message}`);
    return { deviceToken: newToken, expiresAt };
  }

  const store = readLocalStore();
  if (store.sessions[auth.sessionId]) {
    store.sessions[auth.sessionId].revoked_at = nowIso;
  }
  const id = crypto.randomUUID();
  store.sessions[id] = {
    id,
    agent_id:     auth.agentId,
    user_id:      auth.profileId,
    token_hash:   sha256Hex(newToken),
    expires_at:   expiresAt,
    last_used_at: null,
    revoked_at:   null,
  };
  writeLocalStore(store);
  return { deviceToken: newToken, expiresAt };
}

export async function listUserLocalAgents(profileId: string): Promise<LocalAgentRecord[]> {
  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('local_agents')
      .select('*')
      .eq('user_id', profileId)
      .order('paired_at', { ascending: false });

    if (error) throw new Error(`Failed to list local agents: ${error.message}`);
    return (data ?? []) as LocalAgentRecord[];
  }

  const store = readLocalStore();
  return Object.values(store.agents)
    .filter((a) => a.user_id === profileId)
    .sort((a, b) => Date.parse(b.paired_at) - Date.parse(a.paired_at));
}

export async function revokeLocalAgent(
  profileId: string,
  agentId: string,
): Promise<boolean> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('local_agents')
      .update({ revoked_at: nowIso })
      .eq('id', agentId)
      .eq('user_id', profileId)
      .is('revoked_at', null)
      .select('id');

    if (error || !data || data.length === 0) return false;

    await db
      .from('local_agent_sessions')
      .update({ revoked_at: nowIso })
      .eq('agent_id', agentId)
      .eq('user_id', profileId)
      .is('revoked_at', null);

    return true;
  }

  const store = readLocalStore();
  const agent = store.agents[agentId];
  if (!agent || agent.user_id !== profileId || agent.revoked_at) return false;

  agent.revoked_at = nowIso;
  for (const s of Object.values(store.sessions)) {
    if (s.agent_id === agentId && !s.revoked_at) s.revoked_at = nowIso;
  }
  writeLocalStore(store);
  return true;
}

// ─── Agent Command Queue (clone, open_kiro, validate) ─────────────────────────

export async function enqueueAgentCommand(params: {
  profileId:   string;
  agentId:     string;
  workspaceId: string;
  commandType: AgentCommandRecord['command_type'];
  payload:     Record<string, unknown>;
}): Promise<AgentCommandRecord> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data: agent } = await db
      .from('local_agents')
      .select('id')
      .eq('id', params.agentId)
      .eq('user_id', params.profileId)
      .is('revoked_at', null)
      .single();
    if (!agent) throw new Error('Active local agent not found');

    const { data, error } = await db
      .from('local_agent_commands')
      .insert({
        agent_id:     params.agentId,
        user_id:      params.profileId,
        workspace_id: params.workspaceId,
        command_type: params.commandType,
        payload:      params.payload,
        status:       'pending',
        created_at:   nowIso,
        updated_at:   nowIso,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(`Failed to queue agent command: ${error?.message}`);
    return data as AgentCommandRecord;
  }

  const store = readLocalStore();
  const agent = store.agents[params.agentId];
  if (!agent || agent.user_id !== params.profileId || agent.revoked_at) {
    throw new Error('Active local agent not found');
  }
  const cmd: AgentCommandRecord = {
    id:           crypto.randomUUID(),
    agent_id:     params.agentId,
    user_id:      params.profileId,
    workspace_id: params.workspaceId,
    command_type: params.commandType,
    payload:      params.payload,
    status:       'pending',
    result:       null,
    created_at:   nowIso,
    updated_at:   nowIso,
  };
  store.commands[cmd.id] = cmd;
  writeLocalStore(store);
  return cmd;
}

export async function pollPendingAgentCommands(
  profileId: string,
  agentId: string,
): Promise<AgentCommandRecord[]> {
  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('local_agent_commands')
      .select('*')
      .eq('agent_id', agentId)
      .eq('user_id', profileId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true })
      .limit(20);

    if (error) throw new Error(`Failed to poll commands: ${error.message}`);
    return (data ?? []) as AgentCommandRecord[];
  }

  const store = readLocalStore();
  return Object.values(store.commands)
    .filter((c) => c.agent_id === agentId && c.user_id === profileId && c.status === 'pending')
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

export async function completeAgentCommand(params: {
  profileId: string;
  agentId:   string;
  commandId: string;
  status:    'completed' | 'failed';
  result:    Record<string, unknown>;
}): Promise<boolean> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('local_agent_commands')
      .update({
        status:     params.status,
        result:     params.result,
        updated_at: nowIso,
      })
      .eq('id', params.commandId)
      .eq('agent_id', params.agentId)
      .eq('user_id', params.profileId)
      .select('id');

    return !error && (data?.length ?? 0) > 0;
  }

  const store = readLocalStore();
  const cmd   = store.commands[params.commandId];
  if (!cmd || cmd.agent_id !== params.agentId || cmd.user_id !== params.profileId) {
    return false;
  }
  cmd.status     = params.status;
  cmd.result     = params.result;
  cmd.updated_at = nowIso;
  writeLocalStore(store);
  return true;
}

