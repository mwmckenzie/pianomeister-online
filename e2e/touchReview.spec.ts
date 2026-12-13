import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'

/**
 * Milestone 13's review shots (npm run test:visual -- -g touch): the phone landscape player at
 * 792 × 360, the real viewport of Matt's phone with Chrome's bars, touch emulated, in the
 * states of the approved boards (docs/design/m13/mockups/phone-land-*). Saved under
 * test-results/visual/m13/ for the report's side-by-side sheets; never committed.
 *
 * Silent like the functional tests (a 50 ms silent WAV for every sample) and muted: these play.
 */
const OUT = 'test-results/visual/m13'

function silentWav(): Buffer {
  const rate = 8000
  const data = (rate / 20) * 2
  const wav = Buffer.alloc(44 + data)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + data, 4)
  wav.write('WAVE', 8)
  wav.write('fmt ', 12)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(data, 40)
  return wav
}

test.use({
  viewport: { width: 792, height: 360 },
  deviceScaleFactor: 3.5,
  isMobile: true,
  hasTouch: true,
  headless: true,
  launchOptions: { args: ['--mute-audio'] },
  actionTimeout: 10_000,
})

async function frames(page: Page, count = 30): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let i = 0
        const tick = () => (++i >= n ? resolve() : requestAnimationFrame(tick))
        requestAnimationFrame(tick)
      }),
    count,
  )
}

async function shoot(page: Page, name: string): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  )
  await frames(page)
  await page.screenshot({ path: `${OUT}/${name}.png`, scale: 'css' })
}

async function play(page: Page): Promise<void> {
  await page.getByTestId('play-pause').tap()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
}

async function pause(page: Page): Promise<void> {
  // Space, not a tap: with the controls hiding after 1 s, a tap race on a slow software-rendered
  // page made these review shots flaky (the touch path itself is tested in touch.spec.ts).
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).not.toHaveText('playing')
  // Paused, nothing hides: shut the tools drawer if it's open (it lies over the transport).
  const drawer = page.getByTestId('tools-drawer')
  if ((await page.getByTestId('open-tools-drawer').getAttribute('aria-expanded')) === 'true') {
    await expect(drawer).toBeVisible()
    await drawer.getByTestId('drawer-close').tap()
  }
  await expect(drawer).toBeHidden()
}

/** The boards' setup: silent, the controls hiding after 1 s, Moment musical No. 3 at bar 30. */
async function openMoment(page: Page): Promise<void> {
  await page.route('**/samples/**', (route) =>
    route.fulfill({ body: silentWav(), contentType: 'audio/wav' }),
  )
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({
      version: SETTINGS_VERSION,
      settings: {
        appearance: { homeOnNewSession: false, hideControls: true, hideControlsAfter: 1 },
      },
    }),
  )
  await page.addInitScript(() =>
    localStorage.setItem('pianomeister.ui', JSON.stringify({ sidebarOpen: false })),
  )
  // Through the Library at a tablet's size (its phone layout is phase 3), then the phone's.
  const phone = page.viewportSize()
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`./#/library`)
  await page
    .getByTestId('song-row')
    .filter({
      has: page.getByTestId('song-title').getByText('Moment musical No. 3', { exact: true }),
    })
    .tap()
  await page.getByTestId('details-play').tap()
  await expect(page.getByTestId('hud-title')).toHaveText('Moment musical No. 3')
  await expect(page.getByTestId('sample-status')).toHaveClass(/visually-hidden/, {
    timeout: 60_000,
  })
  if (phone !== null) await page.setViewportSize(phone)
  for (let i = 1; i < 30; i++) await page.keyboard.press('ArrowRight')
  await expect(page.getByTestId('hud-bar-beat')).toHaveText('30:1')
}

/** The tools in the board's state: a loop on, 85 %, a pre-roll (the drawer open). */
async function boardTools(page: Page): Promise<void> {
  await page.getByTestId('open-tools-drawer').tap()
  await expect(page.getByTestId('tools-drawer')).toBeVisible()
  await page.getByTestId('tools-loop').tap()
  await expect(page.getByTestId('tools-loop')).toHaveAttribute('aria-pressed', 'true')
  for (let i = 0; i < 3; i++) await page.getByTestId('tools-tempo-down').tap()
  await expect(page.getByTestId('tools-tempo-value')).toHaveText('85 %')
  await page.getByTestId('tools-pre-roll').tap()
  await expect(page.getByTestId('tools-pre-roll')).toHaveAttribute('aria-pressed', 'true')
}

/** Every state of the boards, named `<prefix>-<state>`. */
async function everyState(page: Page, prefix: string): Promise<void> {
  await shoot(page, `${prefix}-play`)

  await page.getByTestId('open-app-drawer').tap()
  await expect(page.getByTestId('app-drawer')).toBeVisible()
  await shoot(page, `${prefix}-menu`)

  // Playing, the menu open: once the controls hide, it closes itself back to ☰. (Upright the
  // drawer covers Play, so play first, then open it.)
  await page.getByTestId('app-drawer').getByTestId('drawer-close').tap()
  await play(page)
  await page.getByTestId('open-app-drawer').tap()
  await expect(page.getByTestId('app-drawer')).toBeHidden()
  await shoot(page, `${prefix}-menu-faded`)
  await pause(page)

  await boardTools(page)
  await shoot(page, `${prefix}-tools`)

  // Playing (started with the drawer shut, as the transport is under it), then the drawer open:
  // once the controls hide it fades to Tempo, Loop and Metronome where the transport was.
  await page.getByTestId('tools-drawer').getByTestId('drawer-close').tap()
  await play(page)
  await page.getByTestId('open-tools-drawer').tap()
  await expect(page.getByTestId('faded-loop')).toBeVisible()
  await shoot(page, `${prefix}-tools-faded`)
  await pause(page)

  await page.getByTestId('open-tools-drawer').tap()
  await expect(page.getByTestId('tools-drawer')).toBeVisible()
  await page.getByTestId('tools-playback').tap()
  await expect(page.getByTestId('playback-panel')).toBeVisible()
  await shoot(page, `${prefix}-sheet`)
  await page.getByTestId('docked-panel-close').tap()

  await page.getByTestId('open-app-drawer').tap()
  await page.getByTestId('drawer-playfield').tap()
  await expect(page.getByTestId('playfield-sidebar')).toBeVisible()
  await page.getByTestId('sidebar-tab-look').tap()
  await shoot(page, `${prefix}-playfield`)
}

test('@visual touch: the phone landscape player, its drawers and panels', async ({ page }) => {
  test.setTimeout(180_000)
  await openMoment(page)
  await everyState(page, 'land')
})

test.describe('phone portrait', () => {
  test.use({ viewport: { width: 360, height: 780 } })

  test('@visual touch: the phone portrait player, its drawers and panels', async ({ page }) => {
    test.setTimeout(180_000)
    await openMoment(page)
    await everyState(page, 'port')
    // The keyboard with all 88 keys, from Playback options.
    await page.getByTestId('close-sidebar').tap()
    await page.getByTestId('open-tools-drawer').tap()
    await page.getByTestId('tools-playback').tap()
    await page.getByTestId('keyboard-fit').getByText('Full 88', { exact: true }).tap()
    await page.getByTestId('docked-panel-close').tap()
    await shoot(page, 'port-full88')
  })
})
