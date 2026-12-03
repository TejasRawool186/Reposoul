-- REPOSOUL — Cloud Task Events Table & Realtime Publication
-- Migration: 004
-- Date: 2026-12-02
--
-- Replaces the in-process EventEmitter (workspace-events.ts) for cloud MCP
-- task reporting (`report_task_started`, `report_task_progress`,
-- `report_task_completed`, `report_task_failed`, `report_validation_result`).
--
-- To apply via Supabase SQL Editor: paste and run.
-- To apply via psql: psql $DATABASE_URL -f supabase/migrations/004_tasks.sql

CREATE TABLE IF NOT EXISTS tasks (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  task_key     TEXT,
  type         TEXT NOT NULL CHECK (type IN (
    'task_started',
    'task_progress',
    'task_completed',
    'task_failed',
    'validation_started',
    'validation_completed',
    'validation_failed'
  )),
  status       TEXT NOT NULL DEFAULT 'running' CHECK (status IN (
    'running',
    'completed',
    'failed'
  )),
  detail       TEXT NOT NULL,
  metadata     JSONB NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tasks_workspace_created_idx
  ON tasks(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS tasks_user_created_idx
  ON tasks(user_id, created_at DESC);

CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tasks: own rows only"
  ON tasks FOR ALL
  USING (user_id = (
    SELECT id FROM profiles
    WHERE clerk_user_id = current_setting('app.current_user_id', TRUE)
  ));

-- Enable Supabase Realtime replication for `tasks` (idempotent)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE tasks;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

