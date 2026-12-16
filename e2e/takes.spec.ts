import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'

import { assignHands } from '../src/core/hands/assignHands'
import { matchTake, type SongKey } from '../src/core/play/matchTake'
import { unpackHands } from '../src/core/play/packHands'
import type { Take } from '../src/core/play/Take'
import { unpackTakeInput } from '../src/core/play/unpackTakeInput'
import { parseMidi } from '../src/core/song/parseMidi'
import type { PlayRecord } from '../src/core/stats/PlayRecord'
import { TempoMap } from '../src/core/timing/TempoMap'
import { fakeMidi } from './fakeMidi'
import { expect, test } from './fixtures'
import { readStore, segment, setLoopBars, setting, SONG_IDS } from './support'

/** Playing along (milestone 17): You play, takes, calibration and the optional effects. No sound. */
const PIANO = 'NV10S'

interface Seams {
  readonly pianomeisterInput: {
    silent(): string | null
    marks(): { right: number; wrong: number } | null
  }
  readonly pianomeisterTiming: { position(): number }
  readonly pianomeisterParticles: () => { particles: { live: number } }
  readonly fakeMidi: { send(name: string, bytes: number[]): void }
}

const silent = (page: Page) =>
  page.evaluate(() => (window as unknown as Seams).pianomeisterInput.silent())
const marks = (page: Page) =>
  page.evaluate(() => (window as unknown as Seams).pianomeisterInput.marks())

async function openMidiTab(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('tab', { name: 'MIDI' }).click()
}

async function play(page: Page): Promise<void> {
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
}

/** Presses `midi` each time the song passes `songSec`, until `times` are played. */
function playAt(page: Page, midi: number, songSec: number, times: number): Promise<void> {
  return page.evaluate(
    ([name, key, at, count]) =>
      new Promise<void>((resolve) => {
        const w = window as unknown as Seams
        let last = w.pianomeisterTiming.position()
        let left = count
        const timer = setInterval(() => {
          const now = w.pianomeisterTiming.position()
          const passed = now >= at && (last < at || last > now)
          last = now
          if (!passed) return
          w.fakeMidi.send(name, [0x90, key, 80])
          setTimeout(() => w.fakeMidi.send(name, [0x80, key, 0]), 60)
          if (--left === 0) {
            clearInterval(timer)
            resolve()
          }
        }, 4)
      }),
    [PIANO, midi, songSec, times] as const,
  )
}

test('@midi You play shows only with a keyboard picked, and leaves that hand silent', async ({
  page,
}) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await midi.plug(PIANO)
  await expect(page.getByTestId('toggle-you-play')).toHaveCount(0)
  await page.getByTestId('open-playback').click()
  await expect(page.getByTestId('you-play-section')).toHaveCount(0)

  await openMidiTab(page)
  await page.getByTestId('midi-device').click()
  await page.getByRole('option', { name: PIANO, exact: true }).click()
  await expect(page.getByTestId('midi-sound-question')).toContainText(
    `Does your ${PIANO} make its own sound?`,
  )
  await page.getByTestId('midi-sound-yes').click()
  await page.getByTestId('close-settings').click()

  const toggle = page.getByTestId('toggle-you-play')
  const value = page.getByTestId('you-play-value')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(value).toHaveCount(0)
  expect(await silent(page)).toBe('none')

  await toggle.click()
  await expect(value).toHaveText('right hand')
  expect(await silent(page)).toBe('right')
  // The same green as a loop that's on.
  const green = await page.evaluate(() => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--secondary)'
    document.body.append(probe)
    return getComputedStyle(probe).color
  })
  await expect(value).toHaveCSS('color', green)

  await page.getByTestId('you-play').getByText('Left', { exact: true }).click()
  await expect(value).toHaveText('left hand')
  await expect(page.getByTestId('you-play-note')).toContainText('The left hand is silent')
  expect(await silent(page)).toBe('left')
  // The toggle brings back the last hand, and None shows nothing.
  await toggle.click()
  await expect(value).toHaveCount(0)
  expect(await silent(page)).toBe('none')
  await toggle.click()
  await expect(value).toHaveText('left hand')
})

test('@midi a take is stored with the notes and loop passes played, and counted in the song', async ({
  page,
}) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('toggle-you-play')).toBeVisible()
  await page.getByTestId('toggle-you-play').click()
  await setLoopBars(page, 1, 1)
  await play(page)
  // The Minuet's first right-hand note, at the start of each pass; and one that isn't in the song.
  await playAt(page, 74, 0, 3)
  await playAt(page, 99, 0.4, 1)
  expect(await marks(page)).toEqual({ right: 0, wrong: 0 })
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('paused')

  await expect.poll(async () => (await readStore(page, 'takes')).length).toBeGreaterThan(0)
  const [take] = await readStore<Take>(page, 'takes')
  if (take === undefined) throw new Error('no take')
  const records = await readStore<PlayRecord>(page, 'playRecords')
  expect(records.find((r) => r.id === take.id)).toMatchObject({
    youPlay: 'right',
    songId: SONG_IDS.minuet,
  })
  expect(take).toMatchObject({
    youPlay: 'right',
    loop: { startBar: 1, endBar: 1 },
    songId: SONG_IDS.minuet,
  })
  expect(take.anchors.filter((a) => a.reason === 'wrap').length).toBeGreaterThanOrEqual(2)
  const input = unpackTakeInput(Uint8Array.from(take.input))
  expect(input.notes.map((n) => n.midi)).toEqual([74, 74, 74, 99])

  // Worked out again from the raw take and the file: each press is that pass's note.
  const bytes = new Uint8Array(await readFile('public/songs/minuet-in-g.mid'))
  const song = parseMidi(bytes, { fileName: 'minuet-in-g.mid' })
  const letters = unpackHands(Uint8Array.from(take.hands), song.notes.length)
  const index = new Map(song.notes.map((n, i) => [n.id, i]))
  const tempo = new TempoMap(song.ppq, song.tempoEvents)
  const keys: SongKey[] = assignHands(song.notes, (n) => {
    const letter = letters[index.get(n.id) ?? -1]
    return letter === 'R' ? 'right' : letter === 'L' ? 'left' : null
  }).map((n) => ({ midi: n.midi, hand: n.hand, startSec: tempo.tickToSeconds(n.startTick) }))
  const match = matchTake({ ...take, input: Uint8Array.from(take.input) }, keys)
  const passes = match.matches.map((m) => match.expected[m.expected]?.pass ?? -1)
  expect(passes).toHaveLength(3)
  expect(new Set(passes).size).toBe(3)
  expect(match.extra).toHaveLength(1)

  await page.getByTestId('menu-library').click()
  await page.getByTestId('song-row').filter({ hasText: 'Minuet in G' }).first().click()
  await expect(page.getByTestId('details-takes')).toContainText(/take/)
  // The backup offers them, on.
  await page.getByTestId('export').first().click()
  await expect(page.getByTestId('include-takes-control')).toBeChecked()
})

test('@midi the optional effects mark right and wrong keys only when on', async ({ page }) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await page.getByTestId('toggle-you-play').click()
  await setLoopBars(page, 1, 1)
  await openMidiTab(page)
  await page.getByTestId('setting-midi-rightNotes-control').click()
  await page.getByTestId('close-settings').click()
  await play(page)
  await playAt(page, 74, 0, 1)
  await playAt(page, 99, 0.4, 1)
  await expect.poll(() => marks(page)).toEqual({ right: 1, wrong: 0 })

  await openMidiTab(page)
  await page.getByTestId('setting-midi-rightNotes-control').click()
  await page.getByTestId('setting-midi-wrongKeys-control').click()
  await page.getByTestId('close-settings').click()
  await playAt(page, 74, 0, 1)
  await playAt(page, 99, 0.4, 1)
  await expect.poll(() => marks(page)).toEqual({ right: 1, wrong: 1 })
})

test('@midi key effects follow the song, or what is played, as set', async ({ page }) => {
  const midi = await fakeMidi(page, { picked: PIANO })
  await page.addInitScript(() => {
    const raw = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
    raw.settings = { ...raw.settings, effects: { enabled: true, sparks: true, sustain: 'none' } }
    localStorage.setItem('pianomeister.settings', JSON.stringify(raw))
  })
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('toggle-you-play')).toBeVisible()
  const live = () =>
    page.evaluate(() => (window as unknown as Seams).pianomeisterParticles().particles.live)
  await midi.send(PIANO, 0x90, 60, 90)
  await midi.send(PIANO, 0x80, 60, 0)
  expect(await live()).toBe(0)

  await openMidiTab(page)
  await segment(page, 'midi.keyEffects', 'My playing')
  await page.getByTestId('close-settings').click()
  await midi.send(PIANO, 0x90, 60, 90)
  await expect.poll(live).toBeGreaterThan(0)
  await midi.send(PIANO, 0x80, 60, 0)
  // The song's notes make none now.
  await expect.poll(live).toBe(0)
  await play(page)
  await expect(page.getByTestId('hud-bars')).toBeVisible()
  await page.waitForFunction(() => (window as unknown as Seams).pianomeisterTiming.position() > 1)
  expect(await live()).toBe(0)
})

test('@midi calibration sets the input offset from taps along with the clicks', async ({
  page,
}) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await openMidiTab(page)
  await expect(page.getByTestId('calibration-line')).toContainText('Tap along with 8 clicks')
  /** Taps as each click is heard, all but the first `skip`, 30 ms late. */
  const tapAlong = (skip: number) =>
    page.evaluate(
      ([name, from]) => {
        const panel = document.querySelector('[data-testid="calibration-running"]')
        if (panel === null) throw new Error('not running')
        let clicks = 0
        new MutationObserver(() => {
          if (++clicks <= from) return
          setTimeout(() => {
            const w = window as unknown as Seams
            w.fakeMidi.send(name, [0x90, 60, 80])
            w.fakeMidi.send(name, [0x80, 60, 0])
          }, 30)
        }).observe(panel, { attributes: true, attributeFilter: ['data-click'] })
      },
      [PIANO, skip] as const,
    )

  await page.getByTestId('calibrate').click()
  await tapAlong(4)
  await expect(page.getByTestId('calibration-line')).toContainText('Not every click got a tap')
  await expect(page.getByTestId('setting-midi-inputOffset-value')).toHaveText('0 ms')

  // A busy runner can make the fake taps uneven, as a person's can be: then again, as they would.
  await expect(async () => {
    await page.getByTestId('calibrate').click()
    await tapAlong(0)
    await expect(page.getByTestId('calibration-line')).toContainText('Last:', { timeout: 10_000 })
  }).toPass({ timeout: 25_000 })
  const text = (await page.getByTestId('setting-midi-inputOffset-value').textContent()) ?? ''
  expect(Number.parseInt(text, 10)).toBeGreaterThan(15)
  expect(Number.parseInt(text, 10)).toBeLessThan(120)
  await expect(setting(page, 'midi.inputOffset')).toHaveAttribute('data-changed', 'true')
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })

  test("@midi @touch You play's row looks like Loop's when on", async ({ page }) => {
    await fakeMidi(page, { picked: PIANO })
    await page.goto('./#/')
    await page.getByTestId('open-tools-drawer').click()
    const row = page.getByTestId('tools-you-play')
    const loop = page.getByTestId('tools-loop')
    await expect(row).toContainText('off')
    await row.click()
    await loop.click()
    await expect(row).toContainText('right hand')
    const look = (which: typeof row) =>
      which.evaluate((el) => {
        const colour = (selector: string) =>
          getComputedStyle(el.querySelector(selector) ?? el).color
        return [getComputedStyle(el).backgroundColor, colour('.icon'), colour('.value')]
      })
    expect(await look(row)).toEqual(await look(loop))
  })
})
