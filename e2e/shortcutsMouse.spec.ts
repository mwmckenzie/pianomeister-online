import { type Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { openSidebarSection, sideButton, watchErrors } from './support'

// Mouse shortcuts and recording (fix/m7-5-mouse-shortcuts): brief decisions 80, 83 and 84.

const row = (page: Page, id: string) => page.getByTestId(`shortcut-${id}`)
const keysOf = (page: Page, id: string) => row(page, id).getByTestId('shortcut-key')
const path = (page: Page) => new URL(page.url()).hash

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
}

async function openShortcutsTab(page: Page): Promise<void> {
  await page.getByTestId('menu-settings').click()
  await page.getByTestId('tab-shortcuts').click()
  await expect(row(page, 'playPause')).toBeVisible()
}

async function closeSettings(page: Page): Promise<void> {
  await page.getByTestId('close-settings').click()
  await expect(page.getByTestId('settings-window')).toBeHidden()
}

/** Starts recording a command's first key (or its "+"), the pointer over the chip. */
async function startRecording(page: Page, id: string): Promise<void> {
  const r = row(page, id)
  if ((await keysOf(page, id).count()) > 0) await keysOf(page, id).first().click()
  else await r.getByTestId('shortcut-add').click()
  await expect(r.getByTestId('shortcut-recording')).toBeFocused()
}

/** The pointer over the highway, clear of the HUD. */
async function overPlayfield(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.getByTestId('stage').boundingBox()
  if (box === null) throw new Error('no stage')
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(at.x, at.y)
  return at
}

/** Counts the context menus the browser would open. */
async function watchMenus(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const w = window as unknown as { menus: number }
    w.menus = 0
    // After every other listener.
    window.addEventListener('contextmenu', (e) => {
      if (!e.defaultPrevented) w.menus++
    })
  })
  return () => page.evaluate(() => (window as unknown as { menus: number }).menus)
}

/** How far the Shortcuts tab has scrolled. */
const scrolled = (page: Page) =>
  row(page, 'tempoUp').evaluate((el) => {
    let sum = 0
    for (let e: Element | null = el; e !== null; e = e.parentElement) sum += e.scrollTop
    return sum
  })

test('@shortcuts recording takes every input, and nothing else happens', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('./#/library')
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  await openPlayer(page)
  await openShortcutsTab(page)
  const menus = await watchMenus(page)
  const before = await scrolled(page)

  // The wheel is bound, and the rest of its turn doesn't scroll either.
  await startRecording(page, 'tempoUp')
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 100)
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('Wheel down')
  // Two frames: a scroll would have shown by now.
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
  expect(await scrolled(page)).toBe(before)

  // Back is bound and doesn't leave the page.
  await startRecording(page, 'tempoUp')
  await sideButton(page, 'back')
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('Mouse Back')
  await expect(page.getByTestId('settings-window')).toBeVisible()
  expect(path(page)).toBe('#/')

  // A right click opens no menu; a left click elsewhere presses nothing there.
  await startRecording(page, 'tempoUp')
  await page.mouse.click(640, 300, { button: 'right' })
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('Right click')
  expect(await menus()).toBe(0)
  await startRecording(page, 'tempoUp')
  await page.getByTestId('tab-practice').click()
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('Left click')
  await expect(page.getByTestId('tab-shortcuts')).toHaveAttribute('aria-selected', 'true')

  // Tab doesn't move focus (it's refused), and Space and the arrows are only recorded.
  await startRecording(page, 'tempoUp')
  await page.keyboard.press('Tab')
  await expect(row(page, 'tempoUp').getByTestId('shortcut-message')).toHaveText('Tab moves focus')
  await startRecording(page, 'tempoUp')
  await page.keyboard.press('Shift+Space')
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('Shift+Space')
  await expect(page.getByTestId('shortcut-recording')).toHaveCount(0)
  await startRecording(page, 'tempoUp')
  await page.keyboard.press('ArrowDown')
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('↓')
  expect(await scrolled(page)).toBe(before)
  expect(errors).toEqual([])
})

test('@shortcuts Cancel and Esc end a recording and change nothing', async ({ page }) => {
  await openPlayer(page)
  await openShortcutsTab(page)
  const recording = page.getByTestId('shortcut-recording')
  await startRecording(page, 'stop')
  await page.getByTestId('shortcut-cancel-recording').click()
  await expect(recording).toHaveCount(0)
  await expect(keysOf(page, 'stop')).toHaveText(['Home'])
  await startRecording(page, 'stop')
  await page.keyboard.press('Escape')
  await expect(recording).toHaveCount(0)
  await expect(page.getByTestId('settings-window')).toBeVisible()
  await expect(keysOf(page, 'stop')).toHaveText(['Home'])
  // The page has its input back.
  await page.mouse.wheel(0, 200)
  await expect.poll(() => scrolled(page)).toBeGreaterThan(0)
})

test('@shortcuts the wheel and clicks are refused for commands without a playfield', async ({
  page,
}) => {
  await openPlayer(page)
  await openShortcutsTab(page)
  const message = row(page, 'listNext').getByTestId('shortcut-message')
  await startRecording(page, 'listNext')
  await page.mouse.wheel(0, -100)
  await expect(message).toHaveText('Wheel up works over the playfield only: not for this command')
  await startRecording(page, 'listNext')
  await page.mouse.click(640, 300, { button: 'middle' })
  await expect(message).toHaveText(
    'Middle click works over the playfield only: not for this command',
  )
  await expect(keysOf(page, 'listNext')).toHaveText(['↓'])
  // A side button works anywhere.
  await startRecording(page, 'listNext')
  await sideButton(page, 'forward')
  await expect(keysOf(page, 'listNext')).toHaveText(['Mouse Forward'])
})

test('@shortcuts the wheel changes the tempo over the playfield, one step per notch; a panel scrolls', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openShortcutsTab(page)
  for (const [id, y] of [
    ['tempoUp', -100],
    ['tempoDown', 100],
  ] as const) {
    await startRecording(page, id)
    await page.mouse.wheel(0, y)
    await expect(page.getByTestId('shortcut-recording')).toHaveCount(0)
  }
  await startRecording(page, 'nextBar')
  await page.keyboard.down('Shift')
  await page.mouse.wheel(0, 100)
  await page.keyboard.up('Shift')
  await expect(keysOf(page, 'nextBar')).toHaveText(['Shift + Wheel down'])
  await expect(keysOf(page, 'tempoUp').first()).toHaveText('Wheel up')

  // Stored: it works after a reload.
  await page.reload()
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  const tempo = page.getByTestId('hud-tempo-percent')
  await overPlayfield(page)
  await page.mouse.wheel(0, -100)
  await expect(tempo).toHaveText('105%')
  await page.mouse.wheel(0, 100)
  await page.mouse.wheel(0, 100)
  await expect(tempo).toHaveText('95%')
  // A notch sent as four small events is one step. (Playwright's wheel reports whole notches only.)
  await page.getByTestId('stage').evaluate((el) => {
    for (let i = 0; i < 4; i++) {
      const init = { deltaY: -25, wheelDeltaY: 30, bubbles: true, cancelable: true }
      el.dispatchEvent(new WheelEvent('wheel', init))
    }
  })
  await expect(tempo).toHaveText('100%')
  await page.keyboard.down('Shift')
  await page.mouse.wheel(0, 100)
  await page.keyboard.up('Shift')
  await expect(page.getByTestId('hud-bar')).toHaveText('2')
  await expect(tempo).toHaveText('100%')

  // Over the playfield panel the same wheel scrolls the panel.
  await openSidebarSection(page, 'camera')
  const panel = page.getByTestId('playfield-sidebar')
  await panel.hover()
  await page.mouse.wheel(0, 300)
  await expect
    .poll(() =>
      panel.evaluate((el) =>
        Math.max(...[el, ...el.querySelectorAll('*')].map((e) => e.scrollTop)),
      ),
    )
    .toBeGreaterThan(0)
  await expect(tempo).toHaveText('100%')
  expect(errors).toEqual([])
})

test('@shortcuts bound side buttons do their command on every page and never navigate; unbound they do', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await page.goto('./#/stats')
  await expect(page.getByRole('heading', { name: /^Stats/ })).toBeVisible()
  await page.goto('./#/library')
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  await openPlayer(page)
  await openShortcutsTab(page)
  await startRecording(page, 'nextBar')
  await sideButton(page, 'back')
  await expect(keysOf(page, 'nextBar')).toHaveText(['Mouse Back'])
  await closeSettings(page)
  await sideButton(page, 'back')
  await expect(page.getByTestId('hud-bar')).toHaveText('2')
  // Over a menu button or a focused control too.
  await page.getByTestId('play-pause').focus()
  await sideButton(page, 'back')
  await expect(page.getByTestId('hud-bar')).toHaveText('3')
  expect(path(page)).toBe('#/')

  // In the library that command has nothing to do; the page still stays.
  await page.getByTestId('menu-library').click()
  await expect(page.getByTestId('song-row').first()).toBeVisible()
  await sideButton(page, 'back')
  // An Everywhere command after it: by then a navigation would have happened.
  await page.keyboard.press('?')
  await expect(page.getByTestId('shortcuts-sheet')).toBeVisible()
  expect(path(page)).toContain('#/library')

  // Reset: Back is the browser's again.
  await page.getByTestId('sheet-change').click()
  await row(page, 'nextBar').getByTestId('shortcut-reset').click()
  await expect(keysOf(page, 'nextBar')).toHaveText(['→'])
  await closeSettings(page)
  await sideButton(page, 'back')
  await expect.poll(() => path(page)).toContain('#/library')
  expect(errors).toEqual([])
})

test('@shortcuts left, middle and right click act over the playfield, not over panels or the HUD', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openShortcutsTab(page)
  for (const [id, button] of [
    ['nextBar', 'left'],
    ['tempoUp', 'middle'],
    ['tempoDown', 'right'],
  ] as const) {
    await startRecording(page, id)
    await page.mouse.click(640, 300, { button })
    await expect(page.getByTestId('shortcut-recording')).toHaveCount(0)
  }
  await closeSettings(page)
  const menus = await watchMenus(page)
  const tempo = page.getByTestId('hud-tempo-percent')
  const bar = page.getByTestId('hud-bar')
  const at = await overPlayfield(page)
  await page.mouse.click(at.x, at.y)
  await expect(bar).toHaveText('2')
  await page.mouse.click(at.x, at.y, { button: 'middle' })
  await expect(tempo).toHaveText('105%')
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await expect(tempo).toHaveText('100%')
  expect(await menus()).toBe(0)

  // Over the panel they do nothing, and a right click has its menu.
  await openSidebarSection(page, 'camera')
  const header = page.getByTestId('playfield-sidebar').getByTestId('sidebar-tab-stage')
  await header.click()
  await header.click({ button: 'middle' })
  await header.click({ button: 'right' })
  expect(await menus()).toBe(1)
  await expect(tempo).toHaveText('100%')
  await expect(bar).toHaveText('2')
  expect(errors).toEqual([])
})

test('@shortcuts a bound right click that opens a page, or whose Shift is let go first, shows no menu', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const right = (shift: boolean) => [
      { kind: 'mouse', input: 'right', ctrl: false, alt: false, shift, meta: false },
    ]
    const stored = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
    stored.shortcuts = { openSettings: right(false), tempoDown: right(true) }
    localStorage.setItem('pianomeister.settings', JSON.stringify(stored))
  })
  await openPlayer(page)
  const menus = await watchMenus(page)
  const at = await overPlayfield(page)
  await page.mouse.move(at.x, at.y)
  await page.keyboard.down('Shift')
  await page.mouse.down({ button: 'right' })
  await page.keyboard.up('Shift')
  await page.mouse.up({ button: 'right' })
  await expect(page.getByTestId('hud-tempo-percent')).toHaveText('95%')
  expect(await menus()).toBe(0)

  // The menu comes with the release, over the page the press opened.
  await page.mouse.down({ button: 'right' })
  await expect(page.getByTestId('settings-window')).toBeVisible()
  await page.mouse.up({ button: 'right' })
  expect(await menus()).toBe(0)
  // A right click of its own there has its menu.
  await page.mouse.click(at.x, at.y, { button: 'right' })
  await expect.poll(menus).toBe(1)
})

test('@shortcuts on the player a bound key wins over the focused control', async ({ page }) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 30_000 })
  await openSidebarSection(page, 'camera')
  const bar = page.getByTestId('hud-bar')
  const slider = page.getByTestId('playfield-sidebar').getByRole('slider').first()
  await slider.focus()
  const value = await slider.getAttribute('aria-valuenow')
  await page.keyboard.press('ArrowRight')
  await expect(bar).toHaveText('2')
  await expect(slider).toHaveAttribute('aria-valuenow', value ?? '')
  // The slider keeps ↑/↓.
  await page.keyboard.press('ArrowUp')
  await expect(slider).not.toHaveAttribute('aria-valuenow', value ?? '')
  await expect(bar).toHaveText('2')

  // The panel's tabs: ←/→ are the song's, ↑/↓ choose the tab.
  await page.getByTestId('sidebar-tab-stage').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(bar).toHaveText('1')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByTestId('sidebar-tab-look')).toBeFocused()

  // A section header: Space plays, Enter opens it.
  const header = page.locator('[data-testid^="accordion-"]').first()
  await header.focus()
  const state = (await header.getAttribute('data-state')) ?? ''
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('paused')
  await expect(header).toHaveAttribute('data-state', state)
  await page.keyboard.press('Enter')
  await expect(header).not.toHaveAttribute('data-state', state)
  expect(errors).toEqual([])
})

test('@shortcuts text fields keep bound keys', async ({ page }) => {
  await openPlayer(page)
  await page.keyboard.press('c')
  const field = page.locator('[data-docked-panel] input').first()
  await field.focus()
  const bar = await page.getByTestId('hud-bar').textContent()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('0')
  await expect(field).toHaveValue(/0/)
  await expect(page.getByTestId('hud-bar')).toHaveText(bar ?? '')
})

test('@shortcuts long mouse shortcuts fit the tab on a phone', async ({ page }) => {
  await openPlayer(page)
  await openShortcutsTab(page)
  for (const index of [0, 1]) {
    if (index === 0) await keysOf(page, 'nextBar').first().click()
    else await row(page, 'nextBar').getByTestId('shortcut-add').click()
    await expect(page.getByTestId('shortcut-recording')).toBeFocused()
    await page.keyboard.down('Shift')
    await page.mouse.wheel(0, index === 0 ? 100 : -100)
    await page.keyboard.up('Shift')
    await expect(keysOf(page, 'nextBar')).toHaveCount(index + 1)
    await expect(page.getByTestId('shortcut-recording')).toHaveCount(0)
  }
  await expect(keysOf(page, 'nextBar')).toHaveText(['Shift + Wheel down', 'Shift + Wheel up'])
  await page.setViewportSize({ width: 360, height: 740 })
  await page.reload()
  await page.getByTestId('open-app-drawer').click()
  await page.getByTestId('drawer-settings').click()
  await page.getByTestId('tab-shortcuts').click()
  await expect(row(page, 'nextBar')).toBeVisible()
  const overflow = await row(page, 'nextBar').evaluate((el) => {
    const chips = [...el.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
    return {
      right: Math.max(...chips.map((r) => r.right)) - innerWidth,
      left: Math.min(...chips.map((r) => r.left)),
    }
  })
  expect(overflow.right).toBeLessThanOrEqual(0)
  expect(overflow.left).toBeGreaterThanOrEqual(0)
})
