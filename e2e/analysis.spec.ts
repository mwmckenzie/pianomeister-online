import type { Page } from '@playwright/test'

import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import type { StoredAnalysis } from '../src/data/StoredAnalysis'
import { chartTextFaults } from './chartTextFaults'
import { expect, test } from './fixtures'
import { asRows, practisedTake } from './practisedTakes'
import { readStore, SONG_IDS } from './support'

/** The practice analysis (milestone 18), from takes made up by rules. No sound. */
const NOW = Date.UTC(2026, 11, 16, 18, 0)
const LOOP = { startBar: 1, endBar: 4 }

/** Writes takes into the app's database as it keeps them, bytes and all. */
async function seedTakes(page: Page, takes: Parameters<typeof asRows>[0]): Promise<void> {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('pianomeister')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('takes', 'readwrite')
          for (const { hands, input, ...row } of rows) {
            const bytes = { hands: Uint8Array.from(hands), input: Uint8Array.from(input) }
            tx.objectStore('takes').put({ ...row, ...bytes })
          }
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
          tx.onerror = () => reject(tx.error)
        }
      }),
    asRows(takes),
  )
}

async function analyse(page: Page): Promise<void> {
  await page.getByTestId('analyse').click()
  await expect(page.getByTestId('analysis-took')).toBeVisible()
  await expect(page.getByTestId('analyse')).toBeEnabled()
}

test('@analysis the debug page shows the measures of the takes, and keeps them', async ({
  page,
}) => {
  await page.goto('./#/debug')
  await page.getByTestId('fixture-select').selectOption({ label: 'Minuet in G' })
  await expect(page.getByTestId('debug-analysis')).toBeVisible()
  // Milestone 17 recorded without a calibration too, at an offset of 0.
  const { practising: _, ...old } = practisedTake({
    id: 'old',
    startedAt: NOW + 2000,
    loop: LOOP,
    times: 3,
    practising: 'both',
    play: () => ({ late: 150 }),
  })
  await seedTakes(page, [
    // Bar 3 is late, and one time through in four is hardly played.
    practisedTake({
      id: 'right',
      startedAt: NOW,
      loop: LOOP,
      times: 8,
      tempoPercent: 75,
      play: (note, time) =>
        time % 4 === 3 && note.bar > 1 ? null : { late: note.bar === 3 ? 60 : 10 },
    }),
    practisedTake({
      id: 'both',
      startedAt: NOW + 1000,
      loop: LOOP,
      times: 4,
      practising: 'both',
      play: (note) => ({ late: note.hand === 'left' ? 25 : 0 }),
    }),
    { ...old, youPlay: 'none' },
    // Calibrated, it counts: both hands, as none was silent.
    { ...old, id: 'calibrated', youPlay: 'none', inputOffsetMs: 5 },
  ])
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await analyse(page)

  await expect(page.getByTestId('analysis-took')).toContainText('3 takes')
  const passage = page.getByTestId('analysis-passage')
  await expect(passage.locator('option')).toHaveText([
    'Bars 1–4, right: 6 measured, 2 below, 0 not lined up',
    'Bars 1–4, both: 7 measured, 0 below, 0 not lined up',
  ])
  const bars = page.getByTestId('analysis-bars').locator('tbody tr')
  await expect(bars).toHaveCount(4)
  await expect(bars.nth(0)).toContainText('10.0 ±0.0')
  await expect(bars.nth(2)).toContainText('60.0 ±0.0')
  await expect(page.getByTestId('analysis-loops').locator('tbody tr')).toHaveCount(6)
  await expect(page.getByTestId('analysis-notes').locator('tbody tr')).toHaveCount(18)

  await passage.selectOption({ index: 1 })
  // All, and each hand.
  await expect(bars).toHaveCount(12)
  await expect(page.getByTestId('analysis-all')).toContainText('Left after right, ms25.0')

  // Kept beside the takes: the same again needs no working out, and leaves the rows alone.
  const rows = await readStore<StoredAnalysis>(page, 'takeAnalyses')
  expect(rows.map((r) => [r.takeId, r.songId, r.loops.length]).sort()).toEqual([
    ['both', SONG_IDS.minuet, 4],
    ['calibrated', SONG_IDS.minuet, 3],
    ['right', SONG_IDS.minuet, 6],
  ])
  await analyse(page)
  expect(await readStore(page, 'takeAnalyses')).toEqual(rows)
  expect(errors).toEqual([])
})

const DAY = 86_400_000
/** Three days of the right hand, getting steadier and faster; then once both hands. */
const PRACTICE = [
  ...[60, 70, 80].map((tempoPercent, day) =>
    practisedTake({
      id: `right-${day}`,
      startedAt: NOW + day * DAY,
      loop: LOOP,
      times: 6,
      tempoPercent,
      // Bar 3 late; the steadiness grows day by day.
      play: (note, time) => ({
        late: (note.bar === 3 ? 60 : 0) + (((note.midi + time) % 5) - 2) * (30 - day * 10),
      }),
    }),
  ),
  practisedTake({
    id: 'both',
    startedAt: NOW - DAY,
    loop: LOOP,
    times: 4,
    practising: 'both',
    play: (note) => ({ late: note.hand === 'left' ? 25 : 0 }),
  }),
]

async function openAnalysis(page: Page, takes: Parameters<typeof asRows>[0]): Promise<void> {
  await page.clock.setFixedTime(NOW + 3 * DAY)
  await page.goto('./#/debug')
  await expect(page.getByTestId('fixture-select')).toBeVisible()
  await seedTakes(page, takes)
  await page.goto(`./#/analysis/${SONG_IDS.minuet}`)
}

test('@analysis a song lists its passages; a passage shows its bars, notes and presses by lens', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await openAnalysis(page, PRACTICE)
  const rows = page.getByTestId('analysis-passage')
  // The most recent first; the hands are named, as the bars are the same.
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText('Bars 1–4 · right hand')
  await expect(rows.nth(0)).toContainText('18 loops')
  await expect(rows.nth(1)).toContainText('Bars 1–4 · both hands')

  await rows.nth(0).click()
  const bars = page.getByTestId('passage-bars')
  await expect(bars).toHaveAttribute('data-lens', 'attack')
  await expect(page.getByTestId('analysis-headline')).toContainText('attack spread at 80%')
  await expect(page.getByTestId('analysis-headline')).toContainText('18 loops in 3 sessions')
  // Bar 3 is late: its figure says so, and its notes are coloured late, not grey.
  await expect(bars.getByTestId('bar-3').getByTestId('bar-figure')).toContainText('60 ms late')
  await expect(bars.getByTestId('bar-1').getByTestId('bar-figure')).toContainText('on time')
  const fills = await bars
    .getByTestId('lens-note')
    .evaluateAll((notes) => notes.map((n) => n.getAttribute('data-fill')))
  expect(fills.every((f) => f !== null && f !== 'transparent')).toBe(true)
  // One dot a press: up to 18 notes in each of 18 loops, less the few too late to match.
  const dots = await bars.getByTestId('press-dot').count()
  expect(dots).toBeGreaterThan(18 * 17)
  expect(dots).toBeLessThanOrEqual(18 * 18)

  await page.getByTestId('analysis-lens').getByText('Release', { exact: true }).click()
  await expect(bars).toHaveAttribute('data-lens', 'release')
  await expect(bars.getByTestId('bar-1').getByTestId('bar-figure')).toContainText('in time')
  await page.getByTestId('analysis-lens').getByText('Tempo', { exact: true }).click()
  await expect(bars.getByTestId('tempo-middle')).toBeVisible()
  // Practising one hand: hands together isn't a lens.
  await expect(page.getByTestId('analysis-lens').getByText('Hands together')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('@analysis every view over time draws, the first three and those behind More', async ({
  page,
}) => {
  await openAnalysis(page, PRACTICE)
  await page.getByTestId('analysis-passage').first().click()
  for (const kind of ['line', 'best', 'holds']) {
    await expect(page.getByTestId(`over-time-${kind}`)).toBeVisible()
  }
  // Steady enough at every tempo but the first: it holds at the fastest.
  await expect(page.getByTestId('holds-at')).toContainText('Holds at 80%')
  await expect(page.getByTestId('analysis-more')).toHaveCount(0)
  await page.getByTestId('analysis-more-toggle').click()
  for (const kind of ['period', 'pernote', 'holdline', 'below', 'small']) {
    await expect(page.getByTestId(`over-time-${kind}`)).toBeVisible()
  }
  await expect(page.getByTestId('analysis-session')).toHaveCount(3)
})

test('@analysis with one session, only the bars; from the song details; nothing in the player', async ({
  page,
}) => {
  await openAnalysis(page, PRACTICE.slice(3))
  await page.getByTestId('analysis-passage').first().click()
  await expect(page.getByTestId('analysis-few')).toContainText('Only 4 loops so far')
  await expect(page.getByTestId('analysis-more-toggle')).toHaveCount(0)
  await expect(page.getByTestId('over-time-line')).toHaveCount(0)
  // Both hands: their lens is there, and the left lands 25 ms after the right.
  await page.getByTestId('analysis-lens').getByText('Hands together', { exact: true }).click()
  await expect(
    page.getByTestId('passage-bars').getByTestId('bar-1').getByTestId('bar-figure'),
  ).toContainText('left 25 ms after')

  await page.goto('./#/library')
  await page.getByTestId('song-row').filter({ hasText: 'Minuet in G' }).first().click()
  await page.getByTestId('details-analysis').click()
  await expect(page.getByTestId('analysis-passage')).toHaveCount(1)
  await page.getByTestId('analysis-close').click()
  await expect(page.getByTestId('analysis')).toHaveCount(0)
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toBeVisible()
  await expect(page.locator('[data-testid^="analysis"], [data-testid="passage-bars"]')).toHaveCount(
    0,
  )
})

test('@analysis measures take the menu colours; where early and late are drawn, nothing else is coloured', async ({
  page,
}) => {
  // Orchid: Secondary is blue, the colour of early.
  await page.addInitScript(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({
      version: SETTINGS_VERSION,
      settings: { appearance: { primary: '#D3A6FF', secondary: '#8AB4FF' } },
    }),
  )
  await openAnalysis(page, PRACTICE)
  await page.getByTestId('analysis-passage').first().click()
  const line = page.getByTestId('over-time-line').locator('.ln').first()
  await expect(line).toHaveCSS('stroke', 'rgb(138, 180, 255)')
  // The dots are early or late only; the middle marks white.
  const bars = page.getByTestId('passage-bars')
  const fills = await bars
    .getByTestId('press-dot')
    .evaluateAll((dots) => [...new Set(dots.map((d) => d.getAttribute('fill')))].sort())
  expect(fills).toEqual(['#6393ea', '#d0853f'])
  await expect(bars.locator('.mid').first()).toHaveCSS('stroke', 'rgb(255, 255, 255)')
  // Loudness, beside Attack, stays neutral: no blue that could read as early.
  await page.getByTestId('analysis-lens').getByText('Loudness', { exact: true }).click()
  await expect(bars.getByTestId('press-dot').first()).toHaveAttribute('fill', '#dfe4ee')
  // Tempo is a measure only: its middle line takes Secondary.
  await page.getByTestId('analysis-lens').getByText('Tempo', { exact: true }).click()
  await expect(bars.getByTestId('tempo-middle')).toHaveCSS('stroke', 'rgb(138, 180, 255)')
})

test('@analysis each time through says how it started and drifted, or that it could not be lined up', async ({
  page,
}) => {
  // At 50%: ahead by 5%; late and caught up; random keys; hardly anything.
  const beat = 60_000 / 126 / 0.5
  await openAnalysis(page, [
    practisedTake({
      id: 'times',
      startedAt: NOW,
      loop: { startBar: 1, endBar: 8 },
      times: 4,
      tempoPercent: 50,
      play: (note, time) => {
        const ms = note.startSec * 2000
        if (time === 0) return { late: ms / 1.05 - ms }
        if (time === 1) return { late: Math.max(0, 700 - ms * 0.08) }
        if (time === 2) return { late: ((note.midi * 7919 + Math.round(ms)) % 11) * beat * 0.31 }
        return note.bar === 1 ? {} : null
      },
    }),
  ])
  await page.getByTestId('analysis-passage').first().click()
  const rows = page.getByTestId('analysis-time')
  // The newest first.
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(0)).toContainText('Too little played to measure')
  await expect(rows.nth(1)).toContainText("Couldn't line this one up")
  // Nothing beside the sentence but when it was and its tempo.
  await expect(rows.nth(1)).toHaveText(/^\s*\d\d:\d\d\s*50%\s*Couldn't line this one up\s*$/)
  await expect(rows.nth(2)).toContainText('late')
  await expect(rows.nth(2)).toContainText('then caught up')
  await expect(rows.nth(3)).toContainText(
    /then ran ahead: .+ s by the end \((4\.[5-9]|5\.[0-5])% fast\)/,
  )
  await expect(page.getByTestId('analysis-session')).toContainText(
    '2 measured, 1 too short, 1 not lined up',
  )
})

/** Four loops running 12% ahead, then a day later two more: too few for a session to count. */
const AHEAD = [4, 2].map((times, day) =>
  practisedTake({
    id: `ahead-${day}`,
    startedAt: NOW + day * DAY,
    loop: { startBar: 1, endBar: 8 },
    times,
    tempoPercent: 75,
    practising: 'both',
    play: (note) => ({ late: (note.startSec * 1000 * (1 / 1.12 - 1)) / 0.75 }),
  }),
)

for (const [size, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 360, height: 760 }],
] as const) {
  test(`@analysis no chart text overlaps or leaves its box on any tab, with 1, 2 or 3 sessions: ${size}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    const twoSessions = [0, 1].map((day) =>
      practisedTake({
        id: `two-${day}`,
        startedAt: NOW + day * DAY + 3_600_000,
        loop: { startBar: 5, endBar: 8 },
        times: 4,
        play: (note, time) => ({ late: ((note.midi + time) % 5) * 12 }),
      }),
    )
    await openAnalysis(page, [...PRACTICE, ...AHEAD, ...twoSessions])
    const rows = page.getByTestId('analysis-passage')
    await expect(rows).toHaveCount(4)
    await rows.first().click()
    // Once opened, the further comparisons stay open from passage to passage.
    await page.getByTestId('analysis-more-toggle').click()
    await expect(page.getByTestId('analysis-more')).toBeVisible()
    await page.goBack()
    await expect(rows).toHaveCount(4)
    const keys = await rows.evaluateAll((all) =>
      all.map((row) => row.getAttribute('data-key') ?? ''),
    )

    for (const key of keys) {
      await page.locator(`[data-key="${key}"]`).click()
      await expect(page.getByTestId('passage-bars')).toBeVisible()
      for (const tab of await page.getByTestId('analysis-lens').getByRole('radio').all()) {
        await tab.click()
        await expect(tab).toHaveAttribute('data-state', 'on')
        expect(await chartTextFaults(page), `${key}, ${await tab.innerText()}`).toEqual([])
      }
      await page.goBack()
    }
    expect(errors).toEqual([])
  })
}

test('@analysis presses far ahead are on the chart, and the figures name the session they are of', async ({
  page,
}) => {
  await openAnalysis(page, AHEAD)
  await page.getByTestId('analysis-passage').first().click()
  await expect(page.getByTestId('headline-when')).toHaveText('on 16 Dec')
  await expect(page.getByTestId('analysis-left-out')).toHaveText(
    "17 Dec isn't compared: 2 loops measured, and a session needs 3.",
  )
  await expect(page.getByTestId('best-key')).toContainText('16 Dec, 75%')
  // Once 200 ms either way was all there was, and most dots sat on its edge.
  const heights = await page
    .getByTestId('press-dot')
    .evaluateAll((dots) => dots.map((d) => d.getAttribute('cy')))
  const highest = [...heights].sort((a, b) => Number(a) - Number(b))[0]
  expect(heights.filter((y) => y === highest).length).toBeLessThan(heights.length / 10)
  // One session that counts: no line over time to draw.
  await page.getByTestId('analysis-more-toggle').click()
  await expect(page.getByTestId('over-time-small')).toContainText('Shows once')
})

test('@analysis @library the details offer the analysis below Bookmarks, only with a measured loop', async ({
  page,
}) => {
  // Takes, but hardly anything played in them.
  const short = practisedTake({
    id: 'short',
    startedAt: NOW,
    loop: LOOP,
    times: 3,
    play: (note) => (note.bar === 1 ? {} : null),
  })
  await openAnalysis(page, [short])
  await expect(page.getByTestId('analysis-passage')).toHaveCount(1)
  const row = page.getByTestId('song-row').filter({ hasText: 'Minuet in G' }).first()
  await page.goto('./#/library')
  await row.click()
  await expect(page.getByTestId('details-takes')).toHaveText('1 take recorded')
  // What the takes hold is known by now: the page above worked it out and kept it.
  await expect(page.getByTestId('details-play')).toBeVisible()
  await expect(page.getByTestId('details-analysis')).toHaveCount(0)

  await seedTakes(page, PRACTICE)
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 360, height: 760 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('./#/')
    await page.goto('./#/library')
    await row.click()
    const button = await page.getByTestId('details-analysis').boundingBox()
    const above = await page.getByTestId('details-bookmarks').boundingBox()
    expect(button?.x).toBeCloseTo(above?.x ?? -1, 0)
    expect(button?.width).toBeCloseTo(above?.width ?? -1, 0)
    expect(button?.y).toBeGreaterThanOrEqual((above?.y ?? 0) + (above?.height ?? 0))
  }
})
