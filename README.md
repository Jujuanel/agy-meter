# AGY Meter

Lightweight, local-only, read-only session telemetry plugin for **Google Antigravity Desktop**.

Built with zero external npm dependencies (Node.js built-in `node:sqlite`, native `WebSocket`, and Antigravity's official `sidecar_sdk`), styled strictly with Antigravity's Google 4-color palette and neutral surfaces in both Light and Dark themes.

## Features

- **Inline Composer Footer Bar** (via zero-patch loopback CDP):
  - Context ring + occupancy percentage (`< 75%` Blue · `75–89%` Amber · `≥ 90%` Red)
  - Latest stream speed (`TPS`, `≥ 80` Green · `40–79.9` Amber · `< 40` Red)
  - Latest Time-To-First-Token (`TTFT`, `< 15s` Blue · `15–29.9s` Amber · `≥ 30s` Red; live counter while waiting)
  - Elapsed time since last completed model call (`< 5m` Neutral · `≥ 5m` Amber)
- **Hover / Click-to-Pin Detail Card**:
  - **Current Turn**: turn index, LLM call count, model time vs. tool time breakdown, total output tokens, and Thinking vs. Reply/Tools proportion bar
  - **Session**: total turns & LLM calls, context window bar (`used / limit` & remaining tokens), and prompt cache hit rate (excluding the cold-start first call)
- **Native Aux Pane Sidecar**: works out of the box without any launch flags, displaying the exact same live telemetry.

## Compliance & Account Safety

- **Zero binary/ASAR patching**: never modifies `Antigravity.app` or `app.asar`; preserves Apple code signatures and `ElectronAsarIntegrity`.
- **100% local read-only SQLite**: opens `~/.gemini/antigravity/conversations/*.db` with `{ readOnly: true }`; skips re-reads via `mtime + size` (including `-wal`) signature caching.
- **Zero external network requests & zero credential access**: never contacts remote servers, never reads OAuth tokens or account secrets, and never proxies or alters Antigravity API traffic.
- **Automatic cleanup watchdog**: disabling the plugin or exiting Antigravity tears down injected styles, listeners, and DOM nodes automatically within seconds.

## Requirements

- Google Antigravity Desktop (`2.30+`)
- Node.js `>= 22.13.0` (uses built-in `node:sqlite`)

## Installation

```bash
git clone https://github.com/Jujuanel/agy-meter.git
cd agy-meter
./scripts/install.sh
```

1. Open Antigravity → **Customizations → Installed**, and enable **AGY Meter**.
2. The native **Aux Pane** view (`AGY Meter`) works immediately with no extra flags.
3. To enable the **inline composer footer bar** without modifying `app.asar`:
   - **macOS (recommended, one-time setup)**: generate a lightweight Dock/Spotlight launcher with Antigravity's official icon (zero background daemon, never touches `Antigravity.app`):
     ```bash
     ./scripts/create-macos-launcher.sh
     # or install plugin + launcher together:
     ./scripts/install.sh --with-launcher
     ```
     Then drag `Antigravity (Meter).app` from `/Applications` into your Dock and open it like the regular app.
   - **CLI / Linux / Windows**: launch Antigravity with `--remote-debugging-port=0` (or add the flag to your desktop shortcut).

## Uninstall

```bash
./scripts/uninstall.sh
```

## Metrics Reference

| Metric | Formula |
| --- | --- |
| **TPS** | `output_tokens / (completed_at - first_token_at)` for stream windows `>= 1.0s` (prevents sub-second server-buffered thinking flush spikes; falls back to end-to-end rate if no long stream exists yet) |
| **TTFT** | `first_token_at - created_at` for the latest model step (live `now - created_at` while waiting for first token) |
| **Elapsed** | `now - latest_completed_step.completed_at` |
| **Turn Model Time** | Sum of `(completed_at - created_at)` across all LLM steps (`step_type = 15`) in the current turn |
| **Turn Tool Time** | Sum of wall-clock gaps between adjacent LLM steps where tool steps executed in between (avoids double-counting parallel tools and excludes idle gaps between turns) |
| **Output Split** | Current turn `thinking_tokens` vs. `body_tokens` (`round(think / total * 100)` and `100 - thinkPct`) |
| **Context Window** | Latest LLM step `uncached_input + cache_read + output_total` against `512k` ceiling (auto-scales to `1M` if exceeded) |
| **Session Cache Rate** | `sum(cache_read) / sum(uncached_input + cache_read)` across steps #2..N (excludes step #1 cold start; shows `—` on step #1) |

## Development & Testing

```bash
npm test   # unit tests, overlay syntax check, and read-only local DB regression
npm run bench
```

## License

MIT
