/** Darwin CI regression cases. The fixture addon binds AX calls to a synthetic window tree. */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

if (!process.versions.electron || process.platform !== 'darwin' || !process.argv[2])
  throw new Error('Run in macOS Electron with the compiled fixture addon')

const reader = createRequire(import.meta.url)(resolve(process.argv[2]))
for (const [scenario, expected] of [
  ['window', 'ok'],
  ['cold', 'ok'],
  ['marker', 'ok'],
  ['textedit', 'ok'],
  ['range', 'ok'],
  ['empty-range', 'no-selection'],
  ['self', 'no-selection'],
  ['password', 'no-selection'],
  ['moved', 'focus-changed'],
  ['permission', 'permission-denied']
]) {
  process.env.QON_TEST_SELECTION_CASE = scenario
  const result = await reader.readSelection()
  assert.equal(result.status, expected, scenario)
  assert.equal(result.text, expected === 'ok' ? 'café' : undefined, scenario)
  console.log('PASS macOS selection', scenario)
}
