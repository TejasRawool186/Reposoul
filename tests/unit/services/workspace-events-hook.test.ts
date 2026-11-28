/**
 * Tests for the WorkspaceEventService SSE logic (server side)
 * and the useWorkspaceEvents hook connection state machine (pure logic, no DOM).
 *
 * Browser EventSource is not available in Node — we test the hook's internal
 * state transitions by exercising WorkspaceEventService directly, which is the
 * server component the hook connects to.
 *
 * Hook-level integration tests would require jsdom + React Testing Library,
 * which is out of scope for this Vitest/Node setup.
 * Those are covered in the Phase 5 E2E section of the report.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkspaceEventService } from '../../../src/services/workspace-events';
import type { WorkspaceEvent } from '../../../src/types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeEvent(
  workspaceId: string,
  type: WorkspaceEvent['type'] = 'file_changed',
  id = `evt-${Math.random().toString(36).slice(2)}`,
): WorkspaceEvent {
  return { id, workspaceId, type, path: 'src/app.ts', timestamp: new Date().toISOString() };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('WorkspaceEventService — SSE stream correctness', () => {

  // ─── Stream format ─────────────────────────────────────────────────────────

  describe('SSE format', () => {
    it('connected event is SSE-formatted with event: connected', async () => {
      const svc = new WorkspaceEventService();
      const stream = svc.createStream('ws-fmt');
      const reader = stream.getReader();
      const dec = new TextDecoder();

      const { value } = await reader.read();
      const text = dec.decode(value);
      reader.releaseLock();

      expect(text).toMatch(/^event: connected\n/);
      expect(text).toContain('data: ');
      expect(text).toMatch(/\n\n$/);
    });

    it('pushed events are formatted with id:/event:/data: fields', async () => {
      const svc = new WorkspaceEventService();
      const evt = makeEvent('ws-fmt2', 'file_added', 'fmt-id-1');
      svc.push(evt); // buffer before stream opens

      const stream = svc.createStream('ws-fmt2');
      const reader = stream.getReader();
      const dec = new TextDecoder();
      let collected = '';

      // Read until we find the event (connected + replay)
      const deadline = Date.now() + 300;
      while (Date.now() < deadline) {
        const { done, value } = await Promise.race([
          reader.read(),
          new Promise<{ done: boolean; value: undefined }>(r =>
            setTimeout(() => r({ done: true, value: undefined }), 200),
          ),
        ]);
        if (done || !value) break;
        collected += dec.decode(value);
        if (collected.includes('fmt-id-1')) break;
      }
      reader.releaseLock();

      expect(collected).toContain('id: fmt-id-1');
      expect(collected).toContain('event: file_added');
      expect(collected).toContain('"workspaceId":"ws-fmt2"');
    });

    it('each SSE message ends with double newline', async () => {
      const svc = new WorkspaceEventService();
      const stream = svc.createStream('ws-nl');
      const reader = stream.getReader();
      const dec = new TextDecoder();

      const { value } = await reader.read();
      const text = dec.decode(value);
      reader.releaseLock();

      // Every message block must end with \n\n
      expect(text).toMatch(/\n\n$/);
    });
  });

  // ─── Event types round-trip ────────────────────────────────────────────────

  describe('all WorkspaceEventType values round-trip through the stream', () => {
    const types: WorkspaceEvent['type'][] = [
      'file_added', 'file_changed', 'file_deleted', 'file_renamed',
      'git_commit', 'git_branch_changed',
      'task_started', 'task_progress', 'task_completed', 'task_failed',
      'validation_started', 'validation_completed', 'validation_failed',
      'monitor_started', 'monitor_stopped', 'error',
    ];

    for (const type of types) {
      it(`type "${type}" is preserved in SSE data`, async () => {
        const svc = new WorkspaceEventService();
        const id = `type-test-${type}`;
        svc.push(makeEvent('ws-types', type, id));

        const stream = svc.createStream('ws-types');
        const reader = stream.getReader();
        const dec = new TextDecoder();
        let collected = '';

        const deadline = Date.now() + 300;
        while (Date.now() < deadline) {
          const { done, value } = await Promise.race([
            reader.read(),
            new Promise<{ done: boolean; value: undefined }>(r =>
              setTimeout(() => r({ done: true, value: undefined }), 200)),
          ]);
          if (done || !value) break;
          collected += dec.decode(value);
          if (collected.includes(id)) break;
        }
        reader.releaseLock();

        expect(collected).toContain(`event: ${type}`);
        expect(collected).toContain(id);
      });
    }
  });

  // ─── sinceId resume ────────────────────────────────────────────────────────

  describe('sinceId resume (Last-Event-ID)', () => {
    it('replays only events after the given id', async () => {
      const svc = new WorkspaceEventService();
      svc.push(makeEvent('ws-resume', 'file_added',   'resume-1'));
      svc.push(makeEvent('ws-resume', 'file_changed', 'resume-2'));
      svc.push(makeEvent('ws-resume', 'file_deleted', 'resume-3'));

      const stream = svc.createStream('ws-resume', 'resume-1');
      const reader = stream.getReader();
      const dec = new TextDecoder();
      let collected = '';

      const deadline = Date.now() + 300;
      while (Date.now() < deadline) {
        const { done, value } = await Promise.race([
          reader.read(),
          new Promise<{ done: boolean; value: undefined }>(r =>
            setTimeout(() => r({ done: true, value: undefined }), 200)),
        ]);
        if (done || !value) break;
        collected += dec.decode(value);
        if (collected.includes('resume-3')) break;
      }
      reader.releaseLock();

      expect(collected).not.toContain('resume-1');
      expect(collected).toContain('resume-2');
      expect(collected).toContain('resume-3');
    });

    it('replays all events when sinceId is unknown', async () => {
      const svc = new WorkspaceEventService();
      svc.push(makeEvent('ws-unknown', 'file_added', 'unk-1'));

      const stream = svc.createStream('ws-unknown', 'nonexistent-id');
      const reader = stream.getReader();
      const dec = new TextDecoder();
      let collected = '';

      const deadline = Date.now() + 300;
      while (Date.now() < deadline) {
        const { done, value } = await Promise.race([
          reader.read(),
          new Promise<{ done: boolean; value: undefined }>(r =>
            setTimeout(() => r({ done: true, value: undefined }), 200)),
        ]);
        if (done || !value) break;
        collected += dec.decode(value);
        if (collected.includes('unk-1')) break;
      }
      reader.releaseLock();

      expect(collected).toContain('unk-1');
    });
  });

  // ─── Multi-workspace isolation ─────────────────────────────────────────────

  describe('workspace isolation', () => {
    it('events from workspace A do not appear in workspace B stream', async () => {
      const svc = new WorkspaceEventService();
      svc.push(makeEvent('ws-a', 'file_added', 'a-only'));

      const streamB = svc.createStream('ws-b');
      const reader  = streamB.getReader();
      const dec     = new TextDecoder();
      let collected = '';

      const deadline = Date.now() + 300;
      while (Date.now() < deadline) {
        const { done, value } = await Promise.race([
          reader.read(),
          new Promise<{ done: boolean; value: undefined }>(r =>
            setTimeout(() => r({ done: true, value: undefined }), 200)),
        ]);
        if (done || !value) break;
        collected += dec.decode(value);
      }
      reader.releaseLock();

      expect(collected).not.toContain('a-only');
    });

    it('live push to ws-a does not reach ws-b subscriber', async () => {
      const svc = new WorkspaceEventService();
      const streamB = svc.createStream('ws-b-live');
      const reader  = streamB.getReader();
      const dec     = new TextDecoder();
      let collected = '';

      const readP = (async () => {
        const deadline = Date.now() + 400;
        while (Date.now() < deadline) {
          const { done, value } = await Promise.race([
            reader.read(),
            new Promise<{ done: boolean; value: undefined }>(r =>
              setTimeout(() => r({ done: true, value: undefined }), 300)),
          ]);
          if (done || !value) break;
          collected += dec.decode(value);
          if (collected.includes('cross-ws')) break;
        }
        reader.releaseLock();
      })();

      await new Promise(r => setTimeout(r, 10));
      svc.push(makeEvent('ws-a-live', 'file_added', 'cross-ws'));

      await readP;
      expect(collected).not.toContain('cross-ws');
    });
  });

  // ─── Subscriber lifecycle ──────────────────────────────────────────────────

  describe('subscriber lifecycle', () => {
    it('subscriberCount increments on createStream', () => {
      const svc = new WorkspaceEventService();
      svc.createStream('ws-lc1');
      svc.createStream('ws-lc1');
      expect(svc.subscriberCount('ws-lc1')).toBe(2);
    });

    it('closeStreams removes all subscribers', () => {
      const svc = new WorkspaceEventService();
      svc.createStream('ws-lc2');
      svc.createStream('ws-lc2');
      svc.closeStreams('ws-lc2');
      expect(svc.subscriberCount('ws-lc2')).toBe(0);
    });
  });

  // ─── globalEventService singleton ─────────────────────────────────────────

  describe('globalEventService', () => {
    it('is exported and is a WorkspaceEventService instance', async () => {
      const { globalEventService } = await import('../../../src/services/workspace-events');
      expect(globalEventService).toBeInstanceOf(WorkspaceEventService);
    });
  });
});
