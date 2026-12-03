/**
 * Performance & memory benchmark against real local Antigravity SQLite DBs.
 */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ConversationMetricsStore, readStepsFromDb } from '../sidecars/agy_meter/db.mjs';
import { computeMetrics } from '../sidecars/agy_meter/metrics.mjs';

const convDir = join(homedir(), '.gemini', 'antigravity', 'conversations');
if (!existsSync(convDir)) {
  console.log('No local Antigravity conversations directory found.');
  process.exit(0);
}

const store = new ConversationMetricsStore([convDir]);
const latestId = store.findLatestConversationId();
const dbPath = store.findDbPath(latestId);

// Cold parse (read SQLite + decode protobuf + compute metrics)
const coldStart = performance.now();
const steps = readStepsFromDb(dbPath);
const coldMetrics = computeMetrics(steps);
const coldMs = performance.now() - coldStart;

// Warm cached read (signature check + computeMetrics)
store.readMetrics(latestId);
const warmIters = 200;
const warmStart = performance.now();
for (let i = 0; i < warmIters; i++) store.readMetrics(latestId);
const warmAvgMs = (performance.now() - warmStart) / warmIters;

const mem = process.memoryUsage();
console.log(JSON.stringify({
  conversationId: latestId,
  stepCount: steps.length,
  coldReadAndComputeMs: Number(coldMs.toFixed(3)),
  warmCachedReadAvgMs: Number(warmAvgMs.toFixed(4)),
  rssMB: Number((mem.rss / 1024 / 1024).toFixed(1)),
  heapUsedMB: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
  sample: {
    tps: coldMetrics.latest.tps,
    ttftSec: coldMetrics.latest.ttftSec,
    turn: coldMetrics.turn,
    session: coldMetrics.session,
    tones: coldMetrics.tones,
  },
}, null, 2));
