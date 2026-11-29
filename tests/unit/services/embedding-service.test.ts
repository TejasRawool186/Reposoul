/**
 * Tests for EmbeddingService
 *
 * Groq SDK is mocked — no real network calls.
 * The deterministic bag-of-words fallback is fully exercised.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmbeddingService } from '../../../src/services/embedding-service';
import { makeRepository, abandonedRepo } from '../../fixtures/github.fixtures';

// ─── Mock groq-sdk ────────────────────────────────────────────────────────────

const mockCreate = vi.fn();
vi.mock('groq-sdk', () => ({
  Groq: vi.fn().mockImplementation(() => ({
    embeddings: {
      create: mockCreate,
    },
  })),
}));

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('EmbeddingService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ─── isAvailable ───────────────────────────────────────────────────────────

  describe('isAvailable', () => {
    it('returns true even without an API key — deterministic fallback always available', () => {
      const service = new EmbeddingService();
      expect(service.isAvailable).toBe(true);
    });

    it('returns true with an API key (key used by query-understanding, not embeddings)', () => {
      const service = new EmbeddingService({ groqApiKey: 'test-key' });
      expect(service.isAvailable).toBe(true);
    });
  });

  // ─── Deterministic fallback ─────────────────────────────────────────────────

  describe('deterministic fallback embedding', () => {
    let service: EmbeddingService;

    beforeEach(() => {
      service = new EmbeddingService(); // no key → fallback
    });

    it('returns a 256-dimensional vector', async () => {
      const result = await service.embed('machine learning library');
      expect(result.dimensions).toBe(256);
      expect(result.vector.length).toBe(256);
    });

    it('uses the deterministic-bow-256 model name', async () => {
      const result = await service.embed('some text');
      expect(result.model).toBe('deterministic-bow-256');
    });

    it('is deterministic — same input produces the same output', async () => {
      const a = await service.embed('abandoned python machine learning');
      service.clearCache(); // bypass cache to test pure determinism
      const b = await service.embed('abandoned python machine learning');
      expect(a.vector).toEqual(b.vector);
    });

    it('different inputs produce different vectors', async () => {
      const a = await service.embed('python machine learning');
      const b = await service.embed('rust systems programming');
      expect(a.vector).not.toEqual(b.vector);
    });

    it('vector is L2-normalised', async () => {
      const result = await service.embed('some words to embed here');
      const norm = Math.sqrt(result.vector.reduce((s, v) => s + v * v, 0));
      expect(norm).toBeCloseTo(1.0, 5);
    });

    it('empty string produces a zero vector without throwing', async () => {
      const result = await service.embed('');
      expect(result.vector.length).toBe(256);
      // All zeros
      expect(result.vector.every(v => v === 0)).toBe(true);
    });

    it('embedRepository combines repo metadata', async () => {
      const repo = makeRepository({
        description: 'A machine learning toolkit for tabular data',
        topics: ['ml', 'data-science'],
      });
      const result = await service.embedRepository(repo);
      // full_name is normalised — '/' becomes a space
      expect(result.inputText).toContain('owner test-repo');
      expect(result.inputText).toContain('machine learning toolkit');
      expect(result.inputText).toContain('data-science');
    });

    it('caches identical inputs', async () => {
      const first = await service.embed('cached text input');
      const second = await service.embed('cached text input');
      // Same object reference — served from cache
      expect(second).toBe(first);
    });
  });

  // ─── Cosine similarity ─────────────────────────────────────────────────────

  describe('cosineSimilarity', () => {
    let service: EmbeddingService;

    beforeEach(() => {
      service = new EmbeddingService();
    });

    it('identical vectors have similarity 1', () => {
      const v = [0.1, 0.2, 0.3];
      expect(service.cosineSimilarity(v, v)).toBeCloseTo(1.0, 5);
    });

    it('orthogonal vectors have similarity 0', () => {
      const a = [1, 0];
      const b = [0, 1];
      expect(service.cosineSimilarity(a, b)).toBe(0);
    });

    it('zero vector has similarity 0', () => {
      const a = [0, 0, 0];
      const b = [1, 2, 3];
      expect(service.cosineSimilarity(a, b)).toBe(0);
    });

    it('different-length vectors return 0', () => {
      expect(service.cosineSimilarity([1, 2], [1, 2, 3])).toBe(0);
    });

    it('semantically related text scores higher than unrelated text', async () => {
      const query = await service.embed('python machine learning library');
      const related = await service.embed('A Python machine learning library for classification');
      const unrelated = await service.embed('Rust embedded systems driver for SPI peripherals');

      const relSim = service.cosineSimilarity(query.vector, related.vector);
      const unrelSim = service.cosineSimilarity(query.vector, unrelated.vector);
      expect(relSim).toBeGreaterThan(unrelSim);
    });
  });

  // ─── Groq embedding path (removed — Groq dropped embedding support Nov 2026) ─

  describe('Groq embedding path — now deterministic only', () => {
    it('always uses deterministic-bow-256 even when API key is set', async () => {
      // Groq removed nomic-embed-text-v1_5 from their catalog.
      // The service no longer calls Groq for embeddings regardless of key.
      const service = new EmbeddingService({ groqApiKey: 'test-key' });
      const result = await service.embed('some text');
      expect(result.model).toBe('deterministic-bow-256');
      expect(result.dimensions).toBe(256);
      // groq-sdk mockCreate should NOT have been called
      expect(mockCreate).not.toHaveBeenCalled();
    });

    it('returns 256-dim vector regardless of key presence', async () => {
      const withKey    = new EmbeddingService({ groqApiKey: 'key' });
      const withoutKey = new EmbeddingService();
      const r1 = await withKey.embed('test text');
      const r2 = await withoutKey.embed('test text');
      expect(r1.vector).toEqual(r2.vector);
      expect(r1.dimensions).toBe(256);
    });

    it('two different services produce the same vector for the same input (deterministic)', async () => {
      const a = new EmbeddingService({ groqApiKey: 'key-a' });
      const b = new EmbeddingService({ groqApiKey: 'key-b' });
      const ra = await a.embed('abandoned python library');
      const rb = await b.embed('abandoned python library');
      expect(ra.vector).toEqual(rb.vector);
    });

    it('groq SDK is never called for embeddings', async () => {
      const service = new EmbeddingService({ groqApiKey: 'test-key' });
      await service.embed('call me maybe');
      await service.embed('another text');
      expect(mockCreate).not.toHaveBeenCalled();
    });
  });

  // ─── repositoryToText ───────────────────────────────────────────────────────

  describe('repositoryToText', () => {
    it('uses a public method for repo text — accessible via embedRepository', async () => {
      const service = new EmbeddingService();
      const repo = abandonedRepo;
      const result = await service.embedRepository(repo);
      expect(result.inputText).toContain('old-owner/abandoned-repo'.replace('/', ' '));
    });

    it('handles repo with null description and no topics', async () => {
      const service = new EmbeddingService();
      const repo = makeRepository({ description: null, topics: [], language: null });
      const result = await service.embedRepository(repo);
      expect(result.inputText.length).toBeGreaterThan(0); // at least the full_name
    });
  });
});
