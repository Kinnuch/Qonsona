/* eslint @typescript-eslint/explicit-function-return-type: "off" -- Plain Node server tests. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { ClientPolicy, POLICY_RETRY, POLICY_TTL } from '../client-policy.mjs'
import { Service } from '../service.mjs'
import { createApi } from '../index.mjs'
import { releaseFixture } from './client-fixture.mjs'

const latest = 'https://api.github.com/repos/Kinnuch/Qonsona/releases/latest'
const mac = 'https://api.github.com/repos/Kinnuch/Qonsona/releases/tags/v0.4.7'
const reject = (promise, status) => assert.rejects(promise, (error) => error.status === status)
function macAssets() {
  return ['arm64', 'x64'].map((arch) => {
    const name = `Qonsona-0.4.7-mac-${arch}.dmg`
    return {
      name,
      size: 500000000,
      state: 'uploaded',
      digest: 'sha256:' + 'a'.repeat(64),
      browser_download_url: `https://github.com/Kinnuch/Qonsona/releases/download/v0.4.7/${name}`
    }
  })
}
function fixture() {
  const state = {
    now: 10000,
    latest: '0.4.6',
    tag: releaseFixture('0.4.7', { assets: macAssets() }),
    calls: []
  }
  const fetchRelease = async (url, options) => {
    assert.ok(url === latest || url === mac)
    assert.equal(options.redirect, 'error')
    state.calls.push(url)
    return Response.json(url === latest ? releaseFixture(state.latest) : state.tag)
  }
  return {
    state,
    fetchRelease,
    policy: new ClientPolicy({
      now: () => state.now,
      fetch: fetchRelease,
      env: { NODE_ENV: 'production' }
    })
  }
}

test('Mac release requires its official tag and both downloadable DMGs, with isolated cache/backoff', async () => {
  const { state, policy } = fixture()
  for (const invalid of [
    { draft: true },
    { prerelease: true },
    releaseFixture('0.4.8', { assets: macAssets() }),
    { assets: [macAssets()[0]] },
    { assets: [macAssets()[0], macAssets()[0]] },
    { assets: [...macAssets(), { name: 'other' }] },
    ...[
      { state: 'new' },
      { digest: null },
      { size: 0 },
      { browser_download_url: 'https://example.invalid/mac.dmg' }
    ].map((patch) => ({ assets: [macAssets()[0], { ...macAssets()[1], ...patch }] }))
  ]) {
    state.tag = { ...releaseFixture('0.4.7', { assets: macAssets() }), ...invalid }
    await reject(policy.require('qonsona', '0.4.7', 'darwin'), 503)
    const calls = state.calls.length
    await reject(policy.require('qonsona', '0.4.7', 'darwin'), 503)
    assert.equal(state.calls.length, calls)
    assert.equal((await policy.require('qonsona', '0.4.6')).source, 'github-latest')
    state.now += POLICY_TTL + 1
  }
  state.tag = releaseFixture('0.4.7', { assets: macAssets() })
  assert.equal((await policy.require('qonsona', '0.4.7', 'darwin')).source, 'github-macos-release')
})

test('Mac cache cannot extend the global authorization window and a later full version supersedes the exception', async () => {
  const { policy, state } = fixture()
  const global = await policy.require('qonsona', '0.4.6')
  state.now += POLICY_TTL / 2
  const [one, two] = await Promise.all([
    policy.get('qonsona', 'darwin'),
    policy.get('qonsona', 'darwin')
  ])
  assert.equal(one.currentVersion, '0.4.7')
  assert.equal(one.validUntil, global.validUntil)
  assert.equal(two.checkedAt, one.checkedAt)
  assert.deepEqual(state.calls, [latest, mac])
  for (const bad of ['0.4.6', '0.4.8', undefined])
    await reject(policy.require('qonsona', bad, 'darwin'), 426)
  for (const other of [undefined, 'win32', 'linux', 'darwin,win32'])
    await reject(policy.require('qonsona', '0.4.7', other), 426)
  state.latest = '0.4.8'
  state.now = global.validUntil
  assert.equal((await policy.require('qonsona', '0.4.8', 'darwin')).source, 'github-latest')
  await reject(policy.require('qonsona', '0.4.7', 'darwin'), 426)
  assert.deepEqual(state.calls, [latest, mac, latest])
})

test('refreshing the global baseline does not refetch the fixed Mac tag or extend a withdrawn release', async () => {
  const { policy, state } = fixture()
  const initial = await policy.require('qonsona', '0.4.7', 'darwin')
  state.tag = { ...state.tag, draft: true }
  for (let i = 1; i < 5; i++) {
    state.now = initial.checkedAt + i * POLICY_TTL
    const current = await policy.require('qonsona', '0.4.7', 'darwin')
    assert.equal(current.checkedAt, state.now)
    assert.equal(current.validUntil - current.checkedAt, POLICY_TTL)
    assert.equal(state.calls.filter((url) => url === mac).length, 1)
  }
  state.now = initial.checkedAt + 600000
  await reject(policy.require('qonsona', '0.4.7', 'darwin'), 503)
  assert.equal(state.calls.filter((url) => url === mac).length, 2)
  assert.equal((await policy.require('qonsona', '0.4.6')).source, 'github-latest')
})

test('expiry during a delayed Mac lookup fails closed', async () => {
  let now = 1
  const policy = new ClientPolicy({
    now: () => now,
    fetch: async (url) => {
      if (url === latest) return Response.json(releaseFixture('0.4.6'))
      now += POLICY_RETRY
      return Response.json(releaseFixture('0.4.7', { assets: macAssets() }))
    }
  })
  await policy.get()
  now += POLICY_TTL - 1
  await reject(policy.get('qonsona', 'darwin'), 503)
})

test('HTTP policy and login bind Mac lane to the header and verify the actual build number', async (t) => {
  const { fetchRelease } = fixture()
  const service = new Service({ policyFetch: fetchRelease, env: { NODE_ENV: 'test' } })
  const server = createApi({ service })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    service.close()
  })
  const base = `http://127.0.0.1:${server.address().port}/v1`
  for (const [platform, version, expected] of [
    [undefined, '0.4.6', 400],
    [undefined, '0.4.7', 426],
    ['darwin', '0.4.7', 400],
    ['darwin', '0.4.6', 426],
    ['win32', '0.4.7', 426]
  ]) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Qon-Version': version,
      ...(platform ? { 'X-Qon-Platform': platform } : {})
    }
    const p = await (await fetch(base + '/client-policy?app=qonsona', { headers })).json()
    assert.equal(p.currentVersion, platform === 'darwin' ? '0.4.7' : '0.4.6')
    const res = await fetch(base + '/auth/login', { method: 'POST', headers, body: '{}' })
    assert.equal(res.status, expected)
  }
})
