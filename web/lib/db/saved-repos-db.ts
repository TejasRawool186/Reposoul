/**
 * REPOSOUL — Saved Repositories — Database Adapter
 *
 * Cloud path: Supabase `repositories` table, scoped by profileId.
 * Local fallback: SavedRepoService JSON file (used when Supabase is not configured).
 *
 * All functions are server-side only. Never import in client components.
 */

import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

// Use a minimal local type to avoid cross-package import paths
// The full GitHubRepository object is stored as JSONB and returned as-is
export type GitHubRepositoryData = Record<string, unknown> & {
  full_name: string;
  id: number;
};

export interface SavedRepoRow {
  id:         string;
  full_name:  string;
  repository: GitHubRepositoryData;
  note:       string | null;
  tags:       string[];
  saved_at:   string;
}

// ─── Cloud implementation ─────────────────────────────────────────────────────

async function listCloud(profileId: string): Promise<SavedRepoRow[]> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from('repositories')
    .select('id, full_name, github_data, note, tags, saved_at')
    .eq('user_id', profileId)
    .order('saved_at', { ascending: false });

  if (error) throw new Error(`Failed to list saved repos: ${error.message}`);

  return (data ?? []).map((r: any) => ({
    id:         r.id,
    full_name:  r.full_name,
    repository: r.github_data as GitHubRepositoryData,
    note:       r.note,
    tags:       r.tags ?? [],
    saved_at:   r.saved_at,
  }));
}

async function saveCloud(
  profileId: string,
  repo: GitHubRepositoryData,
  note: string | null,
  tags: string[],
): Promise<SavedRepoRow> {
  const db = getSupabaseAdmin();

  const { data, error } = await db
    .from('repositories')
    .upsert(
      {
        user_id:     profileId,
        full_name:   repo.full_name,
        github_data: repo,
        note,
        tags,
        saved_at:    new Date().toISOString(),
        updated_at:  new Date().toISOString(),
      },
      { onConflict: 'user_id,full_name' },
    )
    .select('id, full_name, github_data, note, tags, saved_at')
    .single();

  if (error || !data) throw new Error(`Failed to save repo: ${error?.message}`);

  return {
    id:         data.id,
    full_name:  data.full_name,
    repository: data.github_data as GitHubRepositoryData,
    note:       data.note,
    tags:       data.tags ?? [],
    saved_at:   data.saved_at,
  };
}

async function removeCloud(profileId: string, id: string): Promise<boolean> {
  const db = getSupabaseAdmin();
  const { error, count } = await db
    .from('repositories')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', profileId);  // ownership enforced

  if (error) throw new Error(`Failed to remove saved repo: ${error.message}`);
  return (count ?? 0) > 0;
}

// ─── Local-JSON fallback ──────────────────────────────────────────────────────

function getLocalService() {
  // Dynamic require keeps this out of the client bundle
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { SavedRepoService } = require('../../../../dist/services/saved-repo-service');
  return new SavedRepoService() as any;
}

function localToRow(entry: any): SavedRepoRow {
  return {
    id:         entry.id,
    full_name:  entry.repository.full_name,
    repository: entry.repository,
    note:       entry.note,
    tags:       entry.tags ?? [],
    saved_at:   entry.savedAt,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * List saved repositories for a user.
 * @param profileId — Supabase profile UUID (ignored in local mode)
 */
export async function listSavedRepos(profileId: string): Promise<SavedRepoRow[]> {
  if (isSupabaseConfigured()) return listCloud(profileId);
  return getLocalService().list().map(localToRow);
}

/**
 * Save or update a repository.
 */
export async function saveRepo(
  profileId: string,
  repo: GitHubRepositoryData,
  note: string | null = null,
  tags: string[] = [],
): Promise<SavedRepoRow> {
  if (isSupabaseConfigured()) return saveCloud(profileId, repo, note, tags);
  return localToRow(getLocalService().save(repo, note, tags));
}

/**
 * Remove a saved repository by its row ID.
 * Returns true if a row was deleted.
 */
export async function removeSavedRepo(profileId: string, id: string): Promise<boolean> {
  if (isSupabaseConfigured()) return removeCloud(profileId, id);
  return getLocalService().remove(id);
}
