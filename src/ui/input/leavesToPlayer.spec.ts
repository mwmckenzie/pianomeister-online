import { afterEach, describe, expect, it } from 'vitest'

import { effectiveBindings } from '@/core/commands/shortcutBindings'

import { keyCapture } from './keyCapture'
import { leavesToPlayer } from './leavesToPlayer'

const BINDINGS = effectiveBindings({})

function picker(html: string): { root: HTMLElement; target: HTMLElement } {
  const dialog = document.createElement('div')
  dialog.innerHTML = `<div role="dialog" data-state="open"><div id="root">${html}</div></div>`
  document.body.append(dialog)
  const root = dialog.querySelector<HTMLElement>('#root')!
  return { root, target: (root.firstElementChild ?? root) as HTMLElement }
}

function press(from: { root: HTMLElement; target: HTMLElement }, key: string, code: string) {
  let result: boolean | null = null
  const listener = (event: KeyboardEvent) => (result = leavesToPlayer(event, BINDINGS, from.root))
  window.addEventListener('keydown', listener)
  from.target.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }))
  window.removeEventListener('keydown', listener)
  return result
}

afterEach(() => {
  document.body.innerHTML = ''
  keyCapture.value = false
})

describe('leavesToPlayer', () => {
  it('hands on keys the picker has no use for, never its own', () => {
    const list = picker('<ul tabindex="0"></ul>')
    expect(press(list, 'b', 'KeyB')).toBe(true)
    expect(press(list, ' ', 'Space')).toBe(true)
    expect(press(list, 'ArrowLeft', 'ArrowLeft')).toBe(false)
    expect(press(list, ']', 'BracketRight')).toBe(false)
    expect(press(list, '/', 'Slash')).toBe(false)
    expect(press(list, 'Escape', 'Escape')).toBe(false)
  })

  it('leaves text to a field, and Space and Enter to a button', () => {
    expect(press(picker('<input type="search">'), 'b', 'KeyB')).toBe(false)
    document.body.innerHTML = ''
    const button = picker('<button>Load</button>')
    expect(press(button, ' ', 'Space')).toBe(false)
    expect(press(button, 'b', 'KeyB')).toBe(true)
  })

  it('stands aside while a key is recorded or something is open over the picker', () => {
    const list = picker('<ul tabindex="0"></ul>')
    keyCapture.value = true
    expect(press(list, 'b', 'KeyB')).toBe(false)
    keyCapture.value = false
    const menu = document.createElement('div')
    menu.setAttribute('role', 'dialog')
    menu.dataset.state = 'open'
    document.body.append(menu)
    expect(press(list, 'b', 'KeyB')).toBe(false)
  })
})
