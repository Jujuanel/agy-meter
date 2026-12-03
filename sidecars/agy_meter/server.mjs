/**
 * AGY Meter sidecar entry point.
 *
 * - Serves the native Aux Pane Web UI via Antigravity's `sidecar_sdk`.
 * - Runs the zero-patch loopback CDP bridge to mount the composer footer bar
 *   whenever Antigravity is started with `--remote-debugging-port=0`.
 * - Strictly local read-only SQLite access; zero network egress, zero patches.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConversationMetricsStore } from './db.mjs';
import { LoopbackCdpInjector } from './cdp.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PANEL_HTML = readFileSync(join(__dirname, 'panel.html'), 'utf8');

const store = new ConversationMetricsStore();
const injector = new LoopbackCdpInjector((convId) => store.readMetrics(convId));

let sidecarApp = null;
let stopping = false;

async function shutdown() {
  if (stopping) return;
  stopping = true;
  try { await injector.stop(); } catch {}
  try { await sidecarApp?.close?.(); } catch {}
  process.exit(0);
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, () => void shutdown());
}

async function main() {
  injector.start();

  if (process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) {
    const { SidecarApp } = await import('sidecar_sdk');
    sidecarApp = new SidecarApp();
    sidecarApp.page('/', () => PANEL_HTML);
    sidecarApp.api('/api/metrics', (data) => {
      const convId = data?.conversationId || sidecarApp.config.conversationId || '';
      return {
        ...store.readMetrics(convId),
        cdp: injector.status,
      };
    }, 'GET');
    await sidecarApp.run();
  }
}

main().catch((err) => {
  console.error('[agy-meter] fatal:', err);
  process.exit(1);
});
