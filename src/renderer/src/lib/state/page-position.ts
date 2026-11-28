import { captureCollectionLocation } from '$lib/accounts/collection-location'
import { tick, untrack } from 'svelte'
import { ui } from './ui.svelte'
import { packs } from './packs.svelte'
import { courses } from './courses.svelte'
import { notebook } from './notebook.svelte'
import { media } from './media.svelte'
import { reading } from './reading.svelte'
import { langReading } from './langReading.svelte'
import { dictState } from '$lib/dict/state.svelte'
import type { PagePosition } from './navigation.svelte'

type Restore = (current: () => boolean) => void | Promise<void>

/** Restore view state only. In particular, never recreate a purchase, a quiz or a review run. */
function captureView(): Restore | undefined {
  if (ui.section === 'collection') {
    const restore = captureCollectionLocation()
    return async (current) => {
      await tick()
      if (current()) restore?.()
    }
  }
  const pack = packs.active
  if (!pack) return
  const id = pack.id
  switch (ui.section) {
    case 'dictionary': {
      const { query, tab, selected, char, grammar, grammarLevel, inflection, linked } =
        dictState.of(id)
      const fields = {
        query,
        tab,
        selected,
        char,
        grammar,
        grammarLevel,
        inflection,
        linked: linked ? { ...linked } : null
      }
      return () => {
        Object.assign(dictState.of(id), fields)
      }
    }
    case 'notebook': {
      const fields = { ...notebook.view }
      return async (current) => {
        await notebook.load(id)
        if (current()) Object.assign(notebook.view, fields)
      }
    }
    case 'courses': {
      const view = { ...courses.view }
      if (view.page === 'quiz') return
      return async (current) => {
        await courses.load(id)
        if (current()) courses.view = view
      }
    }
    case 'reading': {
      if (pack.kind === 'qonlang') {
        const lang = packs.project?.languages.find((l) => l.id === pack.source?.languageId)
        if (!lang) return
        const display = packs.study?.display
        const memo = reading.qon(id, {
          showIpa: display?.showIpa ?? true,
          showScript: !!(display?.scriptId ?? lang.scripts[0]?.id)
        })
        const text = memo.text,
          backTo = reading.backTo
        return () => {
          memo.text = text
          reading.backTo = backTo
        }
      }
      if (id === 'ja') {
        const article = reading.openId,
          from = reading.backTo
        return async () => {
          if (!article) {
            reading.close()
            reading.backTo = null
          } else if (reading.openId !== article) await reading.open(article, from, false)
        }
      }
      const article = langReading.code === id ? langReading.memo.openId : null
      const from = langReading.backTo
      return async (current) => {
        await langReading.ensure(id)
        if (!current()) return
        if (!article) langReading.closeArticle()
        else if (langReading.article?.id !== article) await langReading.open(article, from, false)
      }
    }
    case 'media': {
      const view = { ...media.view }
      return async () => {
        if (view.page === 'player' && media.mine.some((item) => item.id === view.id)) {
          if (media.current?.id !== view.id) await media.open(view.id, false)
        } else if (media.view.page !== 'library') media.library()
      }
    }
  }
  return undefined
}

const scrollSelectors = [
  '[data-hit-list]',
  '.panes .list',
  '.panes .detail',
  '.sentences',
  '.table-scroll',
  '.reader .text',
  '.reader .side-list'
]

function captureScroll(main: HTMLElement): (current: () => boolean) => void {
  const top = main.scrollTop
  const inner = scrollSelectors.flatMap((selector) => {
    const el = main.querySelector<HTMLElement>(selector)
    return el && (el.scrollTop || el.scrollLeft)
      ? [{ selector, top: el.scrollTop, left: el.scrollLeft }]
      : []
  })
  return (current) => {
    const apply = (): boolean => {
      main.scrollTop = top
      let complete = Math.abs(main.scrollTop - top) < 1
      for (const entry of inner) {
        const el = main.querySelector<HTMLElement>(entry.selector)
        if (el) {
          el.scrollTop = entry.top
          el.scrollLeft = entry.left
        }
        if (
          !el ||
          Math.abs(el.scrollTop - entry.top) >= 1 ||
          Math.abs(el.scrollLeft - entry.left) >= 1
        )
          complete = false
      }
      return complete
    }
    if (!current() || apply()) return
    // Async dictionary/search results may arrive after the page has mounted.
    const observer = new MutationObserver(() => {
      if (!current() || apply()) stop()
    })
    const input = new AbortController()
    const timeout = window.setTimeout(stop, 3000)
    function stop(): void {
      observer.disconnect()
      input.abort()
      window.clearTimeout(timeout)
    }
    for (const event of ['pointerdown', 'keydown', 'wheel'])
      window.addEventListener(event, stop, { signal: input.signal, capture: true, passive: true })
    observer.observe(main, { childList: true, subtree: true })
  }
}

export function capturePage(main: HTMLElement): PagePosition {
  return untrack(() => {
    const packId = packs.active?.id ?? null,
      section = ui.section
    const restoreView = captureView(),
      restoreScroll = captureScroll(main)
    return {
      packId,
      section,
      async restore(current) {
        if (ui.prefs.activePackId !== packId) {
          await packs.activate(packId, false)
          if (!current()) return
        }
        ui.section = section
        await restoreView?.(current)
        await tick()
        if (current()) restoreScroll(current)
      }
    }
  })
}
