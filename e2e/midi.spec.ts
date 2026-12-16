import type { Page } from '@playwright/test'

import { fakeMidi } from './fakeMidi'
import { expect, test } from './fixtures'

/** MIDI input (milestone 17) with a fake port: no device, no sound. */
const PIANO = 'NV10S'

async function openMidiTab(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('tab', { name: 'MIDI' }).click()
}

async function pickPiano(page: Page): Promise<void> {
  await page.getByTestId('midi-device').click()
  await page.getByRole('option', { name: PIANO, exact: true }).click()
  await expect(page.getByTestId('midi-status')).toContainText('Connected')
}

const key = (page: Page, midi: number) =>
  page.getByTestId('midi-test-panel').locator(`[data-midi="${midi}"]`)

/**
 * Pixels near the lit border's cyan over the keyboard; none without a pressed key. Near, not equal:
 * at a low render scale (software WebGL) the thin line never reaches its full colour.
 */
async function borderPixels(page: Page): Promise<number> {
  const png = await page.locator('canvas').first().screenshot()
  return page.evaluate(
    async (data) => {
      const image = await createImageBitmap(await (await fetch(data)).blob())
      const canvas = new OffscreenCanvas(image.width, image.height)
      const context = canvas.getContext('2d')
      if (context === null) return -1
      context.drawImage(image, 0, 0)
      const top = Math.round(image.height * 0.6)
      const { data: px } = context.getImageData(0, top, image.width, image.height - top)
      let count = 0
      for (let i = 0; i < px.length; i += 4) {
        const [r = 0, g = 0, b = 0] = [px[i], px[i + 1], px[i + 2]]
        if (Math.abs(r - 0x38) < 60 && Math.abs(g - 0xe8) < 60 && Math.abs(b - 0xff) < 60) count++
      }
      return count
    },
    `data:image/png;base64,${png.toString('base64')}`,
  )
}

test('@midi @smoke picks a keyboard, tests it, and lights its keys on the 3D keyboard', async ({
  page,
}) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await midi.plug(PIANO)
  // Never asked for at start, and never with sysex.
  expect(await midi.requests()).toEqual({ count: 0, sysex: false })

  await openMidiTab(page)
  await expect(page.getByTestId('midi-status')).toContainText('Pick your keyboard')
  expect(await midi.requests()).toEqual({ count: 1, sysex: false })
  await pickPiano(page)

  // Asked once; this one makes its own sound, so local echo stays off.
  await page.getByTestId('midi-sound-yes').click()
  await expect(page.getByTestId('midi-sound-question')).toBeHidden()
  await expect(page.getByTestId('setting-midi-echo-control')).not.toBeChecked()

  await midi.send(PIANO, 0x90, 100, 72)
  await midi.send(PIANO, 0xb0, 64, 127)
  await expect(page.getByTestId('midi-heard')).toHaveText('E7 velocity 72 · ch 1')
  await expect(page.getByTestId('midi-pedal')).toBeVisible()
  // The panel previews the border's colour.
  await expect(key(page, 100)).toHaveCSS('fill', 'rgb(56, 232, 255)')
  await midi.send(PIANO, 0x80, 100, 0)
  await midi.send(PIANO, 0xb0, 64, 0)
  await expect(key(page, 100)).not.toHaveCSS('fill', 'rgb(56, 232, 255)')
  await expect(page.getByTestId('midi-pedal')).toBeHidden()

  await page.getByTestId('close-settings').click()
  await expect(page.getByTestId('settings-window')).toBeHidden()
  await expect.poll(() => borderPixels(page)).toBe(0)
  await midi.send(PIANO, 0x90, 100, 72)
  await expect.poll(() => borderPixels(page)).toBeGreaterThan(20)
  await midi.send(PIANO, 0x90, 100, 0)
  await expect.poll(() => borderPixels(page)).toBe(0)
})

test('@midi opens the remembered keyboard after a reload and a replug, with toasts', async ({
  page,
}) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/')
  await midi.plug(PIANO)
  await openMidiTab(page)
  await pickPiano(page)
  await page.getByTestId('midi-sound-yes').click()

  await page.reload()
  await expect(page.getByText(`${PIANO} connected`, { exact: true })).toBeVisible()
  await midi.send(PIANO, 0x90, 100, 72)
  await expect.poll(() => borderPixels(page)).toBeGreaterThan(20)

  // Unplugged with a key down: the key comes up.
  await midi.unplug(PIANO)
  await expect(page.getByText(`${PIANO} disconnected`, { exact: true })).toBeVisible()
  await expect.poll(() => borderPixels(page)).toBe(0)

  await midi.plug(PIANO)
  await openMidiTab(page)
  await expect(page.getByTestId('midi-status')).toContainText('Connected')
  // Answered before: not asked again.
  await expect(page.getByTestId('midi-sound-question')).toBeHidden()
})

test('@midi unplugging while a song plays leaves it playing', async ({ page }) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/')
  await midi.plug(PIANO)
  await openMidiTab(page)
  await pickPiano(page)
  await page.getByTestId('close-settings').click()
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await midi.unplug(PIANO)
  await expect(page.getByText(`${PIANO} disconnected`, { exact: true })).toBeVisible()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
})

test('@midi the input settings shape what is played', async ({ page }) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/')
  await midi.plug(PIANO)
  await openMidiTab(page)
  await pickPiano(page)
  await page.getByTestId('midi-sound-no').click()
  await expect(page.getByTestId('setting-midi-echo-control')).toBeChecked()

  await midi.send(PIANO, 0x90, 60, 5)
  await expect(page.getByTestId('midi-heard')).toHaveText('C4 velocity 5 · ch 1 · ignored')
  await page.getByTestId('setting-midi-octaveShift-control').getByText('+1').click()
  await midi.send(PIANO, 0x90, 60, 80)
  await expect(page.getByTestId('midi-heard').first()).toHaveText('C5 velocity 80 · ch 1')
  await expect(key(page, 72)).toHaveClass(/down/)
  await expect(key(page, 60)).not.toHaveClass(/down/)
})

test('@midi local echo plays each press once, with the song stopped', async ({ page }) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/?stats=1')
  // The sound is there once the song is read.
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await midi.plug(PIANO)
  await openMidiTab(page)
  await pickPiano(page)
  const starts = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          pianomeisterSamples: { starts(): { started: number; doubled: number } | null }
        }
      ).pianomeisterSamples.starts(),
    )
  await page.getByTestId('midi-sound-yes').click()
  await midi.send(PIANO, 0x90, 60, 80)
  await midi.send(PIANO, 0x80, 60, 0)
  await expect(page.getByTestId('midi-heard')).toHaveCount(1)
  expect(await starts()).toEqual({ started: 0, doubled: 0 })

  // Retried: the piano's samples may still be loading, and a note before them has no sound.
  await page.getByTestId('setting-midi-echo-control').click()
  await expect(async () => {
    await midi.send(PIANO, 0x90, 60, 80)
    await midi.send(PIANO, 0x80, 60, 0)
    expect((await starts())?.started).toBeGreaterThan(0)
  }).toPass()
  const before = (await starts())?.started ?? 0
  await midi.send(PIANO, 0x90, 64, 80)
  await expect.poll(starts).toEqual({ started: before + 1, doubled: 0 })
})

test('@midi says when nothing arrives from the keyboard', async ({ page }) => {
  await page.clock.install()
  const midi = await fakeMidi(page)
  await page.goto('./#/')
  await midi.plug(PIANO)
  await openMidiTab(page)
  await pickPiano(page)
  await page.clock.fastForward(5000)
  await expect(page.getByTestId('midi-silent')).toContainText(`Nothing received from ${PIANO}`)
  await midi.send(PIANO, 0x90, 60, 80)
  await expect(page.getByTestId('midi-silent')).toBeHidden()
})

test('@midi a refused permission can be asked for again', async ({ page }) => {
  const midi = await fakeMidi(page, { allow: false })
  await page.goto('./#/')
  await openMidiTab(page)
  await expect(page.getByTestId('midi-status')).toContainText("didn't allow MIDI")
  await midi.allow()
  await page.getByTestId('midi-retry').click()
  await expect(page.getByTestId('midi-status')).toContainText('No MIDI keyboard found')
})

test('@midi a browser without Web MIDI says what does have it, and offers no settings', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'requestMIDIAccess', { value: undefined })
  })
  await page.goto('./#/')
  await openMidiTab(page)
  await expect(page.getByTestId('midi-unsupported')).toContainText('Chrome, Edge or Firefox')
  await expect(page.getByTestId('setting-midi-echo')).toHaveCount(0)
})

test('@midi About shows the commit built', async ({ page }) => {
  await page.goto('./#/')
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('tab', { name: 'About' }).click()
  await expect(page.getByTestId('about-version')).toHaveText(/version \S+ · [0-9a-f]{7,}\+?$/)
})

test('@midi @settings a section with one setting has no reset of its own', async ({ page }) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/')
  await openMidiTab(page)
  for (const one of ['midiSound', 'midiTiming']) {
    await expect(page.getByTestId(`section-${one}`)).toBeVisible()
    await expect(page.getByTestId(`reset-section-${one}`)).toHaveCount(0)
  }
  await expect(page.getByTestId('reset-section-midiNotes')).toBeVisible()
  // Its settings are none of the registry's, but there is something to put back.
  await page.getByRole('tab', { name: 'Appearance' }).click()
  await expect(page.getByTestId('reset-section-motion')).toHaveCount(0)
  await expect(page.getByTestId('reset-section-noteColours')).toBeVisible()
})
