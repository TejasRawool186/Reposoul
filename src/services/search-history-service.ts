import fs from 'fs';
import path from 'path';
import os from 'os';

/** A search history entry */
export interface SearchHistoryEntry {
  id: string;
  query: string;
  type: 'structured' | 'ai' | 'url';
  resultsCount: number;
  searchedAt: string;
}

/**
 * SearchHistoryService
 *
 * Persists the last N searches to ~/.reposoul/search-history.json.
 * Default max: 50 entries.
 */
export class SearchHistoryService {
  private readonly filePath: string;
  private readonly maxEntries: number;

  constructor(filePath?: string, maxEntries = 50) {
    this.filePath =
      filePath ?? path.join(os.homedir(), '.reposoul', 'search-history.json');
    this.maxEntries = maxEntries;
  }

  list(): SearchHistoryEntry[] {
    return this.read();
  }

  /**
   * Record a search. Deduplicates by query string (most recent wins).
   */
  record(
    query: string,
    type: SearchHistoryEntry['type'] = 'structured',
    resultsCount = 0,
  ): SearchHistoryEntry {
    const all = this.read();

    const entry: SearchHistoryEntry = {
      id:           require('crypto').randomUUID(),
      query:        query.trim(),
      type,
      resultsCount,
      searchedAt:   new Date().toISOString(),
    };

    // Remove duplicate query (same query string regardless of type)
    const deduped = all.filter(e => e.query.toLowerCase() !== entry.query.toLowerCase());

    // Prepend and trim to max
    const trimmed = [entry, ...deduped].slice(0, this.maxEntries);
    this.write(trimmed);
    return entry;
  }

  clear(): void {
    this.write([]);
  }

  remove(id: string): boolean {
    const all = this.read();
    const filtered = all.filter(e => e.id !== id);
    if (filtered.length === all.length) return false;
    this.write(filtered);
    return true;
  }

  // ─── Persistence ───────────────────────────────────────────────────────────

  private read(): SearchHistoryEntry[] {
    if (!fs.existsSync(this.filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }

  private write(entries: SearchHistoryEntry[]): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(entries, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }
}
