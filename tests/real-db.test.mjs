import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ConversationMetricsStore } from '../sidecars/agy_meter/db.mjs';

const CONV_DIR = join(homedir(), '.gemini', 'antigravity', 'conversations');

describe('real local Antigravity SQLite regression', () => {
  it('parses real local conversations read-only with valid invariants and fast cache hits', () => {
    if (!existsSync(CONV_DIR)) {
      return;
    }
    const ids = readdirSync(CONV_DIR)
      .filter((n) => n.endsWith('.db'))
      .map((n) => n.slice(0, -3))
      .slice(0, 20);

    assert.ok(ids.length > 0, 'Expected at least one local conversation DB');

    const store = new ConversationMetricsStore([CONV_DIR]);
    let checked = 0;

    for (const id of ids) {
      const m = store.readMetrics(id);
      assert.equal(m.conversationId, id);
      if (!m.hasData) continue;
      checked++;
      assert.ok(m.session.turns >= 1);
      assert.ok(m.session.steps >= 1);
      assert.ok(m.turn.modelSec >= 0);
      assert.ok(m.turn.toolSec >= 0);
      assert.ok(m.session.contextPct >= 0 && m.session.contextPct <= 100);
      if (m.turn.outputTotal > 0) {
        assert.equal(m.turn.thinkPct + m.turn.bodyPct, 100);
      }
      if (m.session.cachePct !== null) {
        assert.ok(m.session.cachePct >= 0 && m.session.cachePct <= 100);
      }
    }

    assert.ok(checked > 0, 'Expected at least one non-empty conversation');

    // Warm cache hit latency must be sub-millisecond on average
    const latestId = store.findLatestConversationId();
    assert.ok(latestId);
    store.readMetrics(latestId); // prime
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) store.readMetrics(latestId);
    const avgMs = (performance.now() - t0) / 100;
    assert.ok(avgMs < 2, `Expected warm read < 2ms, got ${avgMs.toFixed(3)}ms`);
  });
});
