import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DictMemo } from '$lib/dict/state.svelte'
import type { PackKind } from '$lib/packs/types'
import { navigateDictionary, openDictionary } from '$lib/dict/open'

const state = vi.hoisted(() => ({
  memo: {} as DictMemo,
  go: vi.fn(),
  checkpoint: vi.fn(),
  remember: vi.fn(),
  packs: {
    active: { id: 'en', kind: 'builtin' as PackKind, source: { languageId: 'lang' } },
    project: {
      lexemes: [{ id: 'one', languageId: 'lang', lemma: 'updated' }],
      phrasebook: [{ id: 'two', languageId: 'lang', text: 'a phrase' }]
    },
    hidden: new Set<string>()
  }
}))
vi.mock('$lib/state/packs.svelte', () => ({ packs: state.packs }))
vi.mock('$lib/state/ui.svelte', () => ({ ui: { go: state.go, checkpoint: state.checkpoint } }))
vi.mock('$lib/dict/state.svelte', () => ({
  dictState: { of: () => state.memo, remember: state.remember }
}))

beforeEach(() => {
  vi.clearAllMocks()
  Object.assign(state.memo, {
    query: 'previous',
    tab: 'grammar',
    selected: null,
    linked: null,
    inflection: true
  })
  Object.assign(state.packs.active, { id: 'en', kind: 'builtin' })
  state.packs.hidden.clear()
})

describe('dictionary navigation', () => {
  it.each([
    ['ja', 'ja-31'],
    ['en', 'lex-31']
  ])(
    'opens the exact %s homograph and saves the source location before changing it',
    (pack, key) => {
      state.packs.active.id = pack
      state.go.mockImplementationOnce(() => expect(state.memo.query).toBe('previous'))
      openDictionary(pack, 'same word', key)
      expect(state.memo).toMatchObject({
        query: 'same word',
        tab: 'words',
        selected: '31',
        linked: { query: 'same word', id: '31' }
      })
    }
  )
  it('uses live Qonlang spelling and resolves saved phrases by their original ID', () => {
    Object.assign(state.packs.active, { id: 'custom', kind: 'qonlang' })
    openDictionary('custom', 'old', 'lexeme-one')
    expect(state.memo).toMatchObject({ query: 'updated', selected: 'one' })
    openDictionary('custom', 'old phrase', 'phrase-two')
    expect(state.memo).toMatchObject({ tab: 'sentences', query: 'a phrase', selected: 'two' })
    state.packs.hidden.add('one')
    openDictionary('custom', 'saved word', 'lexeme-one')
    expect(state.memo).toMatchObject({ tab: 'words', query: 'saved word', selected: null })
  })
  it('searches plain or legacy text and skips duplicate history entries for identical lookups', () => {
    openDictionary('en', '  start  ', 'legacy')
    expect(state.memo).toMatchObject({ query: 'start', tab: 'words', selected: null })
    openDictionary('en', 'start')
    expect(state.go).toHaveBeenLastCalledWith('dictionary', false)
    openDictionary('en', '\n ')
    openDictionary('ja', 'stale pack')
    expect(state.go).toHaveBeenCalledTimes(2)
  })
  it('creates a single checkpoint only when the user opens a different result', () => {
    navigateDictionary(state.memo, { selected: '7' })
    navigateDictionary(state.memo, { selected: '7' })
    expect(state.checkpoint).toHaveBeenCalledTimes(1)
    expect(state.memo.inflection).toBe(false)
  })
})
