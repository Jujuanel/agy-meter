/**
 * Zero-patch loopback CDP bridge for mounting the composer bar in Antigravity Desktop.
 *
 * Safety boundaries:
 *   - Strictly connects to 127.0.0.1 using DevToolsActivePort (never touches app.asar).
 *   - Sends zero cloud/external network traffic and reads zero credentials or tokens.
 *   - When DevToolsActivePort is absent, performs only a single lightweight statSync every 2.5s.
 */

import { readFileSync, statSync } from 'node:fs';
import { get as httpGet } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { buildOverlayBootstrapScript } from './overlay.mjs';

const BOOTSTRAP_SCRIPT = buildOverlayBootstrapScript();

export function defaultDevToolsPortFile() {
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  }
  if (process.platform === 'win32') {
    return join(
      process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'),
      'Antigravity',
      'DevToolsActivePort'
    );
  }
  return join(
    process.env.XDG_CONFIG_HOME || join(homedir(), '.config'),
    'Antigravity',
    'DevToolsActivePort'
  );
}

export function readDevToolsPort(portFile = defaultDevToolsPortFile()) {
  try {
    const st = statSync(portFile);
    if (!st.isFile()) return null;
    const lines = readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
    const port = Number.parseInt(lines[0], 10);
    if (!Number.isInteger(port) || port <= 0 || port > 65535) return null;
    return port;
  } catch {
    return null;
  }
}

class MinimalCdpClient {
  #ws = null;
  #nextId = 1;
  #pending = new Map();

  async connect(wsUrl, timeoutMs = 2500) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        reject(new Error('CDP connect timeout'));
      }, timeoutMs);

      ws.addEventListener('open', () => {
        clearTimeout(timer);
        this.#ws = ws;
        resolve();
      }, { once: true });

      ws.addEventListener('error', (err) => {
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error('CDP websocket error'));
      }, { once: true });

      ws.addEventListener('message', (ev) => {
        let msg;
        try { msg = JSON.parse(String(ev.data)); } catch { return; }
        if (msg.id && this.#pending.has(msg.id)) {
          const { res, rej, t } = this.#pending.get(msg.id);
          clearTimeout(t);
          this.#pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message || 'CDP error'));
          else res(msg.result);
        }
      });

      ws.addEventListener('close', () => {
        this.#ws = null;
        for (const { rej, t } of this.#pending.values()) {
          clearTimeout(t);
          rej(new Error('CDP closed'));
        }
        this.#pending.clear();
      });
    });
  }

  get connected() {
    return this.#ws !== null && this.#ws.readyState === WebSocket.OPEN;
  }

  evaluate(expression, timeoutMs = 2000) {
    if (!this.connected) return Promise.reject(new Error('CDP not connected'));
    const id = this.#nextId++;
    return new Promise((res, rej) => {
      const t = setTimeout(() => {
        this.#pending.delete(id);
        rej(new Error('CDP evaluate timeout'));
      }, timeoutMs);
      this.#pending.set(id, { res, rej, t });
      this.#ws.send(JSON.stringify({
        id,
        method: 'Runtime.evaluate',
        params: { expression, returnByValue: true },
      }));
    });
  }

  close() {
    if (this.#ws) {
      try { this.#ws.close(); } catch {}
      this.#ws = null;
    }
  }
}

export class LoopbackCdpInjector {
  #readMetrics;
  #portFile;
  #timer = null;
  #stopped = false;
  #busy = false;
  #clients = new Map(); // targetId -> MinimalCdpClient
  #status = { state: 'idle', mountedTargets: 0, port: null };

  constructor(readMetrics, options = {}) {
    this.#readMetrics = readMetrics;
    this.#portFile = options.portFile || defaultDevToolsPortFile();
  }

  get status() {
    return { ...this.#status };
  }

  start() {
    if (this.#timer) return;
    this.#stopped = false;
    this.#schedule(300);
  }

  async stop() {
    this.#stopped = true;
    if (this.#timer) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
    const teardown = 'window.__AGY_METER_RUNTIME__?.destroy?.()';
    for (const client of this.#clients.values()) {
      try {
        if (client.connected) await client.evaluate(teardown, 600);
      } catch {}
      client.close();
    }
    this.#clients.clear();
    this.#status = { state: 'stopped', mountedTargets: 0, port: null };
  }

  #schedule(ms) {
    if (this.#stopped) return;
    this.#timer = setTimeout(() => void this.#tick(), ms);
    this.#timer.unref?.();
  }

  async #tick() {
    if (this.#stopped || this.#busy) return;
    this.#busy = true;
    let nextDelay = 2500;
    try {
      const port = readDevToolsPort(this.#portFile);
      if (!port) {
        this.#disconnectAll();
        this.#status = { state: 'cdp_disabled', mountedTargets: 0, port: null };
        return;
      }

      const targets = await this.#listPageTargets(port);
      const activeIds = new Set(targets.map((t) => t.id));
      for (const [id, client] of this.#clients.entries()) {
        if (!activeIds.has(id) || !client.connected) {
          client.close();
          this.#clients.delete(id);
        }
      }

      let mountedTargets = 0;
      for (const target of targets) {
        if (!target.webSocketDebuggerUrl) continue;
        let client = this.#clients.get(target.id);
        if (!client || !client.connected) {
          client = new MinimalCdpClient();
          try {
            await client.connect(target.webSocketDebuggerUrl);
            this.#clients.set(target.id, client);
          } catch {
            continue;
          }
        }
        try {
          const boot = await client.evaluate(BOOTSTRAP_SCRIPT);
          const convIds = boot?.result?.value?.convIds || [];
          const payload = {};
          const fallback = this.#readMetrics('');
          payload[''] = fallback;
          for (const cid of convIds) {
            payload[cid] = this.#readMetrics(cid);
          }
          const updated = await client.evaluate(
            `window.__AGY_METER_RUNTIME__?.update(${JSON.stringify(payload)})`
          );
          if ((updated?.result?.value?.mounted || 0) > 0) mountedTargets++;
        } catch {
          client.close();
          this.#clients.delete(target.id);
        }
      }

      this.#status = {
        state: mountedTargets > 0 ? 'mounted' : 'connected_waiting_composer',
        mountedTargets,
        port,
      };
      nextDelay = 1200;
    } catch {
      this.#status = { state: 'cdp_unreachable', mountedTargets: 0, port: null };
    } finally {
      this.#busy = false;
      this.#schedule(nextDelay);
    }
  }

  async #listPageTargets(port) {
    const raw = await new Promise((resolve, reject) => {
      const req = httpGet(
        { host: '127.0.0.1', port, path: '/json/list', timeout: 1500 },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            resolve('[]');
            return;
          }
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => { body += chunk; });
          res.on('end', () => resolve(body));
        }
      );
      req.on('timeout', () => { req.destroy(new Error('timeout')); });
      req.on('error', reject);
    });
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter(
      (t) =>
        t.type === 'page' &&
        typeof t.url === 'string' &&
        !t.url.startsWith('devtools://') &&
        !t.url.startsWith('chrome-extension://')
    );
  }

  #disconnectAll() {
    for (const client of this.#clients.values()) client.close();
    this.#clients.clear();
  }
}
