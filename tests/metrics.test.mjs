import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decodeMessage, decodeStepMetadata } from '../sidecars/agy_meter/proto.mjs';
import {
  STEP_STATUS_DONE,
  STEP_STATUS_RUNNING,
  STEP_TYPE_LLM,
  STEP_TYPE_USER,
  computeMetrics,
  formatElapsed,
  formatLimit,
  formatSeconds,
  formatTokens,
  getAgeTone,
  getCacheTone,
  getCtxTone,
  getTpsTone,
  getTtftTone,
} from '../sidecars/agy_meter/metrics.mjs';

function encodeVarint(value) {
  const out = [];
  let v = BigInt(value);
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  out.push(Number(v));
  return out;
}

function encodeFieldVarint(fieldNo, value) {
  return [...encodeVarint((fieldNo << 3) | 0), ...encodeVarint(value)];
}

function encodeFieldBytes(fieldNo, bytes) {
  return [...encodeVarint((fieldNo << 3) | 2), ...encodeVarint(bytes.length), ...bytes];
}

function encodeTimestamp(sec, nanos = 0) {
  return [...encodeFieldVarint(1, sec), ...(nanos ? encodeFieldVarint(2, nanos) : [])];
}

describe('proto decoder', () => {
  it('decodes step metadata timestamps and token usage accurately', () => {
    const usage = [
      ...encodeFieldVarint(1, 1532),
      ...encodeFieldVarint(2, 11962),
      ...encodeFieldVarint(3, 886),
      ...encodeFieldVarint(5, 181912),
      ...encodeFieldVarint(9, 145),
      ...encodeFieldVarint(10, 741),
    ];
    const msg = new Uint8Array([
      ...encodeFieldBytes(1, encodeTimestamp(1796272029, 346583000)),
      ...encodeFieldBytes(6, encodeTimestamp(1796272036, 521383000)),
      ...encodeFieldBytes(7, encodeTimestamp(1796272042, 145502000)),
      ...encodeFieldBytes(9, usage),
    ]);

    const parsed = decodeStepMetadata(msg);
    assert.ok(Math.abs(parsed.createdAt - 1796272029.346583) < 1e-6);
    assert.ok(Math.abs(parsed.firstTokenAt - 1796272036.521383) < 1e-6);
    assert.ok(Math.abs(parsed.completedAt - 1796272042.145502) < 1e-6);
    assert.deepEqual(parsed.usage, {
      modelId: 1532,
      uncachedInput: 11962,
      cacheRead: 181912,
      outputTotal: 886,
      bodyOutput: 145,
      thinkingOutput: 741,
    });
  });

  it('derives bodyOutput when model omits field 9.9', () => {
    const usage = [
      ...encodeFieldVarint(2, 5000),
      ...encodeFieldVarint(3, 600),
      ...encodeFieldVarint(5, 20000),
      ...encodeFieldVarint(10, 200),
    ];
    const msg = new Uint8Array(encodeFieldBytes(9, usage));
    const parsed = decodeStepMetadata(msg);
    assert.equal(parsed.usage.thinkingOutput, 200);
    assert.equal(parsed.usage.bodyOutput, 400);
    assert.equal(parsed.usage.outputTotal, 600);
  });

  it('handles empty or truncated payloads safely without throwing', () => {
    assert.equal(decodeStepMetadata(null).usage, null);
    assert.equal(decodeMessage(new Uint8Array([0x08, 0x80])).size, 0);
  });
});

describe('color thresholds (calibrated + user 75%/90% ctx)', () => {
  it('applies exact 75% amber and 90% red context boundaries', () => {
    assert.equal(getCtxTone(0), 'blue');
    assert.equal(getCtxTone(74), 'blue');
    assert.equal(getCtxTone(75), 'amber');
    assert.equal(getCtxTone(89), 'amber');
    assert.equal(getCtxTone(90), 'red');
    assert.equal(getCtxTone(100), 'red');
  });

  it('applies TPS 80/40, TTFT 15/30, Age 300s, and Cache 90/70 boundaries', () => {
    assert.equal(getTpsTone(80), 'green');
    assert.equal(getTpsTone(79.9), 'amber');
    assert.equal(getTpsTone(40), 'amber');
    assert.equal(getTpsTone(39.9), 'red');

    assert.equal(getTtftTone(14.9), 'blue');
    assert.equal(getTtftTone(15), 'amber');
    assert.equal(getTtftTone(29.9), 'amber');
    assert.equal(getTtftTone(30), 'red');

    assert.equal(getAgeTone(299), 'neutral');
    assert.equal(getAgeTone(300), 'amber');
    assert.equal(getAgeTone(7200), 'amber');

    assert.equal(getCacheTone(null), 'neutral');
    assert.equal(getCacheTone(90), 'green');
    assert.equal(getCacheTone(89.9), 'amber');
    assert.equal(getCacheTone(70), 'amber');
    assert.equal(getCacheTone(69.9), 'red');
  });
});

describe('computeMetrics', () => {
  it('excludes first cold-start LLM step from session cache rate', () => {
    const steps = [
      { idx: 0, stepType: STEP_TYPE_USER, status: STEP_STATUS_DONE, createdAt: 1000, firstTokenAt: null, completedAt: null, usage: null },
      {
        idx: 1, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 1000, firstTokenAt: 1005, completedAt: 1010,
        usage: { uncachedInput: 30000, cacheRead: 0, outputTotal: 1000, bodyOutput: 600, thinkingOutput: 400 },
      },
    ];
    const m1 = computeMetrics(steps, { nowMs: 1020_000 });
    assert.equal(m1.session.cachePct, null);
    assert.equal(m1.tones.cache, 'neutral');
    assert.equal(m1.latest.tps, 200);
    assert.equal(m1.latest.ttftSec, 5);
    assert.equal(m1.idleSec, 10);

    // Add second step with 95% cache hit
    steps.push({
      idx: 2, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
      createdAt: 1020, firstTokenAt: 1026, completedAt: 1031,
      usage: { uncachedInput: 2000, cacheRead: 38000, outputTotal: 500, bodyOutput: 300, thinkingOutput: 200 },
    });
    const m2 = computeMetrics(steps, { nowMs: 1041_000 });
    assert.equal(m2.session.cachePct, 95);
    assert.equal(m2.tones.cache, 'green');
  });

  it('splits turn model time vs tool time accurately without counting user idle gaps', () => {
    const steps = [
      // Turn 1
      { idx: 0, stepType: STEP_TYPE_USER, status: STEP_STATUS_DONE, createdAt: 100, firstTokenAt: null, completedAt: null, usage: null },
      {
        idx: 1, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 100, firstTokenAt: 105, completedAt: 110,
        usage: { uncachedInput: 20000, cacheRead: 0, outputTotal: 500, bodyOutput: 500, thinkingOutput: 0 },
      },
      // User waits 600s before Turn 2
      { idx: 2, stepType: STEP_TYPE_USER, status: STEP_STATUS_DONE, createdAt: 710, firstTokenAt: null, completedAt: null, usage: null },
      {
        idx: 3, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 710, firstTokenAt: 718, completedAt: 722, // model: 12s
        usage: { uncachedInput: 5000, cacheRead: 95000, outputTotal: 1000, bodyOutput: 400, thinkingOutput: 600 },
      },
      // Two parallel tools running between 722 and 740 (wall gap = 18s, must NOT double-count)
      { idx: 4, stepType: 132, status: STEP_STATUS_DONE, createdAt: 721, firstTokenAt: null, completedAt: 735, usage: null },
      { idx: 5, stepType: 132, status: STEP_STATUS_DONE, createdAt: 721, firstTokenAt: null, completedAt: 740, usage: null },
      {
        idx: 6, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 740, firstTokenAt: 750.4, completedAt: 756, // model: 16s, stream: 5.6s
        usage: { uncachedInput: 2000, cacheRead: 100000, outputTotal: 1000, bodyOutput: 700, thinkingOutput: 300 },
      },
    ];

    const m = computeMetrics(steps, { nowMs: 892_000 });
    assert.equal(m.turn.index, 2);
    assert.equal(m.turn.steps, 2);
    assert.equal(m.turn.modelSec, 28); // 12 + 16
    assert.equal(m.turn.toolSec, 18);  // 740 - 722
    assert.equal(m.turn.outputTotal, 2000);
    assert.equal(m.turn.thinkingTokens, 900);
    assert.equal(m.turn.bodyTokens, 1100);
    assert.equal(m.turn.thinkPct, 45);
    assert.equal(m.turn.bodyPct, 55);
    assert.equal(m.turn.thinkPct + m.turn.bodyPct, 100);
    assert.equal(m.session.turns, 2);
    assert.equal(m.session.steps, 3);
    assert.equal(m.session.contextUsed, 103000);
    assert.equal(m.session.contextLimit, 512000);
    assert.equal(m.session.contextPct, 20);
    assert.equal(m.idleSec, 136);
    assert.equal(m.latest.ttftSec, 10.4);
    assert.ok(Math.abs(m.latest.tps - 178.6) < 0.1);
  });

  it('tracks live waiting-for-first-token state cleanly', () => {
    const steps = [
      { idx: 0, stepType: STEP_TYPE_USER, status: STEP_STATUS_DONE, createdAt: 1000, firstTokenAt: null, completedAt: null, usage: null },
      {
        idx: 1, stepType: STEP_TYPE_LLM, status: STEP_STATUS_RUNNING,
        createdAt: 1000, firstTokenAt: null, completedAt: null, usage: null,
      },
    ];
    const m = computeMetrics(steps, { nowMs: 1018_500 });
    assert.equal(m.liveWaiting, true);
    assert.equal(m.waitingStartMs, 1000_000);
    assert.equal(m.waitSec, 18.5);
    assert.equal(m.tones.ttft, 'amber');
    assert.equal(m.idleSec, null);
  });

  it('ignores sub-second server-buffered thinking flush spikes when computing TPS', () => {
    const steps = [
      { idx: 0, stepType: STEP_TYPE_USER, status: STEP_STATUS_DONE, createdAt: 100, firstTokenAt: null, completedAt: null, usage: null },
      {
        idx: 1, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 100, firstTokenAt: 109, completedAt: 129, // 20s stream, 3000 tok => 150.0 tok/s
        usage: { uncachedInput: 10000, cacheRead: 90000, outputTotal: 3000, bodyOutput: 1200, thinkingOutput: 1800 },
      },
      {
        idx: 2, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 135, firstTokenAt: 143.6, completedAt: 143.85, // 0.25s flush of 417 tok would falsely read 1668 tok/s
        usage: { uncachedInput: 2000, cacheRead: 100000, outputTotal: 417, bodyOutput: 23, thinkingOutput: 394 },
      },
    ];
    const m = computeMetrics(steps, { nowMs: 160_000 });
    assert.equal(m.latest.tps, 150);
    assert.equal(m.latest.ttftSec, 8.6);
  });

  it('auto-scales context ceiling to 1M if usage exceeds 512k', () => {
    const steps = [
      { idx: 0, stepType: STEP_TYPE_USER, status: STEP_STATUS_DONE, createdAt: 100, firstTokenAt: null, completedAt: null, usage: null },
      {
        idx: 1, stepType: STEP_TYPE_LLM, status: STEP_STATUS_DONE,
        createdAt: 100, firstTokenAt: 105, completedAt: 110,
        usage: { uncachedInput: 600000, cacheRead: 0, outputTotal: 1000, bodyOutput: 1000, thinkingOutput: 0 },
      },
    ];
    const m = computeMetrics(steps, { nowMs: 120_000 });
    assert.equal(m.session.contextLimit, 1_000_000);
    assert.equal(m.session.contextPct, 60);
  });
});

describe('formatters', () => {
  it('formats tokens, limits, seconds and elapsed durations cleanly', () => {
    assert.equal(formatTokens(421000), '421k');
    assert.equal(formatTokens(4200), '4.2k');
    assert.equal(formatTokens(720), '720');
    assert.equal(formatTokens(1_250_000), '1.25M');
    assert.equal(formatLimit(512_000), '512k');
    assert.equal(formatLimit(1_000_000), '1M');
    assert.equal(formatSeconds(17.64), '17.6s');
    assert.equal(formatSeconds(110.4), '110s');
    assert.equal(formatElapsed(45), '45s');
    assert.equal(formatElapsed(136), '2m 16s');
    assert.equal(formatElapsed(3660), '1h 1m');
  });
});
