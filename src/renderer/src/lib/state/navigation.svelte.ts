import type { ModuleId } from '$lib/packs/types'

export interface PagePosition {
  packId: string | null
  section: ModuleId
  restore: (current: () => boolean) => Promise<void>
}

/** 只在本次启动中保存可浏览的位置，永不存放待执行的交易、答题或登录回调。 */
class Navigation {
  #entries = $state.raw<PagePosition[]>([])
  #generation = 0
  #capture: (() => PagePosition) | null = null
  #section: (() => ModuleId) | null = null

  canGoBack = $derived(this.#entries.length > 0)

  attach(section: () => ModuleId, capture: () => PagePosition): () => void {
    this.#capture = capture
    this.#section = section
    return () => {
      this.#capture = null
      this.#section = null
      this.#entries = []
      this.#generation++
    }
  }

  remember(section?: ModuleId): void {
    if (!this.#capture || (section && section !== this.#section?.())) return
    this.#generation++
    const position = this.#capture()
    this.#entries = [...this.#entries.slice(-49), position]
  }

  async back(available: (position: PagePosition) => boolean): Promise<void> {
    let index = this.#entries.length - 1
    while (index >= 0 && !available(this.#entries[index])) index--
    const position = this.#entries[index]
    this.#entries = this.#entries.slice(0, Math.max(0, index))
    const generation = ++this.#generation
    if (position) await position.restore(() => this.#generation === generation)
  }
}

export const navigation = new Navigation()
