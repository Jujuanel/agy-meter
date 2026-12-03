#!/usr/bin/env sh
set -eu

# Generates a lightweight macOS launcher .app with Antigravity's official icon
# that opens the unmodified /Applications/Antigravity.app with --remote-debugging-port=0.

if [ "$(uname -s)" != "Darwin" ]; then
  printf 'This script is for macOS only.\n' >&2
  exit 1
fi

SOURCE_APP="${ANTIGRAVITY_APP:-/Applications/Antigravity.app}"
if [ ! -d "$SOURCE_APP" ]; then
  printf 'Antigravity.app not found at %s\n' "$SOURCE_APP" >&2
  exit 1
fi

DEFAULT_DEST="/Applications/Antigravity (Meter).app"
if [ ! -w "/Applications" ]; then
  DEFAULT_DEST="$HOME/Applications/Antigravity (Meter).app"
fi
DEST_APP="${1:-$DEFAULT_DEST}"

mkdir -p "$(dirname "$DEST_APP")"
rm -rf "$DEST_APP"
mkdir -p "$DEST_APP/Contents/MacOS" "$DEST_APP/Contents/Resources"

ICON_SRC="$SOURCE_APP/Contents/Resources/icon.icns"
if [ -f "$ICON_SRC" ]; then
  cp "$ICON_SRC" "$DEST_APP/Contents/Resources/icon.icns"
fi

cat > "$DEST_APP/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>Antigravity (Meter)</string>
  <key>CFBundleExecutable</key>
  <string>launch</string>
  <key>CFBundleIconFile</key>
  <string>icon.icns</string>
  <key>CFBundleIdentifier</key>
  <string>io.github.jujuanel.agy-meter.launcher</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>Antigravity (Meter)</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

cat > "$DEST_APP/Contents/MacOS/launch" <<EOF
#!/bin/sh
exec /usr/bin/open -a "$SOURCE_APP" --args --remote-debugging-port=0
EOF
chmod +x "$DEST_APP/Contents/MacOS/launch"

if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "$DEST_APP" >/dev/null 2>&1 || true
fi
touch "$DEST_APP"

printf 'Created macOS launcher: %s\n' "$DEST_APP"
printf 'Drag it to your Dock or launch it from Spotlight / Applications instead of running any shell script.\n'
