import { execFile } from 'node:child_process'
import { join } from 'node:path'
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

export async function readSelectedText(
  platform: NodeJS.Platform,
  macHelper: string,
  primarySelection: () => string
): Promise<string> {
  // Linux PRIMARY 独立于普通复制剪贴板。
  if (platform === 'linux') return selectionQuery(primarySelection())
  if (platform !== 'win32' && platform !== 'darwin') return ''
  const isWindows = platform === 'win32'
  const command = isWindows
    ? join(
        process.env.SystemRoot || 'C:\\Windows',
        'System32',
        'WindowsPowerShell',
        'v1.0',
        'powershell.exe'
      )
    : macHelper
  const args = isWindows
    ? ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', windowsSelection]
    : []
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
    try {
      const query = await this.read()
      if (query && generation === this.generation) this.open(query)
    } catch {
      // 某些网页控件或桌面环境不公开所选文本。不要搜索上一次复制的内容。
    } finally {
      this.reading = false
    }
  }
}
