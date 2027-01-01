import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'

import { assignHands } from '../src/core/hands/assignHands'
import { matchTake } from '../src/core/play/matchTake'
import { songKeys } from '../src/core/play/songKeys'
import { unpackHands } from '../src/core/play/packHands'
import type { Take } from '../src/core/play/Take'
import { unpackTakeInput } from '../src/core/play/unpackTakeInput'
import { parseMidi } from '../src/core/song/parseMidi'
import { boxMeetsZone } from '../src/core/zone/boxMeetsZone'
import type { ProtectedZone } from '../src/core/zone/ProtectedZone'
import type { PlayRecord } from '../src/core/stats/PlayRecord'
import { BarMap } from '../src/core/timing/BarMap'
import { TempoMap } from '../src/core/timing/TempoMap'
import { fakeMidi } from './fakeMidi'
import { expect, test } from './fixtures'
import { seedTakes } from './openAnalysis'
import { practisedTake } from './practisedTakes'
import {
  readStore,
  seedBookmark,
  seedPractice,
  segment,
  setLoopBars,
  setting,
  SONG_IDS,
} from './support'

/** Playing along (milestones 17 and 18): the hands practised, takes, calibration and the optional effects. No sound. */
const PIANO = 'NV10S'

interface Seams {
  readonly pianomeisterInput: {
    connected(): boolean
    silent(): string | null
    marks(): { right: number; wrong: number } | null
    shown(): { held: number[]; sustained: number[] } | null
  }
  readonly pianomeisterTiming: { position(): number }
  readonly pianomeisterParticles: () => { particles: { live: number } }
  readonly fakeMidi: { send(name: string, bytes: number[], at?: number): void }
  /** Every click handed to the sound output: when, on its audio clock (watchClicks). */
  readonly clicks: { context: AudioContext; time: number }[]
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
          // Stamped with the moment the song passed, not the one this noticed it.
          const passedAt = performance.now() - (now - at) * 1000
          w.fakeMidi.send(name, [0x90, key, 80], passedAt)
          setTimeout(() => w.fakeMidi.send(name, [0x80, key, 0], passedAt + 60), 60)
          if (--left === 0) {
            clearInterval(timer)
            resolve()
          }
        }, 4)
      }),
    [PIANO, midi, songSec, times] as const,
  )
}

/**
 * The right hand's five of the Minuet's first bar's nine notes, by beat, while it loops. The first
 * comes at a wrap only, so one time through has all five.
 */
async function playOneBar(page: Page): Promise<void> {
  const beat = 60 / 126
  const bar: readonly (readonly [number, number])[] = [
    [74, 0],
    [67, 1],
    [69, 1.5],
    [71, 2],
    [72, 2.5],
  ]
  await Promise.all(bar.map(([midi, at]) => playAt(page, midi, at * beat, 2)))
}

/** The remembered keyboard is open. */
const connected = (page: Page) =>
  page.waitForFunction(() => (window as unknown as Seams).pianomeisterInput?.connected() === true)

/** Playing along's settings, in Settings → MIDI. */
async function setPlayingAlong(
  page: Page,
  hands: 'Left' | 'Right' | 'Both',
  silenced: boolean,
): Promise<void> {
  await openMidiTab(page)
  await segment(page, 'midi.practising', hands)
  await page.getByTestId('setting-midi-silencePlayed-control').setChecked(silenced)
  await page.getByTestId('close-settings').click()
  await expect(page.getByTestId('settings-window')).toBeHidden()
}

/** Stored MIDI settings, from before the page opens; `version`: of an older store. */
const storeMidi = (page: Page, midi: object, version?: number) =>
  page.addInitScript(
    ([values, store]) => {
      const raw = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
      raw.settings = { ...raw.settings, midi: { ...raw.settings?.midi, ...values } }
      localStorage.setItem('pianomeister.settings', JSON.stringify({ ...raw, ...store }))
    },
    [midi, version === undefined ? {} : { version }] as const,
  )

test('@midi which hand is practised, and silencing it, apply while the keyboard is connected', async ({
  page,
}) => {
  const midi = await fakeMidi(page)
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await midi.plug(PIANO)
  const line = page.getByTestId('hud-playing-along')

  await openMidiTab(page)
  // Nothing to set before a keyboard is picked.
  await expect(page.getByTestId('section-midiPlay')).toHaveCount(0)
  await page.getByTestId('midi-device').click()
  await page.getByRole('option', { name: PIANO, exact: true }).click()
  await expect(page.getByTestId('midi-sound-question')).toContainText(
    `Does your ${PIANO} make its own sound?`,
  )
  await page.getByTestId('midi-sound-yes').click()
  await expect(page.getByTestId('setting-midi-record-control')).toBeChecked()
  await expect(page.getByTestId('setting-midi-silencePlayed-control')).not.toBeChecked()
  // A keyboard never calibrated says so, here and in the song info.
  await expect(page.getByTestId('midi-needs-calibration')).toContainText(
    'Calibrate to start recording',
  )
  await page.getByTestId('close-settings').click()
  await expect(line).toHaveText('Calibrate to start recording')
  expect(await silent(page)).toBe('none')

  // With recording off there is nothing to calibrate for, and both hands practised say nothing.
  await openMidiTab(page)
  await page.getByTestId('setting-midi-record-control').click()
  await expect(page.getByTestId('midi-needs-calibration')).toHaveCount(0)
  await page.getByTestId('close-settings').click()
  await expect(line).toHaveCount(0)

  await setPlayingAlong(page, 'Right', false)
  await expect(line).toHaveText('Practising right hand')
  expect(await silent(page)).toBe('none')
  await setPlayingAlong(page, 'Right', true)
  await expect(line).toHaveText('Practising right hand · silenced')
  expect(await silent(page)).toBe('right')

  // Unplugged mid-song the hand comes back, and goes again with the keyboard.
  await play(page)
  await midi.unplug(PIANO)
  await expect(page.getByTestId('toast').last()).toContainText(`${PIANO} disconnected`)
  await expect(line).toHaveCount(0)
  expect(await silent(page)).toBe('none')
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  await midi.plug(PIANO)
  await expect(line).toHaveText('Practising right hand · silenced')
  expect(await silent(page)).toBe('right')

  // Remembered.
  await page.reload()
  await expect(line).toHaveText('Practising right hand · silenced')
  expect(await silent(page)).toBe('right')
})

test('@midi nothing is recorded before the keyboard is calibrated', async ({ page }) => {
  await fakeMidi(page, { picked: PIANO, calibrated: false })
  await storeMidi(page, { keepFrom: 10 })
  await page.goto('./#/?stats=1')
  await connected(page)
  await expect(page.getByTestId('hud-playing-along')).toHaveText('Calibrate to start recording')
  await setLoopBars(page, 1, 1)
  await play(page)
  await playAt(page, 74, 0, 2)
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('paused')
  await expect.poll(async () => (await readStore(page, 'playRecords')).length).toBeGreaterThan(0)
  // The practice itself counts, with the hands practised.
  const records = await readStore<PlayRecord>(page, 'playRecords')
  expect(records.at(-1)).toMatchObject({ practising: 'both', silenced: false })
  expect(await readStore(page, 'takes')).toEqual([])

  // The button beside it starts a calibration.
  await openMidiTab(page)
  await page.getByTestId('midi-calibrate-first').click()
  await expect(page.getByTestId('calibration-running')).toBeVisible()
})

test('@midi a take is stored with the notes and loop passes played, and counted in the song', async ({
  page,
}) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await connected(page)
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
    practising: 'both',
    silenced: false,
    songId: SONG_IDS.minuet,
  })
  expect(take).toMatchObject({
    practising: 'both',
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
  const keys = songKeys(
    assignHands(song.notes, (n) => {
      const letter = letters[index.get(n.id) ?? -1]
      return letter === 'R' ? 'right' : letter === 'L' ? 'left' : null
    }),
    BarMap.fromSong(song, null),
    new TempoMap(song.ppq, song.tempoEvents),
  )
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

test('@midi the times through that could be measured are counted, once nothing plays', async ({
  page,
}) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await connected(page)
  await setLoopBars(page, 1, 1)
  await play(page)
  await playOneBar(page)
  await page.getByTestId('play-pause').click()
  await expect
    .poll(async () => (await readStore<PlayRecord>(page, 'playRecords')).map((r) => r.keptLoops))
    .toEqual([1])
})

/** Where the analysis is loaded from, which a first visit here never gets. */
const ANALYSIS = /\/assets\/analysisStore-[^/]*\.js/
const counted = async (page: Page) =>
  (await readStore<PlayRecord>(page, 'playRecords')).map((r) => r.keptLoops)

/** Plays a bar along and leaves before it's counted: while it plays, or once it's paused. */
async function leaveUncounted(page: Page, paused: boolean): Promise<void> {
  await page.route(ANALYSIS, (route) => route.abort())
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await connected(page)
  await setLoopBars(page, 1, 1)
  await play(page)
  await playOneBar(page)
  if (paused) await page.getByTestId('play-pause').click()
  await page.goto('about:blank')
  await page.unroute(ANALYSIS)
}

for (const paused of [false, true]) {
  test(`@midi @stats practice is counted on the next visit when the page is closed ${paused ? 'right after pausing' : 'while it plays'}`, async ({
    page,
  }) => {
    await leaveUncounted(page, paused)
    // Stats with "All songs": nothing there asks about one song.
    await page.goto('./#/stats')
    await expect(page.getByTestId('stats-page')).toBeVisible()
    await expect.poll(() => counted(page)).toEqual([1])
  })
}

test('@midi @player what an earlier visit left uncounted waits for the song’s first frame', async ({
  page,
}) => {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  // Of a song that isn't the player's, which asks about its own.
  const startedAt = Date.now() - 86_400_000
  const loop = { startBar: 1, endBar: 4 }
  await seedTakes(page, [
    practisedTake({
      of: 'canon',
      id: 'left',
      startedAt,
      loop,
      times: 3,
      practising: 'both',
      play: () => ({}),
    }),
  ])
  await seedPractice(page, {
    bookmarks: [],
    playRecords: [
      {
        id: 'left',
        profileId: 'default',
        sessionId: 'left',
        songId: SONG_IDS.canon,
        bookmarkId: null,
        startedAt,
        playedMs: 30_000,
        plays: 3,
        tempoPercent: 100,
        loop,
        practising: 'both',
        keptLoops: 0,
      },
    ],
  })
  await expect.poll(() => counted(page)).toEqual([3])
  const [asked, drawn] = await page.evaluate(() => [
    performance.getEntriesByType('resource').find((e) => e.name.includes('/analysisStore-'))
      ?.startTime,
    performance.getEntriesByName('pm-first-frame')[0]?.startTime,
  ])
  expect(drawn).toBeGreaterThan(0)
  expect(asked).toBeGreaterThan(drawn ?? Infinity)
})

test('@midi what an earlier visit left uncounted waits while a song plays', async ({ page }) => {
  await leaveUncounted(page, true)
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route(ANALYSIS, async (route) => {
    await released
    await route.continue()
  })
  const loaded = page.waitForResponse(ANALYSIS)
  await page.goto('./#/?stats=1')
  // The song's bars are in: a loop set before them isn't kept, and the song plays on past it.
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await setLoopBars(page, 1, 1)
  await play(page)
  release()
  await loaded
  // A bar and more goes by, which is far longer than counting one takes.
  await playAt(page, 74, 0, 2)
  expect(await readStore(page, 'takeAnalyses')).toEqual([])
  await page.getByTestId('play-pause').click()
  await expect.poll(async () => (await counted(page)).filter((n) => n === 1)).toHaveLength(1)
})

test('@midi every press is kept, however little of the loop it is, and the analysis changes nothing', async ({
  page,
}) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await connected(page)
  await setLoopBars(page, 1, 1)
  const pause = async () => {
    await page.getByTestId('play-pause').click()
    await expect(page.getByTestId('transport-state')).toHaveText('paused')
  }
  // One of nine notes, where half are needed; then one that isn't in the song at all.
  await play(page)
  await playAt(page, 74, 0, 1)
  await pause()
  const takes = () => readStore<Take>(page, 'takes')
  await expect.poll(async () => (await takes()).length).toBe(1)
  await play(page)
  await playAt(page, 99, 0.4, 1)
  await pause()
  await expect.poll(async () => (await takes()).length).toBe(2)
  const pitches = async () =>
    (await takes())
      .sort((a, b) => a.startedAt - b.startedAt)
      .map((t) => unpackTakeInput(Uint8Array.from(t.input)).notes.map((n) => n.midi))
  expect(await pitches()).toEqual([[74], [99]])

  // Neither can be measured: the records say so once it's worked out, and the takes stay.
  const before = await takes()
  await expect
    .poll(async () => (await readStore<PlayRecord>(page, 'playRecords')).map((r) => r.keptLoops))
    .toEqual([0, 0])
  await page.goto(`./#/analysis/${SONG_IDS.minuet}`)
  await expect(page.getByTestId('analysis-passage')).toContainText('not enough to measure')
  expect(await takes()).toEqual(before)
})

test('@midi a bookmark of the same song opened while playing ends the take and starts another', async ({
  page,
}) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await seedPractice(page, {
    bookmarks: [
      seedBookmark('a', 'Opening', { startBar: 1, endBar: 2 }),
      seedBookmark('b', 'Middle', { startBar: 17, endBar: 18 }),
    ],
  })
  await connected(page)
  const pick = async (name: string) => {
    await page.getByTestId('open-picker').click()
    await page.getByTestId('picker-bookmark').filter({ hasText: name }).click()
  }
  await pick('Opening')
  await page.getByTestId('picker-load').click()
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Opening')
  await play(page)
  await playAt(page, 74, 0, 1)
  await pick('Middle')
  // Loaded while it plays; a note heard just before the switch only arrives after it, as one does
  // behind the sound's delay.
  await page.evaluate(
    (name) =>
      new Promise<void>((resolve) => {
        const w = window as unknown as Seams
        const before = performance.now()
        document.querySelector<HTMLElement>('[data-testid="picker-load"]')?.click()
        const wait = () => {
          if (document.querySelector('[data-testid="hud-bookmark"]')?.textContent !== 'Middle') {
            requestAnimationFrame(wait)
            return
          }
          w.fakeMidi.send(name, [0x90, 60, 80], before - 20)
          w.fakeMidi.send(name, [0x80, 60, 0], before - 10)
          resolve()
        }
        wait()
      }),
    PIANO,
  )
  // The picker's way stays: it plays on in the new loop.
  await expect(page.getByTestId('transport-state')).toHaveText('playing')
  const middle = await page.evaluate(() =>
    (window as unknown as Seams).pianomeisterTiming.position(),
  )
  await playAt(page, 76, middle + 0.5, 1)
  await page.getByTestId('play-pause').click()
  await expect(page.getByTestId('transport-state')).toHaveText('paused')

  const stored = async () =>
    (await readStore<Take>(page, 'takes'))
      .sort((x, y) => x.startedAt - y.startedAt)
      .map((take) => ({
        bookmark: take.bookmarkId,
        loop: take.loop,
        notes: unpackTakeInput(Uint8Array.from(take.input)).notes.map((n) => n.midi),
      }))
  // The late note is written once no more can come.
  await expect.poll(stored).toEqual([
    { bookmark: 'a', loop: { startBar: 1, endBar: 2 }, notes: [74, 60] },
    { bookmark: 'b', loop: { startBar: 17, endBar: 18 }, notes: [76] },
  ])
  // Each take's clock stays inside its own loop: the jump belongs to the second.
  const [first, second] = (await readStore<Take>(page, 'takes')).sort(
    (x, y) => x.startedAt - y.startedAt,
  )
  expect(Math.max(...(first?.anchors ?? []).map((a) => a.songSec))).toBeLessThan(middle - 5)
  expect(Math.min(...(second?.anchors ?? []).map((a) => a.songSec))).toBeGreaterThan(middle - 5)
  // And no empty record in between.
  expect(await readStore(page, 'playRecords')).toHaveLength(2)
})

test('@midi no take without a note, nor with recording off', async ({ page }) => {
  await fakeMidi(page, { picked: PIANO })
  await storeMidi(page, { keepFrom: 10 })
  await page.goto('./#/?stats=1')
  await connected(page)
  const stored = async () => [
    (await readStore(page, 'playRecords')).length,
    (await readStore<Take>(page, 'takes')).map((t) => t.noteCount),
  ]
  const pause = async () => {
    await page.getByTestId('play-pause').click()
    await expect(page.getByTestId('transport-state')).toHaveText('paused')
  }
  await play(page)
  await pause()
  await expect.poll(stored).toEqual([1, []])

  // Turned off while playing: the take ends there, with what it had.
  await setLoopBars(page, 1, 1)
  await play(page)
  await playAt(page, 74, 0, 1)
  await openMidiTab(page)
  await page.getByTestId('setting-midi-record-control').click()
  await page.getByTestId('close-settings').click()
  await playAt(page, 74, 0, 1)
  await pause()
  await expect.poll(async () => (await stored())[1]).toEqual([1])

  const before = (await stored())[0] as number
  await play(page)
  await playAt(page, 74, 0, 1)
  await pause()
  await expect.poll(async () => (await stored())[0]).toBe(before + 1)
  expect((await stored())[1]).toEqual([1])
})

test('@midi the optional effects mark right and wrong keys only when on', async ({ page }) => {
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  // Practising both hands, they go by both.
  await connected(page)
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

test('@midi a press flares, and the pedal holds a released key faintly until it comes up', async ({
  page,
}) => {
  const midi = await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await connected(page)
  const shown = () => page.evaluate(() => (window as unknown as Seams).pianomeisterInput.shown())
  const C4 = 60 - 21
  await midi.send(PIANO, 0x90, 60, 80)
  expect(await shown()).toEqual({ held: [C4], sustained: [] })
  await midi.send(PIANO, 0xb0, 64, 127)
  await midi.send(PIANO, 0x80, 60, 0)
  expect(await shown()).toEqual({ held: [], sustained: [C4] })
  // Pressed again under the pedal: held, then the pedal's once more.
  await midi.send(PIANO, 0x90, 60, 80)
  expect(await shown()).toEqual({ held: [C4], sustained: [] })
  await midi.send(PIANO, 0x80, 60, 0)
  // Half way up is up.
  await midi.send(PIANO, 0xb0, 64, 63)
  expect(await shown()).toEqual({ held: [], sustained: [] })
  // Unplugged with the pedal down, nothing stays lit.
  await midi.send(PIANO, 0xb0, 64, 127)
  await midi.send(PIANO, 0x90, 64, 80)
  await midi.unplug(PIANO)
  await expect.poll(shown).toEqual({ held: [], sustained: [] })
})

test('@midi key effects follow the song, or what is played, as set', async ({ page }) => {
  const midi = await fakeMidi(page, { picked: PIANO })
  await page.addInitScript(() => {
    const raw = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
    raw.settings = { ...raw.settings, effects: { enabled: true, sparks: true, sustain: 'none' } }
    localStorage.setItem('pianomeister.settings', JSON.stringify(raw))
  })
  await page.goto('./#/?stats=1')
  await connected(page)
  const live = () =>
    page.evaluate(() => (window as unknown as Seams).pianomeisterParticles().particles.live)
  await midi.send(PIANO, 0x90, 60, 90)
  await midi.send(PIANO, 0x80, 60, 0)
  expect(await live()).toBe(0)

  await openMidiTab(page)
  await segment(page, 'midi.keyEffects', 'My playing')
  await page.getByTestId('close-settings').click()
  // Pressed until it's seen: one press's burst can be over before a slow machine looks.
  await expect(async () => {
    await midi.send(PIANO, 0x90, 60, 90)
    await midi.send(PIANO, 0x80, 60, 0)
    expect(await live()).toBeGreaterThan(0)
  }).toPass()
  // The song's notes make none now.
  await expect.poll(live).toBe(0)
  await play(page)
  await expect(page.getByTestId('hud-bars')).toBeVisible()
  await page.waitForFunction(() => (window as unknown as Seams).pianomeisterTiming.position() > 1)
  expect(await live()).toBe(0)
})

/** Keeps every oscillator started, the metronome's and calibration's clicks: the notes' true times. */
const watchClicks = (page: Page) =>
  page.addInitScript(() => {
    const clicks: Seams['clicks'] = []
    Object.assign(window, { clicks })
    const { start } = OscillatorNode.prototype
    OscillatorNode.prototype.start = function (time = 0) {
      clicks.push({ context: this.context as AudioContext, time })
      start.call(this, time)
    }
  })

/** How late the fake presses are, and how near the measured offset must be, in ms. */
const LATE_MS = 30
const MARGIN_MS = 5

test('@midi calibration runs on the highway and sets the input offset', async ({ page }) => {
  test.setTimeout(90_000)
  await watchClicks(page)
  await fakeMidi(page, { picked: PIANO })
  await page.goto('./#/?stats=1')
  await connected(page)
  /**
   * Presses C4 for the notes after the first `skip`. Each press is stamped LATE_MS after its note
   * was at the speakers, worked out here from the click's audio time and the browser's output
   * timestamp, not through the app. When the press is really sent doesn't matter, so neither does
   * a slow machine; an offset that counts the output latency twice is far outside the margin.
   */
  const pressAlong = (skip: number) =>
    page.evaluate(
      ([name, from, late]) => {
        const w = window as unknown as Seams
        for (const { context, time } of w.clicks.slice(from)) {
          /** When this click is heard, on the page's clock. */
          const heard = () => {
            const { contextTime = 0, performanceTime = 0 } = context.getOutputTimestamp()
            if (contextTime <= 0) throw new Error('no output timestamp')
            return performanceTime + (time - contextTime) * 1000
          }
          setTimeout(
            () => {
              const at = heard() + late
              w.fakeMidi.send(name, [0x90, 60, 80], at)
              w.fakeMidi.send(name, [0x80, 60, 0], at)
            },
            heard() + late - performance.now(),
          )
        }
      },
      [PIANO, skip, LATE_MS] as const,
    )
  const line = page.getByTestId('calibration-line')
  const offset = page.getByTestId('setting-midi-inputOffset-value')
  const start = async (skip: number) => {
    await page.evaluate(() => ((window as unknown as Seams).clicks.length = 0))
    await page.getByTestId('calibrate').click()
    await page.waitForFunction(() => (window as unknown as Seams).clicks.length === 12)
    await pressAlong(skip)
  }

  // Esc and the × cancel, back to the settings with nothing changed.
  await openMidiTab(page)
  await expect(line).toContainText('Press C4 along with notes on the highway')
  await page.getByTestId('calibrate').click()
  await expect(page.getByTestId('calibration-running')).toBeVisible()
  await expect(page.getByTestId('settings-window')).toBeHidden()
  await expect(page.getByTestId('hud-title')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(line).toContainText('Press C4 along')
  await page.getByTestId('calibrate').click()
  await page.getByTestId('calibration-cancel').click()
  await expect(line).toContainText('Press C4 along')
  await expect(page.getByTestId('calibration-chart')).toHaveCount(0)

  // The practice notes need no press, the others do.
  await start(6)
  await expect(line).toContainText('Not every note got a press', { timeout: 20_000 })
  await expect(page.getByTestId('calibration-press')).toHaveCount(8)
  await expect(page.getByTestId('calibration-press').first()).toContainText('no press')
  await expect(offset).toHaveText('0 ms')

  await start(4)
  await expect(line).toContainText('Set to', { timeout: 20_000 })
  const ms = Number.parseInt((await offset.textContent()) ?? '', 10)
  expect(Math.abs(ms - LATE_MS), `${ms} ms`).toBeLessThanOrEqual(MARGIN_MS)
  await expect(setting(page, 'midi.inputOffset')).toHaveAttribute('data-changed', 'true')

  // The song is back, and nothing of it was practice.
  await page.getByTestId('close-settings').click()
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  expect(await readStore(page, 'playRecords')).toEqual([])
  expect(await readStore(page, 'takes')).toEqual([])
})

/** Design rule 1 on the tightest sideways phone, in the widest meter (4/4). */
test.describe('on a phone held sideways', () => {
  test.use({ viewport: { width: 700, height: 340 }, hasTouch: true, isMobile: true })

  test('@midi @touch playing along and calibrating keep out of the protected zone', async ({
    page,
  }) => {
    const midi = await fakeMidi(page, { picked: PIANO })
    await page.goto('./#/?stats=1')
    await connected(page)
    const counter = page.getByTestId('hud-bar-beat')
    const before = await counter.boundingBox()
    const settings = async () => {
      await page.getByTestId('open-app-drawer').click()
      await page.getByTestId('drawer-settings').click()
      await page.getByTestId('tab-midi').click()
    }
    await settings()
    await segment(page, 'midi.practising', 'Right')
    await page.getByTestId('close-settings').click()
    await expect(page.getByTestId('hud-playing-along')).toBeVisible()
    // The line pushes nothing down towards the highway.
    const after = await counter.boundingBox()
    expect((after?.y ?? NaN) - (before?.y ?? NaN)).toBeLessThan(1)

    await settings()
    await page.getByTestId('calibrate').click()
    await expect(page.getByTestId('calibration-status')).toHaveAttribute('data-landed', /^[1-9]/)
    const zone = await page.evaluate(() =>
      (window as unknown as { pianomeisterZone(): ProtectedZone | null }).pianomeisterZone(),
    )
    if (zone === null) throw new Error('no zone')
    for (const part of [
      page.getByTestId('calibration-running'),
      page.getByTestId('calibration-cancel'),
    ]) {
      const box = await part.boundingBox()
      if (box === null) throw new Error('not shown')
      const { x, y, width, height } = box
      expect(
        boxMeetsZone({ left: x, top: y, right: x + width, bottom: y + height }, zone),
        JSON.stringify(box),
      ).toBe(false)
    }
    // Unplugged, there is nothing to calibrate: back to the settings.
    await midi.unplug(PIANO)
    await expect(page.getByTestId('calibration-running')).toHaveCount(0)
    await expect(page.getByTestId('calibrate')).toBeDisabled()
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })

  test('@midi @touch calibration comes back to the tab it was started from', async ({ page }) => {
    await fakeMidi(page, { picked: PIANO })
    await page.goto('./#/?stats=1')
    await connected(page)
    await page.getByTestId('open-app-drawer').click()
    await page.getByTestId('app-drawer').getByText('Settings', { exact: true }).click()
    await page.getByTestId('tab-midi').click()
    await page.getByTestId('calibrate').click()
    await expect(page.getByTestId('calibration-running')).toBeVisible()
    await page.getByTestId('calibration-cancel').click()
    await expect(page.getByTestId('calibrate')).toBeInViewport()
  })

  test('@midi @touch the hand practised shows in the song info, from a stored You play too', async ({
    page,
  }) => {
    // Milestone 17's setting, stored up to v17: that hand, silenced.
    await storeMidi(page, { youPlay: 'left' }, 17)
    await fakeMidi(page, { picked: PIANO })
    await page.goto('./#/')
    await expect(page.getByTestId('hud-playing-along')).toHaveText(
      'Practising left hand · silenced',
    )
    await page.getByTestId('open-tools-drawer').click()
    await expect(page.getByTestId('tools-loop')).toBeVisible()
    await expect(page.getByText('Practising', { exact: false })).toHaveCount(1)
  })
})
