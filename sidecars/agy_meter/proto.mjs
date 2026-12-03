/**
 * Zero-dependency, low-allocation Protobuf wire decoder tailored to
 * Antigravity's local SQLite conversation metadata blobs.
 */

const utf8Decoder = new TextDecoder();

/**
 * Decode a single Protobuf message into a Map<fieldNumber, Array<number | Uint8Array>>.
 * Only varints (wire type 0) and length-delimited slices (wire type 2) are retained;
 * 64-bit and 32-bit fixed values are skipped cleanly.
 */
export function decodeMessage(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const fields = new Map();
  let pos = 0;
  const len = bytes.length;

  while (pos < len) {
    let tag = 0;
    let shift = 0;
    let validTag = false;
    while (pos < len) {
      const b = bytes[pos++];
      tag += (b & 0x7f) * (2 ** shift);
      if ((b & 0x80) === 0) {
        validTag = true;
        break;
      }
      shift += 7;
      if (shift > 53) return fields;
    }
    if (!validTag || tag === 0) break;

    const fieldNo = Math.floor(tag / 8);
    const wireType = tag & 7;

    if (wireType === 0) {
      let val = 0;
      let vShift = 0;
      let done = false;
      while (pos < len) {
        const b = bytes[pos++];
        if (vShift <= 49) {
          val += (b & 0x7f) * (2 ** vShift);
        }
        if ((b & 0x80) === 0) {
          done = true;
          break;
        }
        vShift += 7;
      }
      if (!done) break;
      pushField(fields, fieldNo, val);
    } else if (wireType === 1) {
      if (pos + 8 > len) break;
      pos += 8;
    } else if (wireType === 2) {
      let subLen = 0;
      let lShift = 0;
      let done = false;
      while (pos < len) {
        const b = bytes[pos++];
        subLen += (b & 0x7f) * (2 ** lShift);
        if ((b & 0x80) === 0) {
          done = true;
          break;
        }
        lShift += 7;
        if (lShift > 35) return fields;
      }
      if (!done || subLen < 0 || pos + subLen > len) break;
      pushField(fields, fieldNo, bytes.subarray(pos, pos + subLen));
      pos += subLen;
    } else if (wireType === 5) {
      if (pos + 4 > len) break;
      pos += 4;
    } else {
      break;
    }
  }

  return fields;
}

function pushField(map, fieldNo, value) {
  let list = map.get(fieldNo);
  if (!list) {
    list = [];
    map.set(fieldNo, list);
  }
  list.push(value);
}

export function firstVarint(fields, fieldNo) {
  const list = fields.get(fieldNo);
  if (!list || list.length === 0) return null;
  const val = list[0];
  return typeof val === 'number' ? val : null;
}

export function firstBytes(fields, fieldNo) {
  const list = fields.get(fieldNo);
  if (!list || list.length === 0) return null;
  const val = list[0];
  return val instanceof Uint8Array ? val : null;
}

export function firstString(fields, fieldNo) {
  const raw = firstBytes(fields, fieldNo);
  return raw ? utf8Decoder.decode(raw) : '';
}

/**
 * Decode google.protobuf.Timestamp ({1: seconds, 2: nanos}) into Unix seconds (float).
 */
export function decodeTimestampSec(fields, fieldNo) {
  const raw = firstBytes(fields, fieldNo);
  if (!raw || raw.length === 0) return null;
  const sub = decodeMessage(raw);
  const seconds = firstVarint(sub, 1);
  if (seconds === null || seconds <= 0) return null;
  const nanos = firstVarint(sub, 2) ?? 0;
  return seconds + nanos / 1e9;
}

/**
 * Parse a step's metadata blob into timestamps and token usage.
 * Field indices verified against live Antigravity Desktop 2.37.0 SQLite blobs:
 *   1: createdAt, 6: firstTokenAt, 7/8: completedAt, 9: usage
 *   usage -> 1: modelId, 2: uncachedInput, 3: outputTotal, 5: cacheRead,
 *            9: bodyOutput, 10: thinkingOutput
 */
export function decodeStepMetadata(blob) {
  if (!blob || blob.length === 0) {
    return { createdAt: null, firstTokenAt: null, completedAt: null, usage: null };
  }
  const fields = decodeMessage(blob);
  const createdAt = decodeTimestampSec(fields, 1);
  const firstTokenAt = decodeTimestampSec(fields, 6);
  const completedAt = decodeTimestampSec(fields, 7) ?? decodeTimestampSec(fields, 8);

  let usage = null;
  const usageBytes = firstBytes(fields, 9);
  if (usageBytes && usageBytes.length > 0) {
    const u = decodeMessage(usageBytes);
    const uncachedInput = firstVarint(u, 2) ?? 0;
    const outputTotal = firstVarint(u, 3) ?? 0;
    const cacheRead = firstVarint(u, 5) ?? 0;
    const bodyOutput = firstVarint(u, 9);
    const thinkingOutput = firstVarint(u, 10);
    if (uncachedInput > 0 || cacheRead > 0 || outputTotal > 0) {
      const think = thinkingOutput ?? 0;
      const body = bodyOutput !== null ? bodyOutput : Math.max(0, outputTotal - think);
      const totalOut = outputTotal > 0 ? outputTotal : think + body;
      usage = {
        modelId: firstVarint(u, 1),
        uncachedInput,
        cacheRead,
        outputTotal: totalOut,
        bodyOutput: body,
        thinkingOutput: think,
      };
    }
  }

  return { createdAt, firstTokenAt, completedAt, usage };
}
