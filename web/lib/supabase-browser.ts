/**
 * REPOSOUL — Browser Supabase Client (Realtime subscriptions only)
 *
 * Uses ONLY the public publishable / anon key (`NEXT_PUBLIC_SUPABASE_URL` +
 * `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
 * NEVER imports or references `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_SECRET_KEY`.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let _browserClient: SupabaseClient | null = null;

export function isBrowserSupabaseConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function getSupabaseBrowser(): SupabaseClient | null {
  if (!isBrowserSupabaseConfigured()) return null;
  if (_browserClient) return _browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )!;

  _browserClient = createClient(url, key, {
    auth: {
      persistSession:   false,
      autoRefreshToken: false,
    },
    realtime: {
      params: { eventsPerSecond: 20 },
    },
  });

  return _browserClient;
}

