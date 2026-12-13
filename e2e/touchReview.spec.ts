import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import { practiceHistory } from './practiceHistory'
import { seedPractice, SONG_IDS } from './support'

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

/** Phase 3's pages at 360 × 780, with the visual tests' practice history and two playlists. */
const NOW = new Date('2026-11-18T15:00:00')
const playlist = (id: string, name: string, songIds: readonly string[]) => ({
  id,
  profileId: 'default',
  name,
  lookId: null,
  entries: songIds.map((songId) => ({ songId, lookId: null })),
  shuffle: false,
  repeat: 'playlist',
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  lastPlayedAt: null,
})

async function seeded(page: Page): Promise<void> {
  await page.clock.setFixedTime(NOW)
  await page.route('**/samples/**', (route) =>
    route.fulfill({ body: silentWav(), contentType: 'audio/wav' }),
  )
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({
      version: SETTINGS_VERSION,
      settings: { appearance: { homeOnNewSession: false } },
    }),
  )
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await seedPractice(page, {
    ...practiceHistory(NOW.getTime()),
    playlists: [
      playlist('pl-evening', 'Evening', [SONG_IDS.minuet, SONG_IDS.canon, SONG_IDS.invention]),
      playlist('pl-warm', 'Warm-up', [SONG_IDS.canon, SONG_IDS.minuet]),
    ],
  })
  await expect(page.getByTestId('hud-bookmark')).toHaveText('B section')
}

test.describe('phone portrait pages', () => {
  test.use({ viewport: { width: 360, height: 780 } })

  test('@visual touch: the pages in one column', async ({ page }) => {
    test.setTimeout(240_000)
    await seeded(page)
    await page.goto('./#/library')
    await expect(page.getByTestId('song-row').first()).toBeVisible()
    await shoot(page, 'page-library')
    await page
      .getByTestId('song-row')
      .filter({ has: page.getByTestId('song-title').getByText('Für Elise', { exact: true }) })
      .tap()
    await expect(page.getByTestId('song-details')).toBeVisible()
    await shoot(page, 'page-song')

    await page.goto('./#/bookmarks')
    await expect(page.getByTestId('bookmark-row').first()).toBeVisible()
    await shoot(page, 'page-bookmarks')
    await page.getByTestId('bookmark-row').filter({ hasText: 'B section' }).tap()
    await expect(page.getByTestId('bookmark-panel')).toBeVisible()
    await shoot(page, 'page-bookmark-edit')

    await page.goto('./#/playlists')
    await expect(page.getByTestId('playlist-item').first()).toBeVisible()
    await shoot(page, 'page-playlists')
    await page.getByTestId('playlist-item').filter({ hasText: 'Evening' }).tap()
    await expect(page.getByTestId('playlist-row').first()).toBeVisible()
    await shoot(page, 'page-playlist')
    await page.getByTestId('playlist-add-open').tap()
    await expect(page.getByTestId('playlist-add-search')).toBeVisible()
    await shoot(page, 'page-playlist-add')

    await page.goto('./#/')
    await expect(page.getByTestId('hud-title')).toBeVisible()
    await page.getByTestId('open-app-drawer').tap()
    await page.getByTestId('drawer-settings').tap()
    await expect(page.getByTestId('settings-profile-row')).toBeVisible()
    await shoot(page, 'page-settings')
    await page.getByTestId('tab-appearance').tap()
    await shoot(page, 'page-settings-appearance')
    await page.getByTestId('tab-back').tap()
    await page.getByTestId('tab-practice').tap()
    await shoot(page, 'page-settings-practice')
    await page.getByTestId('tab-back').tap()
    await page.getByTestId('tab-profiles').tap()
    await shoot(page, 'page-settings-profiles')
    await page.getByTestId('tab-back').tap()
    await page.getByTestId('settings-profile-more').tap()
    await shoot(page, 'page-settings-profile-more')
    await page.keyboard.press('Escape')
    await page.getByTestId('close-settings').tap()

    await page.getByTestId('open-app-drawer').tap()
    await page.getByTestId('drawer-home').tap()
    await expect(page.getByTestId('greeting')).toBeVisible()
    await shoot(page, 'page-home')

    await page.goto('./#/stats')
    await expect(page.getByTestId('stats-title')).toBeVisible()
    await shoot(page, 'page-stats')
  })
})

/** Phase 4: the picker, the loop editor and Review hands, sideways and upright. */
for (const [label, viewport] of [
  ['landscape', { width: 792, height: 360 }],
  ['portrait', { width: 360, height: 780 }],
] as const) {
  test.describe(`phone ${label}, phase 4`, () => {
    test.use({ viewport })

    test(`@visual touch: the picker, the loop editor and Review hands, ${label}`, async ({
      page,
    }) => {
      test.setTimeout(240_000)
      await seeded(page)
      await page.getByTestId('open-app-drawer').tap()
      await page.getByTestId('drawer-picker').tap()
      await expect(page.getByTestId('song-picker')).toBeVisible()
      await page
        .getByTestId('picker-song')
        .filter({ has: page.getByTestId('song-title').getByText('Minuet in G', { exact: true }) })
        .tap()
      await expect(page.getByTestId('picker-bookmark').first()).toBeVisible()
      await shoot(page, `p4-${label}-picker`)
      await page.keyboard.press('Escape')

      await page.goto('./#/editor?bookmark=bm-b')
      await expect(page.getByTestId('editor-name')).toHaveText('B section')
      await shoot(page, `p4-${label}-editor`)

      await page.goto(`./#/hands/${SONG_IDS.minuet}`)
      await expect(page.getByTestId('review-counts')).toHaveText(/Right [1-9]/)
      await shoot(page, `p4-${label}-review`)
    })
  })
}

/** Round 6: a tablet upright (board tablet-port-play), the desktop player and the pages wider. */
test.describe('tablet portrait', () => {
  test.use({ viewport: { width: 800, height: 1280 }, deviceScaleFactor: 2 })

  test('@visual touch: the tablet upright, the player and its pages', async ({ page }) => {
    test.setTimeout(240_000)
    await openMoment(page)
    await shoot(page, 'tab-play')
    await page.getByTestId('open-playback').tap()
    await expect(page.getByTestId('playback-panel')).toBeVisible()
    await shoot(page, 'tab-sheet')
    await page.getByTestId('docked-panel-close').tap()
    await page.goto('./#/library')
    await expect(page.getByTestId('song-row').first()).toBeVisible()
    await shoot(page, 'tab-library')
    await page.goto('./#/')
    await page.getByTestId('open-picker').tap()
    await expect(page.getByTestId('picker-song').first()).toBeVisible()
    await shoot(page, 'tab-picker')
  })
})

/** The installed range's ends (round 7), upright and sideways, for the sheets. */
for (const viewport of [
  { width: 360, height: 640 },
  { width: 430, height: 900 },
  { width: 640, height: 340 },
  { width: 930, height: 430 },
] as const) {
  const size = `${viewport.width}x${viewport.height}`
  test.describe(`range ${size}`, () => {
    test.use({ viewport, deviceScaleFactor: 2 })

    test(`@visual touch: the range's ends, ${size}`, async ({ page }) => {
      test.setTimeout(240_000)
      await openMoment(page)
      await shoot(page, `r7-${size}-play`)
      await page.getByTestId('open-tools-drawer').tap()
      await expect(page.getByTestId('tools-drawer')).toBeVisible()
      await shoot(page, `r7-${size}-tools`)
      await page.getByTestId('tools-drawer').getByTestId('drawer-close').tap()
      await page.goto('./#/library')
      await expect(page.getByTestId('song-row').first()).toBeVisible()
      await shoot(page, `r7-${size}-library`)
    })
  })
}

/** Round 7: Home's install card, Chrome's prompt and Safari's way. */
for (const [label, userAgent] of [
  ['chrome', undefined],
  [
    'ios',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  ],
] as const) {
  test.describe(`install card, ${label}`, () => {
    test.use({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, userAgent })

    test(`@visual touch: Home's install card, ${label}`, async ({ page }) => {
      await openMoment(page)
      // Safari never offers Chrome's prompt.
      await page.evaluate((chrome) => {
        if (!chrome) return
        window.dispatchEvent(
          Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
            prompt: () => Promise.resolve(),
            userChoice: Promise.resolve({ outcome: 'dismissed' }),
          }),
        )
      }, label === 'chrome')
      await page.getByTestId('open-app-drawer').tap()
      await page.getByTestId('drawer-home').tap()
      await expect(page.getByTestId('install-card')).toBeVisible()
      await shoot(page, `r7-install-${label}`)
    })
  })
}

/** Round 8: the install card on a tablet, both ways (Chrome's prompt). */
for (const viewport of [
  { width: 800, height: 1280 },
  { width: 1280, height: 800 },
] as const) {
  test.describe(`install card, tablet ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, deviceScaleFactor: 1 })

    test(`@visual touch: the tablet's install card, ${viewport.width}×${viewport.height}`, async ({
      page,
    }) => {
      await openMoment(page)
      await page.evaluate(() =>
        window.dispatchEvent(
          Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
            prompt: () => Promise.resolve(),
            userChoice: Promise.resolve({ outcome: 'dismissed' }),
          }),
        ),
      )
      await page.getByTestId('menu-home').tap()
      await expect(page.getByTestId('install-card')).toBeVisible()
      await shoot(page, `r8-install-tablet-${viewport.width}x${viewport.height}`)
    })
  })
}
