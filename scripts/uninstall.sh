#!/usr/bin/env sh
set -eu

PLUGIN_DIR="${AGY_PLUGIN_DIR:-$HOME/.gemini/config/plugins/agy-meter}"

if [ -d "$PLUGIN_DIR" ]; then
  rm -rf "$PLUGIN_DIR"
  printf 'Removed %s\n' "$PLUGIN_DIR"
else
  printf 'Nothing to remove (%s does not exist)\n' "$PLUGIN_DIR"
fi

for launcher in "/Applications/Antigravity (Meter).app" "$HOME/Applications/Antigravity (Meter).app"; do
  if [ -d "$launcher" ]; then
    rm -rf "$launcher"
    printf 'Removed launcher %s\n' "$launcher"
  fi
done
