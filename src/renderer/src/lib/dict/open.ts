import { langModule } from '$shared/lang/registry'
import { jaEntryId, lexEntryId, qonItem } from '$lib/notebook/cards'
import { learnable } from '$lib/packs/qonlang/levels'
import { packs } from '$lib/state/packs.svelte'
import { ui } from '$lib/state/ui.svelte'
import { dictState, type DictMemo } from './state.svelte'

type Location = Pick<
  DictMemo,
  'query' | 'tab' | 'selected' | 'char' | 'grammar' | 'grammarLevel' | 'inflection'
>

/** Record deliberate dictionary navigation, not search-as-you-type or async results. */
export function navigateDictionary(memo: DictMemo, next: Partial<Location>): void {
  if (!(Object.keys(next) as (keyof Location)[]).some((key) => memo[key] !== next[key])) return
  ui.checkpoint('dictionary')
  if ('selected' in next && next.selected !== memo.selected) memo.inflection = false
  if ('selected' in next || 'query' in next) memo.linked = null
  Object.assign(memo, next)
}

/** Open a saved entry when available, otherwise search the card's visible text. */
export function openDictionary(packId: string, text: string, cardKey?: string): void {
  const pack = packs.active
  let query = text.trim()
  if (!query || !pack || pack.id !== packId) return
  let id: string | null = null
  let tab: 'words' | 'sentences' = 'words'
  if (cardKey) {
    const numeric =
      packId === 'ja' ? jaEntryId(cardKey) : langModule(packId) ? lexEntryId(cardKey) : null
    if (numeric !== null && Number.isSafeInteger(numeric) && numeric > 0) id = String(numeric)
    if (pack.kind === 'qonlang' && packs.project) {
      const item = qonItem(packs.project, cardKey)
      const current = item?.lexeme ?? item?.phrase
      if (
        current &&
        current.languageId === pack.source?.languageId &&
        !packs.hidden.has(current.id)
      ) {
        if (item?.lexeme && learnable(item.lexeme)) {
          id = item.lexeme.id
          query = item.lexeme.lemma
        } else if (item?.phrase) {
          id = item.phrase.id
          query = item.phrase.text
          tab = 'sentences'
        }
      }
    }
  }
  const memo = dictState.of(packId)
  const same = memo.tab === tab && memo.query === query && (!id || memo.selected === id)
  ui.go('dictionary', !same)
  if (!same || id) {
    memo.selected = id
    memo.linked = id ? { query, id } : null
    memo.inflection = false
  }
  memo.tab = tab
  memo.query = query
  dictState.remember(packId, query)
}
