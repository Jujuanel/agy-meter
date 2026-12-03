/**
 * Pure telemetry calculation engine and calibrated color thresholds.
 *
 * Step types in Antigravity Desktop SQLite `steps` table:
 *   14: USER_INPUT (starts a new turn)
 *   15: PLANNER_RESPONSE (one LLM invocation)
 *   status 2: running, status 3: completed
 */

export const STEP_TYPE_USER = 14;
export const STEP_TYPE_LLM = 15;
export const STEP_STATUS_RUNNING = 2;
export const STEP_STATUS_DONE = 3;

export const DEFAULT_CONTEXT_LIMIT = 512_000;
export const EXTENDED_CONTEXT_LIMIT = 1_000_000;
const MIN_RELIABLE_STREAM_SEC = 1.0;
const MAX_PLAUSIBLE_TPS = 500;

export const THRESHOLDS = Object.freeze({
  ctxWarnPct: 75,
  ctxDangerPct: 90,
  tpsGood: 80,
  tpsWarn: 40,
  ttftWarnSec: 15,
  ttftDangerSec: 30,
  ageWarnSec: 300,
  cacheGoodPct: 90,
  cacheWarnPct: 70,
});

export function getCtxTone(pct) {
  if (pct == null) return 'neutral';
  if (pct >= THRESHOLDS.ctxDangerPct) return 'red';
  if (pct >= THRESHOLDS.ctxWarnPct) return 'amber';
  return 'blue';
}

export function getTpsTone(tps) {
  if (tps == null) return 'neutral';
  if (tps < THRESHOLDS.tpsWarn) return 'red';
  if (tps < THRESHOLDS.tpsGood) return 'amber';
  return 'green';
}

export function getTtftTone(sec) {
  if (sec == null) return 'neutral';
  if (sec >= THRESHOLDS.ttftDangerSec) return 'red';
  if (sec >= THRESHOLDS.ttftWarnSec) return 'amber';
  return 'blue';
}

export function getAgeTone(sec) {
  if (sec == null) return 'neutral';
  return sec >= THRESHOLDS.ageWarnSec ? 'amber' : 'neutral';
}

export function getCacheTone(pct) {
  if (pct == null) return 'neutral';
  if (pct < THRESHOLDS.cacheWarnPct) return 'red';
  if (pct < THRESHOLDS.cacheGoodPct) return 'amber';
  return 'green';
}

export function formatTokens(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  const v = Math.max(0, n);
  if (v >= 1_000_000) {
    const m = v / 1_000_000;
    return `${m >= 10 ? m.toFixed(1) : m.toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (v >= 100_000) return `${Math.round(v / 1000)}k`;
  if (v >= 1000) {
    const k = v / 1000;
    return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}k`;
  }
  return String(Math.round(v));
}

export function formatLimit(limit) {
  if (!limit) return '512k';
  if (limit >= 1_000_000) return `${Number((limit / 1_000_000).toFixed(1))}M`;
  return `${Math.round(limit / 1000)}k`;
}

export function formatSeconds(sec) {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const v = Math.max(0, sec);
  if (v >= 100) return `${Math.round(v)}s`;
  return `${v.toFixed(1)}s`;
}

export function formatElapsed(sec) {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h}h ${rm}m` : `${h}h`;
}

/**
 * Compute all telemetry metrics from decoded conversation steps.
 *
 * @param {Array<{
 *   idx: number,
 *   stepType: number,
 *   status: number,
 *   createdAt: number|null,
 *   firstTokenAt: number|null,
 *   completedAt: number|null,
 *   usage: {
 *     uncachedInput: number,
 *     cacheRead: number,
 *     outputTotal: number,
 *     bodyOutput: number,
 *     thinkingOutput: number,
 *   }|null
 * }>} steps
 * @param {{ nowMs?: number, contextLimitOverride?: number|null }} [options]
 */
export function computeMetrics(steps, options = {}) {
  const nowMs = options.nowMs ?? Date.now();
  const nowSec = nowMs / 1000;

  let userCount = 0;
  let lastUserPos = -1;
  let sessionSteps = 0;

  // Session cache hit rate excluding the 1st LLM step with input (cold start).
  let inputStepOrdinal = 0;
  let sessionCacheRead = 0;
  let sessionTotalInput = 0;

  let latestUsageStep = null;
  let latestCompletedLlm = null;
  let latestReliableTps = null;
  let latestFallbackTps = null;
  let latestTtftSec = null;
  let waitingStartMs = null;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.stepType === STEP_TYPE_USER) {
      userCount++;
      lastUserPos = i;
      continue;
    }
    if (step.stepType !== STEP_TYPE_LLM) continue;

    sessionSteps++;

    if (step.usage) {
      latestUsageStep = step;
      const stepIn = step.usage.uncachedInput + step.usage.cacheRead;
      if (stepIn > 0) {
        inputStepOrdinal++;
        if (inputStepOrdinal >= 2) {
          sessionCacheRead += step.usage.cacheRead;
          sessionTotalInput += stepIn;
        }
      }
    }

    const isRunning = step.status === STEP_STATUS_RUNNING;
    if (isRunning && step.createdAt && !step.firstTokenAt) {
      waitingStartMs = Math.round(step.createdAt * 1000);
    } else if (!isRunning) {
      waitingStartMs = null;
    }

    if (step.createdAt && step.firstTokenAt && step.firstTokenAt >= step.createdAt) {
      latestTtftSec = step.firstTokenAt - step.createdAt;
    }

    if (!isRunning && step.completedAt) {
      latestCompletedLlm = step;
      if (step.usage && step.usage.outputTotal > 0) {
        const streamSec =
          step.firstTokenAt && step.completedAt > step.firstTokenAt
            ? step.completedAt - step.firstTokenAt
            : null;
        const totalSec =
          step.createdAt && step.completedAt > step.createdAt
            ? step.completedAt - step.createdAt
            : null;
        // Short stream windows (<1s) often contain server-buffered thinking chunks
        // flushed right before a brief tool call, which inflates out/streamSec to 1000+.
        if (streamSec !== null && streamSec >= MIN_RELIABLE_STREAM_SEC) {
          const candidate = step.usage.outputTotal / streamSec;
          if (candidate <= MAX_PLAUSIBLE_TPS) {
            latestReliableTps = candidate;
          } else if (totalSec !== null && totalSec >= 0.1) {
            latestFallbackTps = step.usage.outputTotal / totalSec;
          }
        } else if (totalSec !== null && totalSec >= 0.1) {
          latestFallbackTps = step.usage.outputTotal / totalSec;
        }
      }
    }
  }

  const latestTps = latestReliableTps ?? latestFallbackTps;

  // Current turn metrics (all steps after the most recent USER_INPUT).
  const turnStartPos = lastUserPos >= 0 ? lastUserPos + 1 : 0;
  let turnSteps = 0;
  let turnModelSec = 0;
  let turnToolSec = 0;
  let turnThinkTokens = 0;
  let turnBodyTokens = 0;
  let turnOutputTokens = 0;

  let prevLlmEnd = null;
  let sawToolSincePrevLlm = false;
  let maxToolEndSincePrevLlm = null;
  let hasRunningToolAfterLastLlm = false;

  for (let i = turnStartPos; i < steps.length; i++) {
    const step = steps[i];
    if (step.stepType === STEP_TYPE_USER) continue;

    if (step.stepType === STEP_TYPE_LLM) {
      // Tool execution gap between the previous LLM call and this LLM call.
      if (prevLlmEnd !== null && sawToolSincePrevLlm && step.createdAt && step.createdAt > prevLlmEnd) {
        turnToolSec += step.createdAt - prevLlmEnd;
      }

      turnSteps++;
      if (step.createdAt) {
        const endSec =
          step.status === STEP_STATUS_RUNNING
            ? Math.max(nowSec, step.createdAt)
            : step.completedAt;
        if (endSec !== null && endSec >= step.createdAt) {
          turnModelSec += endSec - step.createdAt;
        }
      }

      if (step.usage) {
        turnThinkTokens += step.usage.thinkingOutput;
        turnBodyTokens += step.usage.bodyOutput;
        turnOutputTokens += step.usage.outputTotal;
      }

      prevLlmEnd = step.status === STEP_STATUS_RUNNING ? null : step.completedAt;
      sawToolSincePrevLlm = false;
      maxToolEndSincePrevLlm = null;
      hasRunningToolAfterLastLlm = false;
    } else {
      sawToolSincePrevLlm = true;
      if (step.status === STEP_STATUS_RUNNING) {
        hasRunningToolAfterLastLlm = true;
      }
      if (step.completedAt && (maxToolEndSincePrevLlm === null || step.completedAt > maxToolEndSincePrevLlm)) {
        maxToolEndSincePrevLlm = step.completedAt;
      }
    }
  }

  // Trailing tool time after the latest completed LLM call in this turn.
  if (prevLlmEnd !== null && sawToolSincePrevLlm) {
    if (hasRunningToolAfterLastLlm && nowSec > prevLlmEnd) {
      turnToolSec += nowSec - prevLlmEnd;
    } else if (maxToolEndSincePrevLlm !== null && maxToolEndSincePrevLlm > prevLlmEnd) {
      turnToolSec += maxToolEndSincePrevLlm - prevLlmEnd;
    }
  }

  const effectiveOutputTotal =
    turnThinkTokens + turnBodyTokens > 0 ? turnThinkTokens + turnBodyTokens : turnOutputTokens;
  let thinkPct = 0;
  let bodyPct = 0;
  if (effectiveOutputTotal > 0) {
    thinkPct = Math.min(100, Math.max(0, Math.round((turnThinkTokens / effectiveOutputTotal) * 100)));
    bodyPct = 100 - thinkPct;
  }

  const sessionTurns = userCount > 0 ? userCount : sessionSteps > 0 ? 1 : 0;
  const turnIndex = sessionTurns;

  // Context window occupancy from latest usage step.
  const contextUsed = latestUsageStep?.usage
    ? latestUsageStep.usage.uncachedInput +
      latestUsageStep.usage.cacheRead +
      latestUsageStep.usage.outputTotal
    : 0;

  let contextLimit = options.contextLimitOverride || DEFAULT_CONTEXT_LIMIT;
  if (!options.contextLimitOverride && contextUsed > DEFAULT_CONTEXT_LIMIT) {
    contextLimit = EXTENDED_CONTEXT_LIMIT;
  }
  const contextPct =
    contextUsed > 0 ? Math.min(100, Math.round((contextUsed / contextLimit) * 100)) : 0;
  const contextRemain = Math.max(0, contextLimit - contextUsed);

  const cachePct =
    sessionTotalInput > 0 ? Number(((sessionCacheRead / sessionTotalInput) * 100).toFixed(1)) : null;

  const lastCompletedAtMs = latestCompletedLlm?.completedAt
    ? Math.round(latestCompletedLlm.completedAt * 1000)
    : null;
  const idleSec =
    waitingStartMs === null && lastCompletedAtMs !== null
      ? Math.max(0, (nowMs - lastCompletedAtMs) / 1000)
      : null;

  const liveWaiting = waitingStartMs !== null;
  const waitSec = liveWaiting ? Math.max(0, (nowMs - waitingStartMs) / 1000) : null;

  return {
    hasData: sessionSteps > 0,
    liveWaiting,
    waitingStartMs,
    waitSec,
    lastCompletedAtMs,
    idleSec,
    latest: {
      tps: latestTps !== null ? Number(latestTps.toFixed(1)) : null,
      ttftSec: latestTtftSec !== null ? Number(latestTtftSec.toFixed(2)) : null,
    },
    turn: {
      index: turnIndex,
      steps: turnSteps,
      modelSec: Number(turnModelSec.toFixed(1)),
      toolSec: Number(turnToolSec.toFixed(1)),
      outputTotal: effectiveOutputTotal,
      thinkingTokens: turnThinkTokens,
      bodyTokens: turnBodyTokens,
      thinkPct,
      bodyPct,
    },
    session: {
      turns: sessionTurns,
      steps: sessionSteps,
      contextUsed,
      contextLimit,
      contextRemain,
      contextPct,
      cachePct,
    },
    tones: {
      ctx: getCtxTone(sessionSteps > 0 ? contextPct : null),
      tps: getTpsTone(latestTps),
      ttft: getTtftTone(liveWaiting ? waitSec : latestTtftSec),
      age: getAgeTone(idleSec),
      cache: getCacheTone(cachePct),
    },
  };
}
