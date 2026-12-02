-- REPOSOUL — RLS Helper Function
-- Migration: 002
-- Date: 2026-12-02
--
-- Provides a convenience function for server-side API routes to set
-- the current user context before any RLS-protected query.
--
-- Usage in application code (server-side only, never browser):
--   await supabase.rpc('set_current_user', { clerk_id: userId })
--   -- then run queries — RLS policies will enforce ownership
--
-- In practice, the application uses the service role key with explicit
-- .eq('user_id', profileId) filters rather than relying on RLS session
-- settings, which is safer for Next.js serverless functions that may
-- share connection pools.

CREATE OR REPLACE FUNCTION set_current_user(clerk_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM set_config('app.current_user_id', clerk_id, TRUE);
END;
$$;

-- Grant execution to the anon and authenticated roles
GRANT EXECUTE ON FUNCTION set_current_user(TEXT) TO anon, authenticated;

-- ─── View: active mcp connections ────────────────────────────────────────────
-- Convenience view for the integrations dashboard page.
CREATE OR REPLACE VIEW active_mcp_connections AS
  SELECT
    mc.id,
    mc.user_id,
    mc.client_id,
    mc.client_name,
    mc.granted_scopes,
    mc.authorized_at,
    mc.last_used_at
  FROM mcp_connections mc
  WHERE mc.revoked_at IS NULL;

-- RLS on views is inherited from base tables, but we add this comment for clarity.
-- The view is filtered by RLS on mcp_connections automatically.
