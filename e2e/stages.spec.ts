import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { seedPractice, SONG_IDS, watchErrors } from './support'

/** The playfield panel, open on a tab. */
async function openTab(page: Page, tab: 'stage' | 'look' | 'device'): Promise<void> {
  if (!(await page.getByTestId('playfield-sidebar').isVisible())) {
    await page.getByTestId('toggle-sidebar').click()
  }
  await page.getByTestId(`sidebar-tab-${tab}`).click()
}

async function openPlayer(page: Page): Promise<void> {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).not.toHaveText('')
}

/** Moves a number setting's slider by `steps` (keyboard). */
async function nudgeSlider(page: Page, key: string, steps: number): Promise<void> {
  const slider = page.getByTestId(`setting-${key}-control`).getByRole('slider')
  for (let i = 0; i < Math.abs(steps); i++)
    await slider.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft')
}

const shown = (page: Page, key: string) => page.getByTestId(`setting-${key}-value`)

async function pickLook(page: Page, name: string): Promise<void> {
  await page.getByTestId('look-select').click()
  await page.getByRole('option', { name, exact: true }).click()
}

test('@stages the playfield panel has Stage, Look and Device tabs; the open one is remembered', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openTab(page, 'stage')
  await expect(page.getByTestId('sidebar-tab-note')).toHaveText(
    'Saved in stages · the same for every look',
  )
  // The stage's sections, always open: all eleven keyboard rows.
  await expect(page.getByTestId('section-camera')).toBeVisible()
  await expect(
    page.getByTestId('section-keyboard').getByTestId(/^setting-keyboard-.*-control$/),
  ).toHaveCount(11)
  await openTab(page, 'device')
  await expect(page.getByTestId('setting-render-quality-control')).toBeVisible()
  await expect(page.getByTestId('sidebar-tab-note')).toHaveText(
    'This device only · never in looks, stages or backups',
  )
  await page.reload()
  await expect(page.getByTestId('hud-bars')).not.toHaveText('')
  // The panel stays open across a reload, on the tab that was open.
  await expect(page.getByTestId('playfield-sidebar')).toBeVisible()
  await expect(page.getByTestId('sidebar-tab-device')).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('@stages @looks picking a look never moves the camera, the look-ahead or the keyboard', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openTab(page, 'stage')
  await nudgeSlider(page, 'camera-tiltDeg', 4)
  await nudgeSlider(page, 'highway-lookAheadBeats', 2)
  const tilt = await shown(page, 'camera-tiltDeg').textContent()
  const ahead = await shown(page, 'highway-lookAheadBeats').textContent()
  await openTab(page, 'look')
  await pickLook(page, 'Neon')
  await openTab(page, 'stage')
  await expect(shown(page, 'camera-tiltDeg')).toHaveText(tilt ?? '')
  await expect(shown(page, 'highway-lookAheadBeats')).toHaveText(ahead ?? '')
  expect(errors).toEqual([])
})

test('@stages a stage is saved, picked again with Undo, and shows modified with Revert', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openTab(page, 'stage')
  await expect(page.getByTestId('stage-select')).toHaveText(/No stage saved/)
  // With none saved, only Save as new and Import.
  await page.getByTestId('stage-menu').click()
  await expect(page.getByTestId('stage-rename')).toBeDisabled()
  await expect(page.getByTestId('stage-export-all')).toBeDisabled()
  await expect(page.getByTestId('stage-import')).toBeEnabled()
  await page.keyboard.press('Escape')

  await nudgeSlider(page, 'camera-tiltDeg', 6)
  const wide = await shown(page, 'camera-tiltDeg').textContent()
  await page.getByTestId('stage-save-current').click()
  await page.getByTestId('stage-name').fill('Sofa')
  await page.getByTestId('stage-name-save').click()
  await expect(page.getByTestId('stage-select')).toHaveText(/^Sofa/)

  // Changed since: "· modified", and Revert puts the stage back.
  await nudgeSlider(page, 'camera-tiltDeg', -8)
  await expect(page.getByTestId('stage-select')).toContainText('modified')
  await page.getByTestId('stage-revert').click()
  await expect(shown(page, 'camera-tiltDeg')).toHaveText(wide ?? '')
  await expect(page.getByTestId('stage-select')).not.toContainText('modified')

  // Undo of the pick (the Revert) brings back what was on screen before it.
  await page.getByTestId('toast-undo').click()
  await expect(shown(page, 'camera-tiltDeg')).not.toHaveText(wide ?? '')
  expect(errors).toEqual([])
})

test('@stages @looks a pin: lit only while pinned, the same value in every look; unpin gives each its own', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openTab(page, 'look')
  await pickLook(page, 'Classic')
  await page.getByTestId('accordion-lines').click()
  const classicGlow = await shown(page, 'lines-nowGlow').textContent()
  const pin = page.getByTestId('setting-lines-nowGlow-pin')
  const tag = page.getByTestId('setting-lines-nowGlow-all-looks')
  const list = page.getByTestId('look-pins')
  // Nothing pinned: dim, no tag, no list (fix(m9): it used to be lit whenever looks differed).
  await expect(pin).toHaveAttribute('data-pinned', 'false')
  await expect(tag).toBeHidden()
  await expect(list).toBeHidden()

  // Pinned, then changed: the change is the pin's, not Classic's.
  await pin.click()
  await expect(pin).toHaveAttribute('data-pinned', 'true')
  await nudgeSlider(page, 'lines-nowGlow', 3)
  const pinnedGlow = await shown(page, 'lines-nowGlow').textContent()
  await expect(tag).toHaveText('All looks')
  await expect(list).toBeVisible()
  await expect(list.getByTestId('look-pin-value')).toHaveText(pinnedGlow ?? '')

  // Another look: the pinned value, still lit; Classic isn't "edited" by the pin or its change.
  await pickLook(page, 'Study')
  await expect(shown(page, 'lines-nowGlow')).toHaveText(pinnedGlow ?? '')
  await expect(pin).toHaveAttribute('data-pinned', 'true')
  await pickLook(page, 'Classic')
  await expect(page.getByTestId('look-select')).not.toContainText('edited')

  // Unpinned from the list: Classic's own value again, the icon dim, the list gone.
  await list.getByTestId('look-pin-remove').click()
  await expect(shown(page, 'lines-nowGlow')).toHaveText(classicGlow ?? '')
  await expect(pin).toHaveAttribute('data-pinned', 'false')
  await expect(list).toBeHidden()
  expect(errors).toEqual([])
})

test('@stages @looks Reset to original puts the look back but never a pinned setting', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPlayer(page)
  await openTab(page, 'look')
  await pickLook(page, 'Study')
  await page.getByTestId('accordion-lines').click()
  const width = await shown(page, 'lines-nowWidth').textContent()
  await nudgeSlider(page, 'lines-nowGlow', 3)
  const pinnedGlow = await shown(page, 'lines-nowGlow').textContent()
  await page.getByTestId('setting-lines-nowGlow-pin').click()
  await nudgeSlider(page, 'lines-nowWidth', 4)
  await expect(page.getByTestId('look-select')).toContainText('edited')

  await page.getByTestId('look-reset-original').click()
  await expect(shown(page, 'lines-nowWidth')).toHaveText(width ?? '')
  await expect(shown(page, 'lines-nowGlow')).toHaveText(pinnedGlow ?? '')
  await expect(page.getByTestId('look-select')).not.toContainText('edited')
  await expect(page.getByTestId('look-reset-original')).toBeHidden()
  expect(errors).toEqual([])
})

test('@stages @playlists a playlist’s stage is on while it plays; the player’s own comes back after', async ({
  page,
}) => {
  const errors = watchErrors(page)
  // The test hooks (listening's play) come with ?stats=1, from the player's first mount.
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-bars')).not.toHaveText('')
  const now = new Date().toISOString()
  await seedPractice(page, {
    stages: [
      {
        id: 'sofa',
        name: 'Sofa',
        createdAt: now,
        updatedAt: now,
        values: { 'camera.tiltDeg': 70 },
      },
    ],
    playlists: [
      {
        id: 'p',
        profileId: 'default',
        name: 'Evening set',
        lookId: null,
        stageId: 'sofa',
        entries: [SONG_IDS.minuet, SONG_IDS.canon].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'off',
        createdAt: now,
        updatedAt: now,
        lastPlayedAt: null,
      },
    ],
  })
  await page.reload()
  await expect(page.getByTestId('hud-bars')).not.toHaveText('')
  await openTab(page, 'stage')
  await expect(shown(page, 'camera-tiltDeg')).toHaveText('35°')
  await page.getByTestId('close-sidebar').click()

  await page.waitForFunction(() => 'pianomeisterListening' in window)
  await page.evaluate(() =>
    (
      window as unknown as { pianomeisterListening: { play(id: string): void } }
    ).pianomeisterListening.play('p'),
  )
  await expect(page.getByTestId('listening-hud')).toBeVisible()
  // While listening draws every frame, the panel opens by its shortcut and nothing is clicked:
  // the Stage tab is the one remembered from before.
  await page.keyboard.press('KeyP')
  await expect(page.getByTestId('sidebar-tab-stage')).toHaveAttribute('aria-selected', 'true')
  await expect(shown(page, 'camera-tiltDeg')).toHaveText('70°')
  await page.keyboard.press('KeyP')

  // Leaving listening: the player's own stage, as it was.
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('listening-hud')).toHaveCount(0)
  await page.keyboard.press('KeyP')
  await expect(page.getByTestId('sidebar-tab-stage')).toHaveAttribute('aria-selected', 'true')
  await expect(shown(page, 'camera-tiltDeg')).toHaveText('35°')
  expect(errors).toEqual([])
})
