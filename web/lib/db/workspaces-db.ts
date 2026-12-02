/**
 * REPOSOUL — Workspaces — Database Adapter
 *
 * Cloud path: Supabase `workspaces` table, scoped by profileId.
 * Local fallback: WorkspaceRegistry JSON file.
 *
 * Note: path-existence reconciliation (checking if the local path still exists)
 * is LOCAL_ONLY and is only performed when the local JSON fallback is active.
 * In cloud mode the status field is managed by the Local Agent.
 */

import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

export interface WorkspaceRow {
  id:               string;
  user_id:          string;
  repository:       string;
  workspace_path:   string;
  status:           'ready' | 'cloning' | 'error' | 'missing';
  status_note:      string | null;
  has_clone:        boolean;
  has_blueprint:    boolean;
  default_branch:   string | null;
  head_commit:      string | null;
  tags:             string[];
  created_at:       string;
  last_accessed_at: string;
}

export interface CreateWorkspaceInput {
  repository:    string;
  workspacePath: string;
  hasClone?:     boolean;
  hasBlueprint?: boolean;
  defaultBranch?:string | null;
  headCommit?:   string | null;
  tags?:         string[];
  statusNote?:   string | null;
}

export interface PatchWorkspaceInput {
  status?:         WorkspaceRow['status'];
  statusNote?:     string | null;
  hasClone?:       boolean;
  hasBlueprint?:   boolean;
  defaultBranch?:  string | null;
  headCommit?:     string | null;
  tags?:           string[];
  lastAccessedAt?: string;
}

// ─── Cloud implementation ─────────────────────────────────────────────────────

async function listCloud(profileId: string, repository?: string): Promise<WorkspaceRow[]> {
  const db = getSupabaseAdmin();
  let query = db
    .from('workspaces')
    .select('*')
    .eq('user_id', profileId)
    .order('last_accessed_at', { ascending: false });

  if (repository) {
    query = query.eq('repository', repository.toLowerCase());
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to list workspaces: ${error.message}`);
  return (data ?? []).map(rowToWorkspaceRow);
}

async function getCloud(profileId: string, id: string): Promise<WorkspaceRow | null> {
  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from('workspaces')
    .select('*')
    .eq('id', id)
    .eq('user_id', profileId)   // ownership enforced
    .single();

  if (error || !data) return null;
  return rowToWorkspaceRow(data);
}

async function createCloud(
  profileId: string,
  input: CreateWorkspaceInput,
): Promise<WorkspaceRow> {
  const db = getSupabaseAdmin();
  const now = new Date().toISOString();

  const { data, error } = await db
    .from('workspaces')
    .insert({
      user_id:          profileId,
      repository:       input.repository,
      workspace_path:   input.workspacePath,
      status:           'ready',
      status_note:      input.statusNote ?? null,
      has_clone:        input.hasClone ?? false,
      has_blueprint:    input.hasBlueprint ?? false,
      default_branch:   input.defaultBranch ?? null,
      head_commit:      input.headCommit ?? null,
      tags:             input.tags ?? [],
      created_at:       now,
      last_accessed_at: now,
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(`Failed to create workspace: ${error?.message}`);
  return rowToWorkspaceRow(data);
}

async function patchCloud(
  profileId: string,
  id: string,
  patch: PatchWorkspaceInput,
): Promise<WorkspaceRow | null> {
  const db = getSupabaseAdmin();

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status          !== undefined) update.status           = patch.status;
  if (patch.statusNote      !== undefined) update.status_note      = patch.statusNote;
  if (patch.hasClone        !== undefined) update.has_clone        = patch.hasClone;
  if (patch.hasBlueprint    !== undefined) update.has_blueprint    = patch.hasBlueprint;
  if (patch.defaultBranch   !== undefined) update.default_branch   = patch.defaultBranch;
  if (patch.headCommit      !== undefined) update.head_commit      = patch.headCommit;
  if (patch.tags            !== undefined) update.tags             = patch.tags;
  if (patch.lastAccessedAt  !== undefined) update.last_accessed_at = patch.lastAccessedAt;

  const { data, error } = await db
    .from('workspaces')
    .update(update)
    .eq('id', id)
    .eq('user_id', profileId)   // ownership enforced
    .select('*')
    .single();

  if (error || !data) return null;
  return rowToWorkspaceRow(data);
}

async function touchCloud(profileId: string, id: string): Promise<void> {
  await patchCloud(profileId, id, { lastAccessedAt: new Date().toISOString() });
}

async function removeCloud(profileId: string, id: string): Promise<boolean> {
  const db = getSupabaseAdmin();
  const { error, count } = await db
    .from('workspaces')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', profileId);  // ownership enforced

  if (error) throw new Error(`Failed to delete workspace: ${error.message}`);
  return (count ?? 0) > 0;
}

function rowToWorkspaceRow(r: any): WorkspaceRow {
  return {
    id:               r.id,
    user_id:          r.user_id,
    repository:       r.repository,
    workspace_path:   r.workspace_path,
    status:           r.status,
    status_note:      r.status_note,
    has_clone:        r.has_clone,
    has_blueprint:    r.has_blueprint,
    default_branch:   r.default_branch,
    head_commit:      r.head_commit,
    tags:             r.tags ?? [],
    created_at:       r.created_at,
    last_accessed_at: r.last_accessed_at,
  };
}

// ─── Local-JSON fallback ──────────────────────────────────────────────────────

function getLocalRegistry() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { WorkspaceRegistry } = require('../../../../dist/services/workspace-registry');
  const reg = new WorkspaceRegistry() as any;
  reg.reconcile();
  return reg;
}

function localToRow(entry: any): WorkspaceRow {
  return {
    id:               entry.id,
    user_id:          'local',
    repository:       entry.repository,
    workspace_path:   entry.workspacePath,
    status:           entry.status,
    status_note:      entry.statusNote,
    has_clone:        entry.hasClone,
    has_blueprint:    entry.hasBlueprint,
    default_branch:   entry.defaultBranch,
    head_commit:      entry.headCommit,
    tags:             entry.tags ?? [],
    created_at:       entry.createdAt,
    last_accessed_at: entry.lastAccessedAt,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function listWorkspaces(
  profileId: string,
  repository?: string,
): Promise<WorkspaceRow[]> {
  if (isSupabaseConfigured()) return listCloud(profileId, repository);
  const reg = getLocalRegistry();
  let list = reg.list();
  if (repository) list = list.filter((w: any) => w.repository.toLowerCase() === repository.toLowerCase());
  return list.map(localToRow);
}

export async function getWorkspace(
  profileId: string,
  id: string,
): Promise<WorkspaceRow | null> {
  if (isSupabaseConfigured()) return getCloud(profileId, id);
  const entry = getLocalRegistry().get(id);
  return entry ? localToRow(entry) : null;
}

export async function createWorkspace(
  profileId: string,
  input: CreateWorkspaceInput,
): Promise<WorkspaceRow> {
  if (isSupabaseConfigured()) return createCloud(profileId, input);
  const reg = getLocalRegistry();
  const entry = reg.register({
    repository:    input.repository,
    workspacePath: input.workspacePath,
    hasClone:      input.hasClone ?? false,
    hasBlueprint:  input.hasBlueprint ?? false,
    defaultBranch: input.defaultBranch ?? null,
    headCommit:    input.headCommit ?? null,
    tags:          input.tags ?? [],
    statusNote:    input.statusNote ?? null,
  });
  return localToRow(entry);
}

export async function patchWorkspace(
  profileId: string,
  id: string,
  patch: PatchWorkspaceInput,
): Promise<WorkspaceRow | null> {
  if (isSupabaseConfigured()) return patchCloud(profileId, id, patch);
  const reg = getLocalRegistry();
  const updated = reg.update(id, {
    status:          patch.status,
    statusNote:      patch.statusNote,
    hasClone:        patch.hasClone,
    hasBlueprint:    patch.hasBlueprint,
    defaultBranch:   patch.defaultBranch,
    headCommit:      patch.headCommit,
    tags:            patch.tags,
    lastAccessedAt:  patch.lastAccessedAt,
  });
  return updated ? localToRow(updated) : null;
}

export async function touchWorkspace(profileId: string, id: string): Promise<void> {
  if (isSupabaseConfigured()) { await touchCloud(profileId, id); return; }
  getLocalRegistry().touch(id);
}

export async function removeWorkspace(profileId: string, id: string): Promise<boolean> {
  if (isSupabaseConfigured()) return removeCloud(profileId, id);
  return getLocalRegistry().remove(id);
}
