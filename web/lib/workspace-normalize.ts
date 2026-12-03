export interface NormalizedWorkspace {
  id: string;
  repository: string;
  workspacePath: string;
  createdAt: string;
  lastAccessedAt: string;
  status: 'ready' | 'cloning' | 'error' | 'missing';
  statusNote: string | null;
  hasClone: boolean;
  hasBlueprint: boolean;
  defaultBranch: string | null;
  headCommit: string | null;
  tags: string[];
}

export function normalizeWorkspace(raw: any): NormalizedWorkspace {
  return {
    id: String(raw?.id ?? ''),
    repository: String(raw?.repository ?? ''),
    workspacePath: String(raw?.workspacePath ?? raw?.workspace_path ?? ''),
    createdAt: String(raw?.createdAt ?? raw?.created_at ?? ''),
    lastAccessedAt: String(raw?.lastAccessedAt ?? raw?.last_accessed_at ?? ''),
    status: (raw?.status as NormalizedWorkspace['status']) ?? 'ready',
    statusNote: raw?.statusNote ?? raw?.status_note ?? null,
    hasClone: Boolean(raw?.hasClone ?? raw?.has_clone),
    hasBlueprint: Boolean(raw?.hasBlueprint ?? raw?.has_blueprint),
    defaultBranch: raw?.defaultBranch ?? raw?.default_branch ?? null,
    headCommit: raw?.headCommit ?? raw?.head_commit ?? null,
    tags: Array.isArray(raw?.tags) ? raw.tags : [],
  };
}

