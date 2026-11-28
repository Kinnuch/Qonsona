#!/usr/bin/env bash
set -euo pipefail

headers=$(node -p 'require("node-api-headers").include_dir')
work=$(mktemp -d)
trap 'rm -f "$work/selection-fixture.node"; rmdir "$work"' EXIT
xcrun clang++ -std=c++17 -fobjc-arc -bundle -undefined dynamic_lookup -DNAPI_VERSION=8 \
  -I "$headers" -framework AppKit -framework ApplicationServices \
  tests/native/mac-selection-fixture.mm -o "$work/selection-fixture.node"
ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/Electron.app/Contents/MacOS/Electron \
  tests/native/check-mac-selection.mjs "$work/selection-fixture.node"
