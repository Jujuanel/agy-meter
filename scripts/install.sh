#!/usr/bin/env sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)"
REPO_ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd -P)"
PLUGIN_DIR="${AGY_PLUGIN_DIR:-$HOME/.gemini/config/plugins/agy-meter}"

mkdir -p "$PLUGIN_DIR/assets" "$PLUGIN_DIR/sidecars/agy_meter"

cp "$REPO_ROOT/plugin.json" "$PLUGIN_DIR/plugin.json"
cp "$REPO_ROOT/assets/logo.svg" "$PLUGIN_DIR/assets/logo.svg"
cp "$REPO_ROOT/sidecars/agy_meter/sidecar.json" "$PLUGIN_DIR/sidecars/agy_meter/sidecar.json"
cp "$REPO_ROOT/sidecars/agy_meter/server.mjs" "$PLUGIN_DIR/sidecars/agy_meter/server.mjs"
cp "$REPO_ROOT/sidecars/agy_meter/proto.mjs" "$PLUGIN_DIR/sidecars/agy_meter/proto.mjs"
cp "$REPO_ROOT/sidecars/agy_meter/metrics.mjs" "$PLUGIN_DIR/sidecars/agy_meter/metrics.mjs"
cp "$REPO_ROOT/sidecars/agy_meter/db.mjs" "$PLUGIN_DIR/sidecars/agy_meter/db.mjs"
cp "$REPO_ROOT/sidecars/agy_meter/cdp.mjs" "$PLUGIN_DIR/sidecars/agy_meter/cdp.mjs"
cp "$REPO_ROOT/sidecars/agy_meter/overlay.mjs" "$PLUGIN_DIR/sidecars/agy_meter/overlay.mjs"
cp "$REPO_ROOT/sidecars/agy_meter/panel.html" "$PLUGIN_DIR/sidecars/agy_meter/panel.html"

printf 'Installed agy-meter plugin to %s\n' "$PLUGIN_DIR"
printf '1. Enable "AGY Meter" in Antigravity -> Customizations -> Installed.\n'
printf '2. Aux Pane works immediately without flags.\n'
if [ "$(uname -s)" = "Darwin" ]; then
  if [ "${1-}" = "--with-launcher" ]; then
    sh "$SCRIPT_DIR/create-macos-launcher.sh"
  else
    printf '3. For the inline composer bar on macOS (zero app.asar patching), create a Dock launcher once:\n'
    printf '   ./scripts/create-macos-launcher.sh\n'
  fi
else
  printf '3. For the inline composer bar (zero app.asar patching), launch Antigravity with --remote-debugging-port=0.\n'
fi
