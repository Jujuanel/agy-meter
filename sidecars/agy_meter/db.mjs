/**
 * 100% read-only SQLite conversation reader with mtime/size (+WAL) caching.
 * Zero writes, zero external npm dependencies (uses Node built-in `node:sqlite`).
 */

import { readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { decodeStepMetadata } from './proto.mjs';
import { computeMetrics } from './metrics.mjs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CACHE_ENTRIES = 24;

export function isValidConversationId(id) {
  return typeof id === 'string' && UUID_RE.test(id);
}

/**
 * Resolve Antigravity conversation directories from host env or standard paths.
 */
export function resolveConversationDirs(executableDataDir = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR) {
  if (executableDataDir) {
    const root = resolve(executableDataDir);
    for (let cur = root; cur !== dirname(cur); cur = dirname(cur)) {
      if (basename(cur) === 'sidecar_data') {
        return [join(dirname(cur), 'conversations')];
      }
    }
    return [join(root, 'conversations')];
  }
  return ['antigravity', 'antigravity-ide', 'antigravity-cli'].map((p) =>
    join(homedir(), '.gemini', p, 'conversations')
  );
}

function statSafe(filePath) {
  try {
    return statSync(filePath);
  } catch {
    return null;
  }
}

function fileSignature(dbPath) {
  const mainSt = statSafe(dbPath);
  if (!mainSt || !mainSt.isFile()) return null;
  const walSt = statSafe(`${dbPath}-wal`);
  const walPart = walSt ? `${walSt.size}:${Math.floor(walSt.mtimeMs)}` : '0:0';
  return {
    mtimeMs: Math.max(mainSt.mtimeMs, walSt ? walSt.mtimeMs : 0),
    sig: `${mainSt.size}:${Math.floor(mainSt.mtimeMs)}|${walPart}`,
  };
}

/**
 * Read decoded steps from a single conversation `.db` in strict read-only mode.
 */
export function readStepsFromDb(dbPath) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const rows = db
      .prepare('SELECT idx, step_type, status, metadata FROM steps ORDER BY idx ASC')
      .all();
    const steps = new Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const meta = decodeStepMetadata(r.metadata);
      steps[i] = {
        idx: r.idx,
        stepType: r.step_type,
        status: r.status,
        createdAt: meta.createdAt,
        firstTokenAt: meta.firstTokenAt,
        completedAt: meta.completedAt,
        usage: meta.usage,
      };
    }
    return steps;
  } finally {
    db.close();
  }
}

export class ConversationMetricsStore {
  #dirs;
  #cache = new Map(); // dbPath -> { sig, steps }

  constructor(dirs = resolveConversationDirs()) {
    this.#dirs = dirs;
  }

  findDbPath(conversationId) {
    if (!isValidConversationId(conversationId)) return null;
    for (const dir of this.#dirs) {
      const candidate = join(dir, `${conversationId}.db`);
      if (statSafe(candidate)?.isFile()) return candidate;
    }
    return null;
  }

  findLatestConversationId() {
    let bestId = '';
    let bestMtime = 0;
    for (const dir of this.#dirs) {
      let names;
      try {
        names = readdirSync(dir);
      } catch {
        continue;
      }
      for (const name of names) {
        if (!name.endsWith('.db')) continue;
        const id = name.slice(0, -3);
        if (!UUID_RE.test(id)) continue;
        const sig = fileSignature(join(dir, name));
        if (sig && sig.mtimeMs > bestMtime) {
          bestMtime = sig.mtimeMs;
          bestId = id;
        }
      }
    }
    return bestId || null;
  }

  readMetrics(conversationId, options = {}) {
    const resolvedId = isValidConversationId(conversationId)
      ? conversationId
      : this.findLatestConversationId();

    if (!resolvedId) {
      return { conversationId: null, ...computeMetrics([], options) };
    }

    const dbPath = this.findDbPath(resolvedId);
    if (!dbPath) {
      return { conversationId: resolvedId, ...computeMetrics([], options) };
    }

    const sigInfo = fileSignature(dbPath);
    if (!sigInfo) {
      this.#cache.delete(dbPath);
      return { conversationId: resolvedId, ...computeMetrics([], options) };
    }

    let cached = this.#cache.get(dbPath);
    if (!cached || cached.sig !== sigInfo.sig) {
      try {
        const steps = readStepsFromDb(dbPath);
        cached = { sig: sigInfo.sig, steps };
        this.#cache.delete(dbPath);
        this.#cache.set(dbPath, cached);
        if (this.#cache.size > MAX_CACHE_ENTRIES) {
          this.#cache.delete(this.#cache.keys().next().value);
        }
      } catch {
        if (!cached) {
          return { conversationId: resolvedId, ...computeMetrics([], options) };
        }
      }
    }

    return {
      conversationId: resolvedId,
      ...computeMetrics(cached.steps, options),
    };
  }
}
