import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PagePosition } from '../src/renderer/src/lib/state/navigation.svelte'
import type { ModuleId } from '../src/renderer/src/lib/packs/types'

let nav: typeof import('../src/renderer/src/lib/state/navigation.svelte').navigation
let release: () => void
let section: ModuleId, pack: string, page: string
let blocker: Promise<void> | null = null
const restored: string[] = []
function capture(): PagePosition {
  const saved = page
  return {
    packId: pack,
    section,
    async restore(current) {
      if (blocker) await blocker
      if (current()) restored.push(saved)
    }
  }
}
beforeAll(async () => {
  const identity = <T>(value: T): T => value
  vi.stubGlobal('$state', Object.assign(identity, { raw: identity }))
  vi.stubGlobal('$derived', identity)
  nav = (await import('../src/renderer/src/lib/state/navigation.svelte')).navigation
})
beforeEach(() => {
  section = 'home'
  pack = 'en'
  page = 'home'
  restored.length = 0
  blocker = null
  release = nav.attach(() => section, capture)
})
afterEach(() => release())
describe('previous page history', () => {
  it('returns through repeated dictionary views in order and skips removed language packs', async () => {
    nav.remember()
    section = 'dictionary'
    page = 'old results'
    nav.remember('dictionary')
    pack = 'removed'
    page = 'obsolete pack'
    nav.remember('dictionary')
    const available = (p: PagePosition): boolean => p.packId !== 'removed'
    await nav.back(available)
    await nav.back(available)
    await nav.back(available)
    expect(restored).toEqual(['old results', 'home'])
  })
  it('does not capture a background module load or duplicate a restored page', async () => {
    nav.remember('courses')
    await nav.back(() => true)
    expect(restored).toEqual([])
  })
  it('a newer user navigation wins against a delayed restore', async () => {
    nav.remember()
    let finish!: () => void
    blocker = new Promise((resolve) => (finish = resolve))
    const pending = nav.back(() => true)
    page = 'newer destination'
    nav.remember()
    finish()
    await pending
    expect(restored).toEqual([])
  })
})
