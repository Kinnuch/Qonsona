import { describe, expect, it, vi } from 'vitest'
import { readMacSelection, SelectionShortcut, selectionQuery } from '../src/main/selection-shortcut'

describe('global dictionary selection', () => {
  it('distinguishes a received Mac key, missing accessibility permission, and an empty selection', async () => {
    let trigger = (): void => {}
    const reader = { readSelection: vi.fn() }
    const open = vi.fn()
    const shortcut = new SelectionShortcut(
      {
        register: (_key, cb) => {
          trigger = cb
          return true
        },
        unregister: () => {}
      },
      () => readMacSelection(reader),
      open
    )
    shortcut.configure(true)
    for (const [status, expected] of [
      ['permission-denied', 'permission'],
      ['unavailable', 'reader-error'],
      ['focus-changed', 'no-selection'],
      ['no-selection', 'no-selection'],
      ['ok', 'found']
    ] as const) {
      reader.readSelection.mockResolvedValueOnce({ status, text: ' café ' })
      trigger()
      expect(shortcut.lastResult).toBe('received')
      await vi.waitFor(() => expect(shortcut.lastResult).toBe(expected))
    }
    expect(open).toHaveBeenCalledExactlyOnceWith('café')
  })
  it('preserves word spelling while rejecting oversized or control-filled selections', () => {
    expect(selectionQuery('  māthair\n  mhath  ')).toBe('māthair mhath')
    expect(selectionQuery(' الْقِرَاءَة ')).toBe('الْقِرَاءَة')
    expect(selectionQuery('   ')).toBe('')
    expect(selectionQuery('x'.repeat(257))).toBe('')
    expect(selectionQuery('a\0b')).toBe('')
  })

  it('reads once per gesture, and drops a late result when disabled and re-enabled', async () => {
    let trigger = (): void => {}
    const binding = {
      register: vi.fn((_key: string, cb: () => void) => {
        trigger = cb
        return true
      }),
      unregister: vi.fn()
    }
    let finish!: (value: string) => void
    const read = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve
        })
    )
    const open = vi.fn()
    const shortcut = new SelectionShortcut(binding, read, open)
    shortcut.configure(true)
    shortcut.configure(true)
    expect(binding.register).toHaveBeenCalledTimes(1)
    expect(read).not.toHaveBeenCalled()
    trigger()
    trigger()
    expect(read).toHaveBeenCalledTimes(1)
    shortcut.configure(false)
    shortcut.configure(true)
    finish('stale')
    await Promise.resolve()
    expect(open).not.toHaveBeenCalled()
    trigger()
    finish('東京')
    await Promise.resolve()
    expect(open).toHaveBeenCalledExactlyOnceWith('東京')
  })

  it('reports refused registrations and retries when requested', () => {
    const binding = {
      register: vi.fn().mockReturnValueOnce(false).mockReturnValue(true),
      unregister: vi.fn()
    }
    const shortcut = new SelectionShortcut(binding, vi.fn(), vi.fn())
    shortcut.configure(true)
    expect(shortcut.registered).toBe(false)
    shortcut.configure(false)
    expect(binding.unregister).not.toHaveBeenCalled()
    shortcut.configure(true)
    expect(shortcut.registered).toBe(true)
    expect(binding.register).toHaveBeenLastCalledWith('CommandOrControl+B', expect.any(Function))
  })
})
