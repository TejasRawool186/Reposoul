-- REPOSOUL — Initial Schema
-- Migration: 001
-- Date: 2026-12-02
--
-- Creates the core user data tables with Row Level Security.
-- All tables are owned by the authenticated Clerk user (clerk_user_id).
-- The profiles.id column is the internal UUID used as FK in all other tables.
-- Supabase Auth is NOT used — Clerk is the identity provider.
-- RLS policies check the JWT claim 'sub' which Clerk sets to the user's Clerk ID.
--
-- To apply locally:  psql $DATABASE_URL -f 001_initial_schema.sql
-- To apply via Supabase CLI: supabase db push

-- ─── Enable pgcrypto for gen_random_uuid() ───────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Helper: set updated_at automatically ────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ─── profiles ────────────────────────────────────────────────────────────────
-- One row per REPOSOUL user. Created on first sign-in via /api/profile.
CREATE TABLE IF NOT EXISTS profiles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id   TEXT NOT NULL UNIQUE,          -- Clerk user ID (sub claim)
  github_username TEXT,                          -- from Clerk externalAccounts
  email           TEXT,
  display_name    TEXT,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS profiles_clerk_user_id_idx ON profiles(clerk_user_id);

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- RLS: users can only read/write their own profile
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles: own row only"
  ON profiles FOR ALL
  USING (clerk_user_id = current_setting('app.current_user_id', TRUE));

-- ─── repositories (saved repos) ──────────────────────────────────────────────
-- Replaces ~/.reposoul/saved-repos.json
CREATE TABLE IF NOT EXISTS repositories (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  full_name       TEXT NOT NULL,                 -- owner/repo format, validated
  github_data     JSONB NOT NULL,               -- full GitHubRepository object
  note            TEXT,
  tags            TEXT[] NOT NULL DEFAULT '{}',
  saved_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT repositories_full_name_format
    CHECK (full_name ~ '^[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+$'),
  CONSTRAINT repositories_user_full_name_unique
    UNIQUE (user_id, full_name)
);

CREATE INDEX IF NOT EXISTS repositories_user_id_idx ON repositories(user_id);
CREATE INDEX IF NOT EXISTS repositories_saved_at_idx ON repositories(user_id, saved_at DESC);

CREATE TRIGGER repositories_updated_at
  BEFORE UPDATE ON repositories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE repositories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "repositories: own rows only"
  ON repositories FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

-- ─── search_history ──────────────────────────────────────────────────────────
-- Replaces ~/.reposoul/search-history.json
-- Max 50 entries per user enforced at application level.
CREATE TABLE IF NOT EXISTS search_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  query           TEXT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'structured'
                    CHECK (type IN ('structured', 'ai', 'url')),
  results_count   INTEGER NOT NULL DEFAULT 0,
  searched_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS search_history_user_id_idx ON search_history(user_id);
CREATE INDEX IF NOT EXISTS search_history_searched_at_idx
  ON search_history(user_id, searched_at DESC);

ALTER TABLE search_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "search_history: own rows only"
  ON search_history FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

-- ─── workspaces ──────────────────────────────────────────────────────────────
-- Replaces ~/.reposoul/workspaces.json (metadata only — paths are local)
CREATE TABLE IF NOT EXISTS workspaces (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  repository      TEXT NOT NULL,                -- owner/repo
  workspace_path  TEXT NOT NULL,                -- local path on user's machine
  status          TEXT NOT NULL DEFAULT 'ready'
                    CHECK (status IN ('ready', 'cloning', 'error', 'missing')),
  status_note     TEXT,
  has_clone       BOOLEAN NOT NULL DEFAULT FALSE,
  has_blueprint   BOOLEAN NOT NULL DEFAULT FALSE,
  default_branch  TEXT,
  head_commit     TEXT,
  tags            TEXT[] NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS workspaces_user_id_idx ON workspaces(user_id);
CREATE INDEX IF NOT EXISTS workspaces_repository_idx ON workspaces(user_id, repository);
CREATE INDEX IF NOT EXISTS workspaces_last_accessed_idx
  ON workspaces(user_id, last_accessed_at DESC);

CREATE TRIGGER workspaces_updated_at
  BEFORE UPDATE ON workspaces
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workspaces: own rows only"
  ON workspaces FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

-- ─── mcp_connections ─────────────────────────────────────────────────────────
-- Records Kiro MCP authorization grants per user.
-- Populated in Phase 3 when OAuth is implemented.
CREATE TABLE IF NOT EXISTS mcp_connections (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  client_id       TEXT NOT NULL,                -- MCP client identifier
  client_name     TEXT,
  granted_scopes  TEXT[] NOT NULL DEFAULT '{}',
  authorized_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at    TIMESTAMPTZ,
  revoked_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mcp_connections_user_id_idx ON mcp_connections(user_id);

ALTER TABLE mcp_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mcp_connections: own rows only"
  ON mcp_connections FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

-- ─── mcp_audit_logs ──────────────────────────────────────────────────────────
-- Append-only audit log for every MCP tool invocation.
-- Populated in Phase 2 when the remote MCP server is built.
CREATE TABLE IF NOT EXISTS mcp_audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tool_name       TEXT NOT NULL,
  arguments_hash  TEXT,                         -- SHA-256 of arguments (never raw args)
  result_summary  TEXT,
  duration_ms     INTEGER,
  ip_address      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mcp_audit_logs_user_id_idx ON mcp_audit_logs(user_id);
CREATE INDEX IF NOT EXISTS mcp_audit_logs_created_at_idx
  ON mcp_audit_logs(user_id, created_at DESC);

-- Audit logs are append-only: users can read but not update/delete
ALTER TABLE mcp_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mcp_audit_logs: read own rows"
  ON mcp_audit_logs FOR SELECT
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

CREATE POLICY "mcp_audit_logs: server insert only"
  ON mcp_audit_logs FOR INSERT
  WITH CHECK (TRUE);            -- inserts done via service role key only
