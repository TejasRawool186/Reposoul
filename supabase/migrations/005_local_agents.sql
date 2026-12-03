-- REPOSOUL — Optional Local Agent Tables
-- Migration: 005
-- Date: 2026-12-03
--
-- Supports Phase 6 Optional Local Agent:
--   - local_agent_pairing_codes: 60-second 6-char pairing codes
--   - local_agents: paired devices with workspace allowlists & capabilities
--   - local_agent_sessions: rotatable, revocable device-scoped credentials
--   - local_agent_commands: dashboard -> local agent command queue (clone, open_kiro, validate)
--
-- To apply via Supabase SQL Editor: paste and run.
-- To apply via psql: psql $DATABASE_URL -f supabase/migrations/005_local_agents.sql

CREATE TABLE IF NOT EXISTS local_agents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  device_name   TEXT NOT NULL,
  platform      TEXT NOT NULL,
  hostname      TEXT,
  allowed_roots TEXT[] NOT NULL DEFAULT '{}',
  capabilities  JSONB NOT NULL DEFAULT '{}',
  paired_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at  TIMESTAMPTZ,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS local_agents_user_id_idx ON local_agents(user_id);

ALTER TABLE local_agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "local_agents: own rows only"
  ON local_agents FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

CREATE TABLE IF NOT EXISTS local_agent_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id     UUID NOT NULL REFERENCES local_agents(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  expires_at   TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS local_agent_sessions_agent_idx ON local_agent_sessions(agent_id);

ALTER TABLE local_agent_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "local_agent_sessions: service role only"
  ON local_agent_sessions FOR ALL
  USING (FALSE);

CREATE TABLE IF NOT EXISTS local_agent_pairing_codes (
  code_hash                     TEXT PRIMARY KEY,
  device_name                   TEXT NOT NULL,
  platform                      TEXT NOT NULL,
  hostname                      TEXT,
  allowed_roots                 TEXT[] NOT NULL DEFAULT '{}',
  capabilities                  JSONB NOT NULL DEFAULT '{}',
  pairing_secret_hash           TEXT NOT NULL,
  user_id                       UUID REFERENCES profiles(id) ON DELETE CASCADE,
  agent_id                      UUID REFERENCES local_agents(id) ON DELETE CASCADE,
  issued_device_token_encrypted TEXT,
  expires_at                    TIMESTAMPTZ NOT NULL,
  claimed_at                    TIMESTAMPTZ,
  created_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS local_agent_pairing_expires_idx
  ON local_agent_pairing_codes(expires_at);

ALTER TABLE local_agent_pairing_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "local_agent_pairing_codes: service role only"
  ON local_agent_pairing_codes FOR ALL
  USING (FALSE);

CREATE TABLE IF NOT EXISTS local_agent_commands (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id     UUID NOT NULL REFERENCES local_agents(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  command_type TEXT NOT NULL CHECK (command_type IN ('clone', 'open_kiro', 'validate')),
  payload      JSONB NOT NULL DEFAULT '{}',
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  result       JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS local_agent_commands_agent_status_idx
  ON local_agent_commands(agent_id, status, created_at ASC);

CREATE TRIGGER local_agent_commands_updated_at
  BEFORE UPDATE ON local_agent_commands
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE local_agent_commands ENABLE ROW LEVEL SECURITY;

CREATE POLICY "local_agent_commands: own rows only"
  ON local_agent_commands FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

