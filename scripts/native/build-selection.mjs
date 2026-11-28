import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const output = process.argv[2]
if (process.platform !== 'darwin' || !output)
  throw new Error('Usage on macOS: build-selection.mjs <output directory>')
const require = createRequire(import.meta.url)
const { include_dir: headers } = require('node-api-headers')
mkdirSync(output, { recursive: true })
execFileSync(
  '/usr/bin/xcrun',
  [
    'clang++',
    '-std=c++17',
    '-fobjc-arc',
    '-bundle',
    '-undefined',
    'dynamic_lookup',
    '-arch',
    'x86_64',
    '-arch',
    'arm64',
    '-mmacosx-version-min=11.0',
    '-DNAPI_VERSION=8',
    '-I',
    headers,
    '-framework',
    'AppKit',
    '-framework',
    'ApplicationServices',
    fileURLToPath(new URL('./selection-mac.mm', import.meta.url)),
    '-o',
    join(resolve(output), 'qonsona-selection.node')
  ],
  { stdio: 'inherit' }
)
