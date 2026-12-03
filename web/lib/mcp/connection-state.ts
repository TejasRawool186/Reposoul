/**
 * REPOSOUL — Kiro MCP Connection State Machine (Phase 4)
 *
 * Implements the 7 official connection states from PRODUCTION.md §8:
 *   - `not_connected`: no authorization grant and no pending install click
 *   - `link_opened`: user clicked "Add RepoSoul to Kiro", waiting for Kiro
 *   - `oauth_pending`: Kiro opened `/oauth/authorize` (or unused auth code exists)
 *   - `connected`: active non-revoked grant in `mcp_connections`
 *   - `expired`: active row exists but refresh/access grant expired
 *   - `revoked`: latest grant was explicitly revoked
 *   - `error`: error reported during setup/connection check
 */

import {
  REMOTE_MCP_TOOLS,
  type RemoteToolDescriptor,
} from '@/lib/kiro-install';
import { ACCESS_TOKEN_TTL_SECONDS } from '@/lib/oauth/jwt';
import {
  getUserOAuthConnectionSummary,
  revokeAllUserMcpConnections,
} from '@/lib/oauth/store';
import { SCOPE_DESCRIPTIONS, type OAuthScope } from '@/lib/oauth/scopes';

export type KiroConnectionState =
  | 'not_connected'
  | 'link_opened'
  | 'oauth_pending'
  | 'connected'
  | 'expired'
  | 'revoked'
  | 'error';

export interface InstallAttemptEntry {
  state:        'link_opened' | 'oauth_pending' | 'error';
  updatedAt:    number;
  errorMessage?: string;
}

export interface ConnectionToolStatus extends RemoteToolDescriptor {
  granted: boolean;
}

export interface KiroConnectionSnapshot {
  state:          KiroConnectionState;
  errorMessage:   string | null;
  lastVerifiedAt: string | null;
  connection: {
    id:            string;
    clientId:      string;
    clientName:    string | null;
    grantedScopes: Array<{ scope: string; label: string; description: string }>;
    authorizedAt:  string;
    lastUsedAt:    string | null;
    revokedAt:     string | null;
  } | null;
  tools: ConnectionToolStatus[];
}

const ATTEMPT_TTL_MS = 15 * 60 * 1000;
const attemptStore   = new Map<string, InstallAttemptEntry>();

export function markInstallAttempt(
  clerkUserId: string,
  state: InstallAttemptEntry['state'],
  errorMessage?: string,
): void {
  if (!clerkUserId) return;
  attemptStore.set(clerkUserId, {
    state,
    updatedAt: Date.now(),
    errorMessage,
  });
}

export function clearInstallAttempt(clerkUserId: string): void {
  if (!clerkUserId) return;
  attemptStore.delete(clerkUserId);
}

function getFreshAttempt(clerkUserId: string): InstallAttemptEntry | null {
  const entry = attemptStore.get(clerkUserId);
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > ATTEMPT_TTL_MS) {
    attemptStore.delete(clerkUserId);
    return null;
  }
  return entry;
}

function mapScopes(scopes: readonly string[]) {
  return scopes.map((s) => {
    const desc = SCOPE_DESCRIPTIONS[s as OAuthScope];
    return {
      scope:       s,
      label:       desc?.label ?? s,
      description: desc?.description ?? 'Authorized scope',
    };
  });
}

function mapTools(grantedScopes: readonly string[]): ConnectionToolStatus[] {
  return REMOTE_MCP_TOOLS.map((tool) => ({
    ...tool,
    granted: grantedScopes.includes(tool.requiredScope),
  }));
}

export async function getKiroConnectionSnapshot(
  clerkUserId: string,
): Promise<KiroConnectionSnapshot> {
  const summary = await getUserOAuthConnectionSummary(clerkUserId);
  const attempt = getFreshAttempt(clerkUserId);

  const latestAuthMs = summary.latestConnection
    ? Date.parse(summary.latestConnection.authorized_at)
    : 0;
  const latestRevokeMs = summary.latestConnection?.revoked_at
    ? Date.parse(summary.latestConnection.revoked_at)
    : 0;

  // 1. Explicit error newer than any authorization or revocation
  if (
    attempt?.state === 'error' &&
    attempt.updatedAt > Math.max(latestAuthMs, latestRevokeMs)
  ) {
    return {
      state:          'error',
      errorMessage:   attempt.errorMessage ?? 'Connection attempt failed.',
      lastVerifiedAt: null,
      connection:     null,
      tools:          mapTools([]),
    };
  }

  // 2. Active grant in mcp_connections
  if (summary.activeConnection) {
    const conn         = summary.activeConnection;
    const authAgeSec   = (Date.now() - Date.parse(conn.authorized_at)) / 1000;
    const stillValid   = summary.hasActiveRefresh || authAgeSec < ACCESS_TOKEN_TTL_SECONDS;
    const lastVerified = conn.last_used_at ?? conn.authorized_at;

    // If user explicitly started a fresh reconnect after previous grant expired
    if (!stillValid && attempt && attempt.updatedAt > Date.parse(conn.authorized_at)) {
      return {
        state:          attempt.state,
        errorMessage:   null,
        lastVerifiedAt: lastVerified,
        connection: {
          id:            conn.id,
          clientId:      conn.client_id,
          clientName:    conn.client_name,
          grantedScopes: mapScopes(conn.granted_scopes),
          authorizedAt:  conn.authorized_at,
          lastUsedAt:    conn.last_used_at,
          revokedAt:     conn.revoked_at,
        },
        tools: mapTools([]),
      };
    }

    return {
      state:          stillValid ? 'connected' : 'expired',
      errorMessage:   null,
      lastVerifiedAt: lastVerified,
      connection: {
        id:            conn.id,
        clientId:      conn.client_id,
        clientName:    conn.client_name,
        grantedScopes: mapScopes(conn.granted_scopes),
        authorizedAt:  conn.authorized_at,
        lastUsedAt:    conn.last_used_at,
        revokedAt:     conn.revoked_at,
      },
      tools: mapTools(stillValid ? conn.granted_scopes : []),
    };
  }

  // 3. Pending OAuth consent (authorization code seeded or consent page opened)
  if (
    summary.hasPendingAuthCode ||
    (attempt?.state === 'oauth_pending' && attempt.updatedAt > Math.max(latestAuthMs, latestRevokeMs))
  ) {
    return {
      state:          'oauth_pending',
      errorMessage:   null,
      lastVerifiedAt: null,
      connection:     null,
      tools:          mapTools([]),
    };
  }

  // 4. Link opened (waiting for Kiro to start OAuth)
  if (
    attempt?.state === 'link_opened' &&
    attempt.updatedAt > Math.max(latestAuthMs, latestRevokeMs)
  ) {
    return {
      state:          'link_opened',
      errorMessage:   null,
      lastVerifiedAt: null,
      connection:     null,
      tools:          mapTools([]),
    };
  }

  // 5. Latest connection was revoked
  if (summary.latestConnection?.revoked_at) {
    return {
      state:          'revoked',
      errorMessage:   null,
      lastVerifiedAt: summary.latestConnection.last_used_at ?? summary.latestConnection.authorized_at,
      connection: {
        id:            summary.latestConnection.id,
        clientId:      summary.latestConnection.client_id,
        clientName:    summary.latestConnection.client_name,
        grantedScopes: mapScopes(summary.latestConnection.granted_scopes),
        authorizedAt:  summary.latestConnection.authorized_at,
        lastUsedAt:    summary.latestConnection.last_used_at,
        revokedAt:     summary.latestConnection.revoked_at,
      },
      tools: mapTools([]),
    };
  }

  // 6. Never connected
  return {
    state:          'not_connected',
    errorMessage:   null,
    lastVerifiedAt: null,
    connection:     null,
    tools:          mapTools([]),
  };
}

export async function disconnectKiroConnections(clerkUserId: string): Promise<{
  revokedCount: number;
  snapshot:     KiroConnectionSnapshot;
}> {
  const revokedCount = await revokeAllUserMcpConnections(clerkUserId);
  clearInstallAttempt(clerkUserId);
  const snapshot = await getKiroConnectionSnapshot(clerkUserId);
  return { revokedCount, snapshot };
}

