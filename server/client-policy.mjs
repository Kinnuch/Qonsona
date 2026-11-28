/* eslint @typescript-eslint/explicit-function-return-type: "off" -- Plain Node server module. */
import { ApiError, fail } from './domain.mjs'

export const POLICY_TTL = 120000
export const POLICY_TIMEOUT = 4000
export const POLICY_RETRY = 10000
const MAX_RELEASE_BYTES = 512000
const VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/
const REPO = 'Kinnuch/Qonsona'
const ENDPOINT = `https://api.github.com/repos/${REPO}/releases/latest`
const MAC_BASE = '0.4.6'
const MAC_VERSION = '0.4.7'
const MAC_TAG_TTL = 10 * 60 * 1000
const MAC_ENDPOINT = `https://api.github.com/repos/${REPO}/releases/tags/v${MAC_VERSION}`
const freshCache = () => ({ cached: null, pending: null, retryAt: 0, failures: 0 })

function macInstallersPublished(release) {
  if (!Array.isArray(release.assets) || release.assets.length !== 2) return false
  return ['x64', 'arm64'].every((arch) => {
    const name = `Qonsona-${MAC_VERSION}-mac-${arch}.dmg`
    return release.assets.some(
      (asset) =>
        asset?.name === name &&
        asset.state === 'uploaded' &&
        Number.isSafeInteger(asset.size) &&
        asset.size > 0 &&
        typeof asset.digest === 'string' &&
        /^sha256:[a-f0-9]{64}$/.test(asset.digest) &&
        asset.browser_download_url ===
          `https://github.com/${REPO}/releases/download/v${MAC_VERSION}/${name}`
    )
  })
}

async function releaseJson(response, endpoint) {
  if (response.status !== 200 || response.redirected) throw new Error('Release unavailable')
  if (response.url && response.url !== endpoint) throw new Error('Unexpected release origin')
  const declared = response.headers?.get('content-length')
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_RELEASE_BYTES))
    throw new Error('Release metadata too large')
  let bytes
  if (response.body?.getReader) {
    const reader = response.body.getReader()
    const chunks = []
    let length = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        length += value.byteLength
        if (length > MAX_RELEASE_BYTES) throw new Error('Release metadata too large')
        chunks.push(Buffer.from(value))
      }
      bytes = Buffer.concat(chunks)
    } finally {
      await reader.cancel().catch(() => {})
    }
  } else {
    bytes = Buffer.from(await response.text())
    if (bytes.byteLength > MAX_RELEASE_BYTES) throw new Error('Release metadata too large')
  }
  const release = JSON.parse(bytes.toString('utf8'))
  const tag = typeof release?.tag_name === 'string' ? release.tag_name : ''
  const version = tag.startsWith('v') ? tag.slice(1) : ''
  if (
    !VERSION.test(version) ||
    release.draft !== false ||
    release.prerelease !== false ||
    !Number.isSafeInteger(release.id) ||
    release.id <= 0 ||
    typeof release.published_at !== 'string' ||
    !Number.isFinite(Date.parse(release.published_at)) ||
    release.html_url !== `https://github.com/${REPO}/releases/tag/${tag}`
  )
    throw new Error('Invalid formal release metadata')
  if (endpoint === MAC_ENDPOINT && (version !== MAC_VERSION || !macInstallersPublished(release)))
    throw new Error('Mac release or installers unavailable')
  return { version, releaseUrl: release.html_url }
}

/** Short-lived authoritative latest-version policy, shared across concurrent requests. */
export class ClientPolicy {
  constructor({ now = Date.now, fetch = globalThis.fetch, env = process.env } = {}) {
    this.now = now
    this.fetch = fetch
    this.globalRelease = freshCache()
    this.macRelease = freshCache()
    this.override = env.NODE_ENV !== 'production' ? env.QON_TEST_CLIENT_VERSION : null
    if (this.override && !VERSION.test(this.override))
      throw new Error('Invalid QON_TEST_CLIENT_VERSION')
  }
  async get(app = 'qonsona', platform) {
    if (!['qonsona', 'qonlang'].includes(app)) fail('INVALID_APP')
    const now = this.now()
    if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(now + POLICY_TTL))
      fail('CLIENT_POLICY_UNAVAILABLE', 503)
    if (app === 'qonlang')
      return Object.freeze({
        app,
        mode: 'legacy-auth-only',
        currentVersion: null,
        source: 'legacy-account-compatibility',
        checkedAt: now,
        serverTime: now,
        validUntil: now + POLICY_TTL,
        releaseUrl: 'https://github.com/Kinnuch/Qonlang/releases/latest'
      })
    if (this.override)
      return Object.freeze({
        app,
        mode: 'exact-latest',
        currentVersion: this.override,
        source: 'test-override',
        checkedAt: now,
        serverTime: now,
        validUntil: now + POLICY_TTL,
        releaseUrl: `https://github.com/${REPO}/releases/tag/v${this.override}`
      })
    const global = await this.getRelease(this.globalRelease, ENDPOINT)
    if (platform !== 'darwin' || global.currentVersion !== MAC_BASE) return global
    const mac = await this.getRelease(this.macRelease, MAC_ENDPOINT)
    // Both the global baseline and the independently published Mac release must still be fresh.
    return this.view({
      ...mac,
      checkedAt: Math.max(global.checkedAt, mac.checkedAt),
      validUntil: Math.min(global.validUntil, mac.validUntil)
    })
  }
  async getRelease(cache, endpoint) {
    const now = this.now()
    if (cache.cached && now >= cache.cached.checkedAt && now < cache.cached.validUntil)
      return this.view(cache.cached)
    if (cache.pending) return this.view(await cache.pending)
    if (now < cache.retryAt) fail('CLIENT_POLICY_UNAVAILABLE', 503)
    cache.pending = this.refresh(cache, endpoint)
    try {
      return this.view(await cache.pending)
    } finally {
      cache.pending = null
    }
  }
  view(policy) {
    const serverTime = this.now()
    if (
      !Number.isSafeInteger(serverTime) ||
      serverTime < policy.checkedAt ||
      serverTime >= policy.validUntil
    )
      fail('CLIENT_POLICY_UNAVAILABLE', 503)
    return Object.freeze({ ...policy, serverTime })
  }
  async refresh(cache, endpoint) {
    const controller = new AbortController()
    let timer
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort()
          reject(new Error('Release lookup timeout'))
        }, POLICY_TIMEOUT)
      })
      const metadata = await Promise.race([
        Promise.resolve()
          .then(() =>
            this.fetch(endpoint, {
              redirect: 'error',
              signal: controller.signal,
              headers: {
                Accept: 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
                'User-Agent': 'qon-account-client-policy'
              }
            })
          )
          .then((response) => releaseJson(response, endpoint)),
        timeout
      ])
      const checkedAt = this.now()
      const validUntil = checkedAt + (endpoint === MAC_ENDPOINT ? MAC_TAG_TTL : POLICY_TTL)
      if (!Number.isSafeInteger(checkedAt) || !Number.isSafeInteger(validUntil))
        throw new Error('Invalid policy clock')
      cache.cached = Object.freeze({
        app: 'qonsona',
        mode: 'exact-latest',
        currentVersion: metadata.version,
        source: endpoint === MAC_ENDPOINT ? 'github-macos-release' : 'github-latest',
        checkedAt,
        validUntil,
        releaseUrl: metadata.releaseUrl
      })
      cache.retryAt = 0
      cache.failures = 0
      return cache.cached
    } catch {
      // Expired successes cannot authorize any operation while GitHub is unavailable.
      cache.cached = null
      cache.failures++
      cache.retryAt =
        this.now() + Math.min(POLICY_TTL, POLICY_RETRY * 2 ** Math.min(cache.failures - 1, 4))
      fail('CLIENT_POLICY_UNAVAILABLE', 503)
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
  }
  async require(app, clientVersion, platform) {
    const policy = await this.get(app, platform)
    if (policy.mode === 'exact-latest' && clientVersion !== policy.currentVersion) {
      const error = new ApiError('CLIENT_UPDATE_REQUIRED', 426)
      error.currentVersion = policy.currentVersion
      error.releaseUrl = policy.releaseUrl
      throw error
    }
    return policy
  }
}
