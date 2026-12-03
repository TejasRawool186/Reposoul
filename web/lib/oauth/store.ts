/**
 * REPOSOUL — Dual-Mode OAuth 2.1 Store
 *
 * Cloud mode (`isSupabaseConfigured() === true`):
 *   Persists clients, PKCE codes, refresh tokens, `mcp_connections`, and
 *   encrypted per-user GitHub tokens in Supabase PostgreSQL.
 *
 * Local mode (`isSupabaseConfigured() === false`):
 *   Persists to `~/.reposoul/oauth-store.json` (mode 0600) so local Kiro
 *   OAuth works end-to-end without requiring Supabase provisioning.
 */

import crypto from 'crypto';
import type * as FsModule from 'fs';
import type * as OsModule from 'os';
import path from 'path';

declare const __non_webpack_require__: NodeRequire | undefined;

function getRuntimeFs(): typeof FsModule {
  const builtin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  if (typeof builtin === 'function') {
    return builtin('fs') as typeof FsModule;
  }
  return __non_webpack_require__!('fs') as typeof FsModule;
}

function getRuntimeHomeDir(): string {
  const builtin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  const osMod = (typeof builtin === 'function' ? builtin('os') : __non_webpack_require__!('os')) as typeof OsModule;
  return osMod.homedir();
}
import {
  getProfileGitHubTokenEncrypted,
  getProfileId,
  getSupabaseAdmin,
  isSupabaseConfigured,
  upsertProfile,
} from '@/lib/supabase';
import { decryptSecret, encryptSecret } from './keys';
import { isAllowedRedirectUri, matchRegisteredRedirectUri } from './redirect-uri';
import { parseRequestedScopes, type OAuthScope } from './scopes';

export { isAllowedRedirectUri, matchRegisteredRedirectUri };

export interface OAuthClientRecord {
  client_id:                  string;
  client_name:                string;
  redirect_uris:              string[];
  grant_types:                string[];
  response_types:             string[];
  token_endpoint_auth_method: 'none';
  scopes:                     string[];
  is_dynamic:                 boolean;
  created_at:                 string;
}

export interface AuthorizationCodeRecord {
  code_hash:             string;
  client_id:             string;
  user_id:               string;   // profiles.id UUID (or 'local' in local mode)
  clerk_user_id:         string;
  redirect_uri:          string;
  code_challenge:        string;
  code_challenge_method: 'S256';
  scopes:                string[];
  resource:              string | null;
  connection_id:         string;
  expires_at:            string;
  used_at:               string | null;
}

export interface McpConnectionRecord {
  id:             string;
  user_id:        string;
  clerk_user_id?: string;
  client_id:      string;
  client_name:    string | null;
  granted_scopes: string[];
  authorized_at:  string;
  last_used_at:   string | null;
  revoked_at:     string | null;
}

export interface RefreshTokenRecord {
  token_hash:    string;
  connection_id: string;
  client_id:     string;
  user_id:       string;
  clerk_user_id: string;
  scopes:        string[];
  resource:      string | null;
  expires_at:    string;
  revoked_at:    string | null;
}

interface LocalOAuthStoreData {
  clients:       Record<string, OAuthClientRecord>;
  codes:         Record<string, AuthorizationCodeRecord>;
  connections:   Record<string, McpConnectionRecord>;
  refreshTokens: Record<string, RefreshTokenRecord>;
  userTokens:    Record<string, string>; // clerkUserId -> encrypted GitHub token
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function getLocalStorePath(): string {
  const baseDir = process.env.REPOSOUL_DATA_DIR || path.resolve(getRuntimeHomeDir(), '.reposoul');
  return path.resolve(baseDir, 'oauth-store.json');
}

function readLocalStore(): LocalOAuthStoreData {
  const fs       = getRuntimeFs();
  const filePath = getLocalStorePath();
  if (!fs.existsSync(filePath)) {
    return { clients: {}, codes: {}, connections: {}, refreshTokens: {}, userTokens: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<LocalOAuthStoreData>;
    return {
      clients:       parsed.clients       ?? {},
      codes:         parsed.codes         ?? {},
      connections:   parsed.connections   ?? {},
      refreshTokens: parsed.refreshTokens ?? {},
      userTokens:    parsed.userTokens    ?? {},
    };
  } catch {
    return { clients: {}, codes: {}, connections: {}, refreshTokens: {}, userTokens: {} };
  }
}

function writeLocalStore(data: LocalOAuthStoreData): void {
  const fs       = getRuntimeFs();
  const filePath = getLocalStorePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, filePath);
}

// Pre-registered well-known public clients (for BYO clientId in mcp.json)
const PREREGISTERED_CLIENTS: Record<string, OAuthClientRecord> = {
  'kiro': {
    client_id:                  'kiro',
    client_name:                'Kiro IDE',
    redirect_uris:              ['http://localhost/oauth/callback', 'http://127.0.0.1/oauth/callback'],
    grant_types:                ['authorization_code', 'refresh_token'],
    response_types:             ['code'],
    token_endpoint_auth_method: 'none',
    scopes:                     ['repos:read', 'analysis:run', 'blueprints:generate'],
    is_dynamic:                 false,
    created_at:                 '2026-12-02T00:00:00.000Z',
  },
};

// ─── Client Registration (RFC 7591 DCR) ───────────────────────────────────────

export async function registerOAuthClient(input: {
  client_name?: string;
  redirect_uris: string[];
  grant_types?: string[];
  response_types?: string[];
  token_endpoint_auth_method?: string;
  scope?: string;
}): Promise<OAuthClientRecord> {
  if (!Array.isArray(input.redirect_uris) || input.redirect_uris.length === 0) {
    throw new Error('redirect_uris must be a non-empty array');
  }
  for (const uri of input.redirect_uris) {
    if (!isAllowedRedirectUri(uri)) {
      throw new Error(`Invalid or disallowed redirect_uri: ${uri}`);
    }
  }

  const clientId = `rs_dcr_${crypto.randomBytes(16).toString('hex')}`;
  const scopes: OAuthScope[] = parseRequestedScopes(input.scope);
  const record: OAuthClientRecord = {
    client_id:                  clientId,
    client_name:                (input.client_name || 'MCP Client').slice(0, 120),
    redirect_uris:              input.redirect_uris,
    grant_types:                input.grant_types?.length ? input.grant_types : ['authorization_code', 'refresh_token'],
    response_types:             input.response_types?.length ? input.response_types : ['code'],
    token_endpoint_auth_method: 'none',
    scopes,
    is_dynamic:                 true,
    created_at:                 new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { error } = await db.from('oauth_clients').insert(record);
    if (error) throw new Error(`Failed to register OAuth client: ${error.message}`);
  } else {
    const store = readLocalStore();
    store.clients[clientId] = record;
    writeLocalStore(store);
  }

  return record;
}

export async function getOAuthClient(clientId: string): Promise<OAuthClientRecord | null> {
  if (PREREGISTERED_CLIENTS[clientId]) {
    return PREREGISTERED_CLIENTS[clientId];
  }

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('oauth_clients')
      .select('*')
      .eq('client_id', clientId)
      .single();
    if (error || !data) return null;
    return data as OAuthClientRecord;
  }

  const store = readLocalStore();
  return store.clients[clientId] ?? null;
}

// ─── MCP Connections (mcp_connections table) ──────────────────────────────────

export async function createMcpConnection(params: {
  profileId:     string;
  clerkUserId:   string;
  clientId:      string;
  clientName:    string | null;
  grantedScopes: string[];
}): Promise<string> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('mcp_connections')
      .insert({
        user_id:        params.profileId,
        client_id:      params.clientId,
        client_name:    params.clientName,
        granted_scopes: params.grantedScopes,
        authorized_at:  now,
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new Error(`Failed to record mcp_connection: ${error?.message}`);
    }
    return data.id as string;
  }

  const id    = crypto.randomUUID();
  const store = readLocalStore();
  store.connections[id] = {
    id,
    user_id:        params.profileId,
    clerk_user_id:  params.clerkUserId,
    client_id:      params.clientId,
    client_name:    params.clientName,
    granted_scopes: params.grantedScopes,
    authorized_at:  now,
    last_used_at:   null,
    revoked_at:     null,
  };
  writeLocalStore(store);
  return id;
}

export async function isConnectionActive(connectionId: string): Promise<boolean> {
  if (!connectionId) return false;

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('mcp_connections')
      .select('id, revoked_at')
      .eq('id', connectionId)
      .single();
    if (error || !data) return false;
    return data.revoked_at === null;
  }

  const store = readLocalStore();
  const conn  = store.connections[connectionId];
  return !!conn && conn.revoked_at === null;
}

export async function touchMcpConnection(connectionId: string): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    await db.from('mcp_connections').update({ last_used_at: now }).eq('id', connectionId);
    return;
  }
  const store = readLocalStore();
  if (store.connections[connectionId]) {
    store.connections[connectionId].last_used_at = now;
    writeLocalStore(store);
  }
}

export async function revokeMcpConnection(
  connectionId: string,
  expectedProfileId?: string,
): Promise<boolean> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    let query = db
      .from('mcp_connections')
      .update({ revoked_at: now })
      .eq('id', connectionId)
      .is('revoked_at', null);

    if (expectedProfileId) {
      query = query.eq('user_id', expectedProfileId);
    }

    const { data, error } = await query.select('id');
    if (error) return false;
    await db
      .from('oauth_refresh_tokens')
      .update({ revoked_at: now })
      .eq('connection_id', connectionId)
      .is('revoked_at', null);
    return (data?.length ?? 0) > 0;
  }

  const store = readLocalStore();
  const conn  = store.connections[connectionId];
  if (!conn) return false;
  if (expectedProfileId && conn.user_id !== expectedProfileId) return false;
  conn.revoked_at = now;
  for (const rt of Object.values(store.refreshTokens)) {
    if (rt.connection_id === connectionId && !rt.revoked_at) {
      rt.revoked_at = now;
    }
  }
  writeLocalStore(store);
  return true;
}

// ─── Authorization Codes (PKCE S256, 5-min TTL, single-use) ───────────────────

export async function createAuthorizationCode(params: {
  clientId:      string;
  profileId:     string;
  clerkUserId:   string;
  redirectUri:   string;
  codeChallenge: string;
  scopes:        string[];
  resource:      string | null;
  connectionId:  string;
}): Promise<string> {
  const rawCode   = `rs_code_${crypto.randomBytes(32).toString('base64url')}`;
  const codeHash  = sha256Hex(rawCode);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  const record: AuthorizationCodeRecord = {
    code_hash:             codeHash,
    client_id:             params.clientId,
    user_id:               params.profileId,
    clerk_user_id:         params.clerkUserId,
    redirect_uri:          params.redirectUri,
    code_challenge:        params.codeChallenge,
    code_challenge_method: 'S256',
    scopes:                params.scopes,
    resource:              params.resource,
    connection_id:         params.connectionId,
    expires_at:            expiresAt,
    used_at:               null,
  };

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { error } = await db.from('oauth_authorization_codes').insert(record);
    if (error) throw new Error(`Failed to store authorization code: ${error.message}`);
  } else {
    const store = readLocalStore();
    store.codes[codeHash] = record;
    writeLocalStore(store);
  }

  return rawCode;
}

export async function consumeAuthorizationCode(rawCode: string): Promise<AuthorizationCodeRecord | null> {
  const codeHash = sha256Hex(rawCode);
  const nowIso   = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('oauth_authorization_codes')
      .update({ used_at: nowIso })
      .eq('code_hash', codeHash)
      .is('used_at', null)
      .gt('expires_at', nowIso)
      .select('*')
      .single();

    if (error || !data) return null;
    return data as AuthorizationCodeRecord;
  }

  const store  = readLocalStore();
  const record = store.codes[codeHash];
  if (!record || record.used_at || Date.parse(record.expires_at) <= Date.now()) {
    return null;
  }
  record.used_at = nowIso;
  writeLocalStore(store);
  return record;
}

// ─── Refresh Tokens (30-day TTL, rotated on each use) ─────────────────────────

export async function createRefreshToken(params: {
  connectionId: string;
  clientId:     string;
  profileId:    string;
  clerkUserId:  string;
  scopes:       string[];
  resource:     string | null;
}): Promise<string> {
  const rawToken  = `rs_rt_${crypto.randomBytes(32).toString('base64url')}`;
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const record: RefreshTokenRecord = {
    token_hash:    tokenHash,
    connection_id: params.connectionId,
    client_id:     params.clientId,
    user_id:       params.profileId,
    clerk_user_id: params.clerkUserId,
    scopes:        params.scopes,
    resource:      params.resource,
    expires_at:    expiresAt,
    revoked_at:    null,
  };

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { error } = await db.from('oauth_refresh_tokens').insert(record);
    if (error) throw new Error(`Failed to store refresh token: ${error.message}`);
  } else {
    const store = readLocalStore();
    store.refreshTokens[tokenHash] = record;
    writeLocalStore(store);
  }

  return rawToken;
}

export async function rotateRefreshToken(rawToken: string, clientId: string): Promise<{
  record:          RefreshTokenRecord;
  newRefreshToken: string;
} | null> {
  const tokenHash = sha256Hex(rawToken);
  const nowIso    = new Date().toISOString();
  let existing: RefreshTokenRecord | null = null;

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from('oauth_refresh_tokens')
      .update({ revoked_at: nowIso })
      .eq('token_hash', tokenHash)
      .eq('client_id', clientId)
      .is('revoked_at', null)
      .gt('expires_at', nowIso)
      .select('*')
      .single();
    if (error || !data) return null;
    existing = data as RefreshTokenRecord;
  } else {
    const store = readLocalStore();
    const rt    = store.refreshTokens[tokenHash];
    if (!rt || rt.client_id !== clientId || rt.revoked_at || Date.parse(rt.expires_at) <= Date.now()) {
      return null;
    }
    rt.revoked_at = nowIso;
    writeLocalStore(store);
    existing = rt;
  }

  const active = await isConnectionActive(existing.connection_id);
  if (!active) return null;

  const newRefreshToken = await createRefreshToken({
    connectionId: existing.connection_id,
    clientId:     existing.client_id,
    profileId:    existing.user_id,
    clerkUserId:  existing.clerk_user_id,
    scopes:       existing.scopes,
    resource:     existing.resource,
  });

  return { record: existing, newRefreshToken };
}

export async function revokeByRefreshToken(rawToken: string): Promise<boolean> {
  const tokenHash = sha256Hex(rawToken);

  if (isSupabaseConfigured()) {
    const db = getSupabaseAdmin();
    const { data } = await db
      .from('oauth_refresh_tokens')
      .select('connection_id')
      .eq('token_hash', tokenHash)
      .single();
    if (!data?.connection_id) return false;
    return revokeMcpConnection(data.connection_id as string);
  }

  const store = readLocalStore();
  const rt    = store.refreshTokens[tokenHash];
  if (!rt) return false;
  return revokeMcpConnection(rt.connection_id);
}

// ─── Per-User GitHub OAuth Token Storage (Supabase profiles + local fallback) ─

export async function saveUserGitHubToken(
  clerkUserId: string,
  githubToken: string,
): Promise<void> {
  if (!clerkUserId || !githubToken) return;
  const encrypted = encryptSecret(githubToken);

  if (isSupabaseConfigured()) {
    await upsertProfile({
      clerkUserId,
      githubTokenEncrypted: encrypted,
    });
    return;
  }

  const store = readLocalStore();
  store.userTokens[clerkUserId] = encrypted;
  writeLocalStore(store);
}

/**
 * Resolve the per-user GitHub OAuth token:
 *   1. Read encrypted token from Supabase `profiles` (or local fallback store)
 *   2. If missing, fetch from Clerk OAuth (`clerkClient().users.getUserOauthAccessToken`)
 *      and cache encrypted in `profiles`
 *   3. Returns `''` if user has no GitHub OAuth token linked (never leaks another user's token)
 */
export async function resolveUserGitHubToken(clerkUserId: string): Promise<{
  profileId:   string | null;
  githubToken: string;
}> {
  if (!clerkUserId) return { profileId: null, githubToken: '' };

  let profileId: string | null = null;

  if (isSupabaseConfigured()) {
    const row = await getProfileGitHubTokenEncrypted(clerkUserId);
    if (row) {
      profileId = row.profileId;
      if (row.githubTokenEncrypted) {
        const decrypted = decryptSecret(row.githubTokenEncrypted);
        if (decrypted) return { profileId, githubToken: decrypted };
      }
    } else {
      profileId = await getProfileId(clerkUserId);
    }
  } else {
    profileId = 'local';
    const store = readLocalStore();
    const enc   = store.userTokens[clerkUserId];
    if (enc) {
      const decrypted = decryptSecret(enc);
      if (decrypted) return { profileId, githubToken: decrypted };
    }
  }

  // Fallback: pull from Clerk's stored GitHub OAuth access token (server-side only)
  if (process.env.CLERK_SECRET_KEY) {
    try {
      const { clerkClient } = await import('@clerk/nextjs/server');
      const client = await clerkClient();
      const res    = await client.users.getUserOauthAccessToken(clerkUserId, 'github');
      const token  = res?.data?.[0]?.token ?? '';
      if (token) {
        await saveUserGitHubToken(clerkUserId, token).catch(() => {});
        if (!profileId && isSupabaseConfigured()) {
          profileId = await getProfileId(clerkUserId);
        }
        return { profileId, githubToken: token };
      }
    } catch {
      // User may not have GitHub OAuth connected or Clerk key unavailable in tests
    }
  }

  return { profileId, githubToken: '' };
}

// ─── User-level Connection Summary & Revocation (Phase 4/5) ───────────────────

export interface UserOAuthConnectionSummary {
  profileId:          string | null;
  latestConnection:   McpConnectionRecord | null;
  activeConnection:   McpConnectionRecord | null;
  hasActiveRefresh:   boolean;
  hasPendingAuthCode: boolean;
}

export async function getUserOAuthConnectionSummary(
  clerkUserId: string,
): Promise<UserOAuthConnectionSummary> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const profileId = await getProfileId(clerkUserId);
    if (!profileId) {
      return {
        profileId:          null,
        latestConnection:   null,
        activeConnection:   null,
        hasActiveRefresh:   false,
        hasPendingAuthCode: false,
      };
    }

    const db = getSupabaseAdmin();
    const [{ data: conns }, { data: codes }] = await Promise.all([
      db
        .from('mcp_connections')
        .select('*')
        .eq('user_id', profileId)
        .order('authorized_at', { ascending: false })
        .limit(10),
      db
        .from('oauth_authorization_codes')
        .select('code_hash')
        .eq('user_id', profileId)
        .is('used_at', null)
        .gt('expires_at', nowIso)
        .limit(1),
    ]);

    const list   = (conns ?? []) as McpConnectionRecord[];
    const latest = list[0] ?? null;
    const active = list.find((c) => c.revoked_at === null) ?? null;

    let hasActiveRefresh = false;
    if (active) {
      const { data: rts } = await db
        .from('oauth_refresh_tokens')
        .select('token_hash')
        .eq('connection_id', active.id)
        .is('revoked_at', null)
        .gt('expires_at', nowIso)
        .limit(1);
      hasActiveRefresh = (rts?.length ?? 0) > 0;
    }

    return {
      profileId,
      latestConnection:   latest,
      activeConnection:   active,
      hasActiveRefresh,
      hasPendingAuthCode: (codes?.length ?? 0) > 0,
    };
  }

  // Local fallback mode
  const store = readLocalStore();
  const list = Object.values(store.connections)
    .filter((c) => c.clerk_user_id === clerkUserId || !c.clerk_user_id)
    .sort((a, b) => Date.parse(b.authorized_at) - Date.parse(a.authorized_at));

  const latest = list[0] ?? null;
  const active = list.find((c) => c.revoked_at === null) ?? null;

  const hasActiveRefresh = active
    ? Object.values(store.refreshTokens).some(
        (rt) =>
          rt.connection_id === active.id &&
          rt.revoked_at === null &&
          Date.parse(rt.expires_at) > Date.now(),
      )
    : false;

  const hasPendingAuthCode = Object.values(store.codes).some(
    (c) =>
      c.clerk_user_id === clerkUserId &&
      c.used_at === null &&
      Date.parse(c.expires_at) > Date.now(),
  );

  return {
    profileId:          'local',
    latestConnection:   latest,
    activeConnection:   active,
    hasActiveRefresh,
    hasPendingAuthCode,
  };
}

export async function revokeAllUserMcpConnections(clerkUserId: string): Promise<number> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const profileId = await getProfileId(clerkUserId);
    if (!profileId) return 0;

    const db = getSupabaseAdmin();
    const { data: revokedRows } = await db
      .from('mcp_connections')
      .update({ revoked_at: nowIso })
      .eq('user_id', profileId)
      .is('revoked_at', null)
      .select('id');

    const ids = (revokedRows ?? []).map((r: { id: string }) => r.id);
    if (ids.length > 0) {
      await db
        .from('oauth_refresh_tokens')
        .update({ revoked_at: nowIso })
        .in('connection_id', ids)
        .is('revoked_at', null);
    }
    return ids.length;
  }

  const store = readLocalStore();
  let count   = 0;
  const revokedIds = new Set<string>();
  for (const conn of Object.values(store.connections)) {
    if ((conn.clerk_user_id === clerkUserId || !conn.clerk_user_id) && conn.revoked_at === null) {
      conn.revoked_at = nowIso;
      revokedIds.add(conn.id);
      count++;
    }
  }
  for (const rt of Object.values(store.refreshTokens)) {
    if (revokedIds.has(rt.connection_id) && rt.revoked_at === null) {
      rt.revoked_at = nowIso;
    }
  }
  if (count > 0) writeLocalStore(store);
  return count;
}

export interface ManagedMcpConnectionItem extends McpConnectionRecord {
  status: 'active' | 'expired' | 'revoked';
}

export interface McpAuditLogItem {
  id:             string;
  tool_name:      string;
  arguments_hash: string | null;
  result_summary: string | null;
  duration_ms:    number | null;
  created_at:     string;
}

export async function listUserMcpConnections(
  clerkUserId: string,
): Promise<ManagedMcpConnectionItem[]> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const profileId = await getProfileId(clerkUserId);
    if (!profileId) return [];

    const db = getSupabaseAdmin();
    const [{ data: conns }, { data: rts }] = await Promise.all([
      db
        .from('mcp_connections')
        .select('*')
        .eq('user_id', profileId)
        .order('authorized_at', { ascending: false })
        .limit(50),
      db
        .from('oauth_refresh_tokens')
        .select('connection_id')
        .eq('user_id', profileId)
        .is('revoked_at', null)
        .gt('expires_at', nowIso),
    ]);

    const activeRtConnIds = new Set(
      (rts ?? []).map((r: { connection_id: string }) => r.connection_id),
    );

    return ((conns ?? []) as McpConnectionRecord[]).map((c) => {
      let status: ManagedMcpConnectionItem['status'] = 'active';
      if (c.revoked_at) {
        status = 'revoked';
      } else {
        const ageSec = (Date.now() - Date.parse(c.authorized_at)) / 1000;
        if (!activeRtConnIds.has(c.id) && ageSec >= 3600) {
          status = 'expired';
        }
      }
      return { ...c, status };
    });
  }

  const store = readLocalStore();
  return Object.values(store.connections)
    .filter((c) => c.clerk_user_id === clerkUserId || !c.clerk_user_id)
    .sort((a, b) => Date.parse(b.authorized_at) - Date.parse(a.authorized_at))
    .map((c) => {
      let status: ManagedMcpConnectionItem['status'] = 'active';
      if (c.revoked_at) {
        status = 'revoked';
      } else {
        const hasRt = Object.values(store.refreshTokens).some(
          (rt) =>
            rt.connection_id === c.id &&
            rt.revoked_at === null &&
            Date.parse(rt.expires_at) > Date.now(),
        );
        const ageSec = (Date.now() - Date.parse(c.authorized_at)) / 1000;
        if (!hasRt && ageSec >= 3600) status = 'expired';
      }
      return { ...c, status };
    });
}

export async function listUserAuditLogs(
  clerkUserId: string,
  limit = 50,
): Promise<McpAuditLogItem[]> {
  if (!isSupabaseConfigured()) return [];

  const profileId = await getProfileId(clerkUserId);
  if (!profileId) return [];

  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from('mcp_audit_logs')
    .select('id, tool_name, arguments_hash, result_summary, duration_ms, created_at')
    .eq('user_id', profileId)
    .order('created_at', { ascending: false })
    .limit(Math.max(1, Math.min(200, limit)));

  if (error) {
    throw new Error(`Failed to fetch audit logs: ${error.message}`);
  }
  return (data ?? []) as McpAuditLogItem[];
}
