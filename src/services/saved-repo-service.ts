import fs from 'fs';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';
import { GitHubRepository } from '../types';

/** A saved repository entry */
export interface SavedRepo {
  id: string;
  repository: GitHubRepository;
  savedAt: string;
  note: string | null;
  tags: string[];
}

/**
 * SavedRepoService
 *
 * Persists a user's saved/shortlisted repositories to
 * ~/.reposoul/saved-repos.json (atomic writes).
 */
export class SavedRepoService {
  private readonly filePath: string;

  constructor(filePath?: string) {
    this.filePath =
      filePath ?? path.join(os.homedir(), '.reposoul', 'saved-repos.json');
  }

  list(): SavedRepo[] {
    return this.read().sort(
      (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime(),
    );
  }

  get(id: string): SavedRepo | null {
    return this.read().find(r => r.id === id) ?? null;
  }

  findByFullName(fullName: string): SavedRepo | null {
    const norm = fullName.toLowerCase();
    return this.read().find(r => r.repository.full_name.toLowerCase() === norm) ?? null;
  }

  /**
   * Save a repository. Idempotent — if already saved, updates note and tags.
   * Validates that full_name is owner/repo format before persisting.
   */
  save(repo: GitHubRepository, note: string | null = null, tags: string[] = []): SavedRepo {
    // Validate full_name before storing — prevents path traversal via crafted JSON
    if (!repo?.full_name || !/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(repo.full_name)) {
      throw new Error(`Invalid repository full_name: "${repo?.full_name}"`);
    }
    const all = this.read();
    const existing = all.find(
      r => r.repository.full_name.toLowerCase() === repo.full_name.toLowerCase(),
    );

    if (existing) {
      const updated: SavedRepo = { ...existing, note, tags, savedAt: new Date().toISOString() };
      const idx = all.findIndex(r => r.id === existing.id);
      all[idx] = updated;
      this.write(all);
      return updated;
    }

    const entry: SavedRepo = {
      id:         uuidv4(),
      repository: repo,
      savedAt:    new Date().toISOString(),
      note,
      tags,
    };
    this.write([...all, entry]);
    return entry;
  }

  remove(id: string): boolean {
    const all = this.read();
    const filtered = all.filter(r => r.id !== id);
    if (filtered.length === all.length) return false;
    this.write(filtered);
    return true;
  }

  // ─── Persistence ───────────────────────────────────────────────────────────

  private read(): SavedRepo[] {
    if (!fs.existsSync(this.filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }

  private write(entries: SavedRepo[]): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(entries, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }
}
