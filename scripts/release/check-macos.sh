#!/usr/bin/env bash
set -euo pipefail

for arch in x64 arm64; do
  app=dist/mac/Qonsona.app
  [[ "$arch" == arm64 ]] && app=dist/mac-arm64/Qonsona.app
  resources="$app/Contents/Resources"
  node scripts/release/check-package.mjs "$resources" darwin "$arch"
  plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist"
  plutil -extract NSMicrophoneUsageDescription raw "$app/Contents/Info.plist"
done

# Run the native probes using the packaged host-architecture Electron executable.
app=dist/mac/Qonsona.app
arch=x64
if [[ $(uname -m) == arm64 ]]; then
  app=dist/mac-arm64/Qonsona.app
  arch=arm64
fi
resources="$app/Contents/Resources"
export ELECTRON_RUN_AS_NODE=1
"$app/Contents/MacOS/Qonsona" scripts/runtime-neural-check.mjs "$resources/app.asar" "$arch"
"$app/Contents/MacOS/Qonsona" scripts/runtime-selection-check.mjs "$resources/app.asar.unpacked/out/main/qonsona-selection.node"
