#!/usr/bin/env sh
set -eu

# Launches official Antigravity.app unmodified with a loopback-only DevTools port
# so the AGY Meter sidecar can attach the composer footer bar without touching app.asar.
if [ "$(uname -s)" != "Darwin" ]; then
  printf 'On Linux/Windows, launch your Antigravity executable with --remote-debugging-port=0\n'
  exit 1
fi

APP_PATH="${ANTIGRAVITY_APP:-/Applications/Antigravity.app}"
if [ ! -d "$APP_PATH" ]; then
  printf 'Antigravity.app not found at %s\n' "$APP_PATH" >&2
  exit 1
fi

open -a "$APP_PATH" --args --remote-debugging-port=0
printf 'Launched %s with --remote-debugging-port=0 (loopback-only, unmodified binary).\n' "$APP_PATH"
