/**
 * REPOSOUL — Search History — Database Adapter
 *
 * Cloud path: Supabase `search_history` table, scoped by profileId.
 * Local fallback: SearchHistoryService JSON file.
 *
 * Max 50 entries per user enforced at application level (matches local service).
 */

import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

export interface SearchHistoryRow {
  id:            string;
  query:         string;
  type:          'structured' | 'ai' | 'url';
  results_count: number;
  searched_at:   string;
}

const MAX_HISTORY = 50;

// ─── Cloud implementation ─────────────────────────────────────────────────────

async function listCloud(profileId: string): Promise<SearchHistoryRow[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from('search_history')
    .select('id, query, type, results_count, searched_at')
    .eq('user_id', profileId)
    .order('searched_at', { ascending: false })
    .limit(MAX_HISTORY);

  if (error) throw new Error(`Failed to list search history: ${error.message}`);

  return (data ?? []).map((r: any) => ({
    id:            r.id,
    query:         r.query,
    type:          r.type as SearchHistoryRow['type'],
    results_count: r.results_count,
    searched_at:   r.searched_at,
  }));
}

async function recordCloud(
  profileId: string,
  query: string,
  type: SearchHistoryRow['type'],
  resultsCount: number,
): Promise<SearchHistoryRow> {
  const db = getSupabaseAdmin();

  // Deduplicate: remove any existing entry with the same query (case-insensitive)
  await db
    .from('search_history')
    .delete()
    .eq('user_id', profileId)
    .ilike('query', query.trim());

  // Enforce max 50: delete oldest entries beyond the limit
  const { data: oldest } = await db
    .from('search_history')
    .select('id')
    .eq('user_id', profileId)
    .order('searched_at', { ascending: true })
    .limit(1000);

  if (oldest && oldest.length >= MAX_HISTORY) {
    const toDelete = oldest.slice(0, oldest.length - MAX_HISTORY + 1).map((r: any) => r.id);
    await db.from('search_history').delete().in('id', toDelete);
  }

  const { data, error } = await db
    .from('search_history')
    .insert({
      user_id:       profileId,
      query:         query.trim(),
      type,
      results_count: resultsCount,
      searched_at:   new Date().toISOString(),
    })
    .select('id, query, type, results_count, searched_at')
    .single();

  if (error || !data) throw new Error(`Failed to record search: ${error?.message}`);

  return {
    id:            data.id,
    query:         data.query,
    type:          data.type,
    results_count: data.results_count,
    searched_at:   data.searched_at,
  };
}

async function removeCloud(profileId: string, id: string): Promise<boolean> {
  const db = getSupabaseAdmin();
  const { error, count } = await db
    .from('search_history')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', profileId);

  if (error) throw new Error(`Failed to remove history entry: ${error.message}`);
  return (count ?? 0) > 0;
}

async function clearCloud(profileId: string): Promise<void> {
  const db = getSupabaseAdmin();
  const { error } = await db
    .from('search_history')
    .delete()
    .eq('user_id', profileId);

  if (error) throw new Error(`Failed to clear search history: ${error.message}`);
}

// ─── Local-JSON fallback ──────────────────────────────────────────────────────

function getLocalService() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { SearchHistoryService } = require('../../../../dist/services/search-history-service');
  return new SearchHistoryService() as any;
}

function localToRow(entry: any): SearchHistoryRow {
  return {
    id:            entry.id,
    query:         entry.query,
    type:          entry.type,
    results_count: entry.resultsCount,
    searched_at:   entry.searchedAt,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function listSearchHistory(profileId: string): Promise<SearchHistoryRow[]> {
  if (isSupabaseConfigured()) return listCloud(profileId);
  return getLocalService().list().map(localToRow);
}

export async function recordSearch(
  profileId: string,
  query: string,
  type: SearchHistoryRow['type'] = 'structured',
  resultsCount = 0,
): Promise<SearchHistoryRow> {
  if (isSupabaseConfigured()) return recordCloud(profileId, query, type, resultsCount);
  return localToRow(getLocalService().record(query, type, resultsCount));
}

export async function removeSearchEntry(profileId: string, id: string): Promise<boolean> {
  if (isSupabaseConfigured()) return removeCloud(profileId, id);
  return getLocalService().remove(id);
}

export async function clearSearchHistory(profileId: string): Promise<void> {
  if (isSupabaseConfigured()) { await clearCloud(profileId); return; }
  getLocalService().clear();
}
