/** Validate the actual native module inside the supplied Electron runtime on macOS. */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

if (process.platform !== 'darwin' || !process.versions.electron)
  throw new Error('Run with ELECTRON_RUN_AS_NODE=1 and the target macOS Electron executable')
if (process.argv.length !== 3) throw new Error('Pass the path to the built selection addon')

const reader = createRequire(import.meta.url)(resolve(process.argv[2]))
assert.equal(typeof reader.isTrusted, 'function')
assert.equal(typeof reader.readSelection, 'function')
const trusted = reader.isTrusted()
assert.equal(typeof trusted, 'boolean')
// A local run only loads the module and checks its non-interactive permission API.
// On a hosted runner without AX permission, also exercise the rejection path.
if (!trusted && process.env.GITHUB_ACTIONS === 'true') {
  const result = await reader.readSelection()
  assert.equal(result.status, 'permission-denied')
  assert.ok(!result.text)
}
console.log('PASS macOS selection addon loads in Electron', {
  electron: process.versions.electron,
  arch: process.arch,
  checkedPermissionDenial: !trusted && process.env.GITHUB_ACTIONS === 'true'
})
