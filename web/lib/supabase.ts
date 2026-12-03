/**
 * REPOSOUL — Supabase server-side client
 *
 * Uses the SERVICE ROLE key — only ever used in Next.js API routes
 * and server components. NEVER imported in client components or
 * passed to the browser.
 *
 * Ownership is enforced at the application layer by passing
 * profileId to every query (.eq('user_id', profileId)), which is
 * safer than relying on RLS session settings in a serverless
 * connection-pool environment.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

let _client: SupabaseClient | null = null;

/**
 * Returns the Supabase admin client (service role).
 * Throws clearly if env vars are missing so misconfigured
 * deployments fail at the first request rather than silently.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (_client) return _client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and ' +
      'SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in your environment. ' +
      'See .env.example for the full list of required variables.',
    );
  }

  _client = createClient(url, key, {
    auth: {
      // Disable automatic session management — this is a server-side admin client
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return _client;
}

/**
 * Returns true when Supabase is configured in this environment.
 * Use this to decide whether to use the DB or fall back to local JSON.
 */
export function isSupabaseConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
  );
}

/**
 * Resolve a Clerk user ID to the internal profile UUID.
 * Returns null if the profile does not exist yet (needs /api/profile upsert).
 */
export async function getProfileId(clerkUserId: string): Promise<string | null> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from('profiles')
    .select('id')
    .eq('clerk_user_id', clerkUserId)
    .single();

  if (error || !data) return null;
  return data.id as string;
}

/**
 * Upsert a profile row for the given Clerk user.
 * Safe to call on every sign-in — idempotent.
 */
export async function upsertProfile(params: {
  clerkUserId: string;
  githubUsername?: string | null;
  email?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  githubTokenEncrypted?: string | null;
}): Promise<string> {
  const db = getSupabaseAdmin();

  const row: Record<string, unknown> = {
    clerk_user_id:   params.clerkUserId,
    github_username: params.githubUsername ?? null,
    email:           params.email ?? null,
    display_name:    params.displayName ?? null,
    avatar_url:      params.avatarUrl ?? null,
    updated_at:      new Date().toISOString(),
  };

  if (params.githubTokenEncrypted) {
    row.github_token_encrypted   = params.githubTokenEncrypted;
    row.github_token_updated_at  = new Date().toISOString();
  }

  const { data, error } = await db
    .from('profiles')
    .upsert(row, { onConflict: 'clerk_user_id' })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(`Failed to upsert profile: ${error?.message}`);
  }

  return data.id as string;
}

/**
 * Fetch the encrypted per-user GitHub OAuth token stored in `profiles`.
 * Returns null if the profile does not exist or has no stored token.
 */
export async function getProfileGitHubTokenEncrypted(clerkUserId: string): Promise<{
  profileId: string;
  githubTokenEncrypted: string | null;
} | null> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from('profiles')
    .select('id, github_token_encrypted')
    .eq('clerk_user_id', clerkUserId)
    .single();

  if (error || !data) return null;
  return {
    profileId:            data.id as string,
    githubTokenEncrypted: (data.github_token_encrypted as string | null) ?? null,
  };
}
