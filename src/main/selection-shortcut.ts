import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { promisify } from 'node:util'
import windowsSelection from './selection-windows.ps1?raw'

const run = promisify(execFile)
const accelerator = 'CommandOrControl+B'
const selectionLimit = 256

/** 只接收本次选择的单词或短语，保留重音符与复杂文字。 */
export function selectionQuery(raw: string): string {
  const text = raw.trim().replace(/\s+/gu, ' ')
  return text && text.length <= selectionLimit && !/[\p{Cc}]/u.test(text) ? text : ''
}

type ShortcutFailure = 'permission' | 'reader-error'
type ShortcutStatus = 'received' | 'found' | 'no-selection' | ShortcutFailure

export class SelectionReadError extends Error {
  constructor(readonly reason: ShortcutFailure) {
    super(reason)
  }
}

interface MacReader {
  readSelection(): Promise<{
    status: 'ok' | 'no-selection' | 'permission-denied' | 'focus-changed' | 'unavailable'
    text?: string
  }>
}

export async function readMacSelection(reader: MacReader): Promise<string> {
  const result = await reader.readSelection()
  switch (result.status) {
    case 'ok':
      return selectionQuery(result.text ?? '')
    case 'focus-changed':
    case 'no-selection':
      return ''
    case 'permission-denied':
      throw new SelectionReadError('permission')
    default:
      throw new SelectionReadError('reader-error')
  }
}

export async function readSelectedText(
  platform: NodeJS.Platform,
  macHelper: string,
  primarySelection: () => string
): Promise<string> {
  // Linux PRIMARY 独立于普通复制剪贴板。
  if (platform === 'linux') return selectionQuery(primarySelection())
  if (platform === 'darwin') {
    const reader = createRequire(macHelper)(macHelper) as MacReader
    return readMacSelection(reader)
  }
  if (platform !== 'win32') return ''
  const command = join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe'
  )
  const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', windowsSelection]
  const { stdout } = await run(command, args, {
    windowsHide: true,
    encoding: 'utf8',
    timeout: 4000,
    maxBuffer: 8192
  })
  return selectionQuery(stdout)
}

interface KeyBinding {
  register(accelerator: string, callback: () => void): boolean
  unregister(accelerator: string): void
}

export class SelectionShortcut {
  registered = false
  lastResult?: ShortcutStatus
  private generation = 0
  private reading = false

  constructor(
    private binding: KeyBinding,
    private read: () => Promise<string>,
    private open: (query: string) => void
  ) {}

  configure(enable: boolean): void {
    if (enable === this.registered) return
    this.generation++
    this.lastResult = undefined
    if (enable) {
      try {
        this.registered = this.binding.register(accelerator, () => void this.capture())
      } catch {
        this.registered = false
      }
    } else {
      this.binding.unregister(accelerator)
      this.registered = false
    }
  }

  private async capture(): Promise<void> {
    if (this.reading || !this.registered) return
    const generation = this.generation
    this.reading = true
    this.lastResult = 'received'
    try {
      const query = await this.read()
      if (generation !== this.generation) return
      if (query) this.open(query)
      this.lastResult = query ? 'found' : 'no-selection'
    } catch (error) {
      if (generation === this.generation)
        this.lastResult = error instanceof SelectionReadError ? error.reason : 'reader-error'
    } finally {
      this.reading = false
    }
  }
}
