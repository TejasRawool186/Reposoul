-- REPOSOUL — OAuth 2.1 Authorization Tables & Per-User GitHub Token Storage
-- Migration: 003
-- Date: 2026-12-02
--
-- Supports Phase 3 OAuth 2.1 Authorization Server (RFC 7591 DCR, PKCE S256,
-- refresh token rotation, and encrypted per-user GitHub OAuth tokens).
--
-- To apply locally:  psql $DATABASE_URL -f supabase/migrations/003_oauth_tables.sql
-- To apply via Supabase CLI: supabase db push

-- ─── Extend profiles with encrypted per-user GitHub OAuth token ──────────────
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS github_token_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS github_token_updated_at TIMESTAMPTZ;

-- ─── oauth_clients (RFC 7591 Dynamic Client Registration + pre-registered) ────
CREATE TABLE IF NOT EXISTS oauth_clients (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id                  TEXT NOT NULL UNIQUE,
  client_name                TEXT NOT NULL,
  redirect_uris              TEXT[] NOT NULL,
  grant_types                TEXT[] NOT NULL DEFAULT '{authorization_code,refresh_token}',
  response_types             TEXT[] NOT NULL DEFAULT '{code}',
  token_endpoint_auth_method TEXT NOT NULL DEFAULT 'none',
  scopes                     TEXT[] NOT NULL DEFAULT '{}',
  is_dynamic                 BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS oauth_clients_client_id_idx ON oauth_clients(client_id);

ALTER TABLE oauth_clients ENABLE ROW LEVEL SECURITY;

-- Client metadata is managed server-side via service role only.
CREATE POLICY "oauth_clients: service role only"
  ON oauth_clients FOR ALL
  USING (FALSE);

-- ─── oauth_authorization_codes (short-lived single-use PKCE codes) ───────────
CREATE TABLE IF NOT EXISTS oauth_authorization_codes (
  code_hash             TEXT PRIMARY KEY,
  client_id             TEXT NOT NULL,
  user_id               UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  clerk_user_id         TEXT NOT NULL,
  redirect_uri          TEXT NOT NULL,
  code_challenge        TEXT NOT NULL,
  code_challenge_method TEXT NOT NULL DEFAULT 'S256',
  scopes                TEXT[] NOT NULL DEFAULT '{}',
  resource              TEXT,
  connection_id         UUID REFERENCES mcp_connections(id) ON DELETE CASCADE,
  expires_at            TIMESTAMPTZ NOT NULL,
  used_at               TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS oauth_auth_codes_expires_idx
  ON oauth_authorization_codes(expires_at);

ALTER TABLE oauth_authorization_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "oauth_authorization_codes: service role only"
  ON oauth_authorization_codes FOR ALL
  USING (FALSE);

-- ─── oauth_refresh_tokens (rotatable refresh tokens bound to mcp_connections) ─
CREATE TABLE IF NOT EXISTS oauth_refresh_tokens (
  token_hash    TEXT PRIMARY KEY,
  connection_id UUID NOT NULL REFERENCES mcp_connections(id) ON DELETE CASCADE,
  client_id     TEXT NOT NULL,
  user_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  clerk_user_id TEXT NOT NULL,
  scopes        TEXT[] NOT NULL DEFAULT '{}',
  resource      TEXT,
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS oauth_refresh_tokens_conn_idx
  ON oauth_refresh_tokens(connection_id);

ALTER TABLE oauth_refresh_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "oauth_refresh_tokens: service role only"
  ON oauth_refresh_tokens FOR ALL
  USING (FALSE);

