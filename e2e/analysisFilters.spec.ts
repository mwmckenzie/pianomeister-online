import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { openAnalysis } from './openAnalysis'
import { practisedTake } from './practisedTakes'
import { choose, readStore, seedPractice, SONG_IDS } from './support'

/** The passage page's filters (milestone 19), from takes made up by rules. No sound. */
const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 30, 12, 0)
const LENSES = ['Attack', 'Release', 'Tempo', 'Pedal', 'Loudness', 'Hands together', 'Chords']

/** Loops over bars 1–4 with both hands, each press up to `wobble` ms off. */
function practice(day: number, tempoPercent: number, times: number, wobble: number, minute = 0) {
  return practisedTake({
    id: `${day}-${tempoPercent}`,
    startedAt: NOW - day * DAY + minute * 60_000,
    loop: { startBar: 1, endBar: 4 },
    times,
    tempoPercent,
    practising: 'both',
    pedals: [
      { at: 5000, value: 127 },
      { at: 20_000, value: 0 },
    ],
    play: (note, time) => ({
      late: ((((note.midi * 7 + time * 3) % 9) - 4) / 4) * wobble,
      velocity: 60 + ((note.midi + time) % 20),
    }),
  })
}
/** Five sessions: 20 Nov, 10, 25, 27 and 29 Dec. */
const PRACTICE = [
  practice(40, 75, 45, 100),
  practice(40, 80, 2, 100, 10),
  practice(20, 60, 3, 90),
  practice(20, 75, 5, 90, 3),
  practice(5, 75, 6, 70),
  practice(3, 70, 2, 70),
  practice(1, 75, 8, 40),
  practice(1, 80, 4, 50, 4),
  practice(1, 85, 2, 50, 8),
]

async function openPassage(page: Page): Promise<void> {
  await openAnalysis(page, PRACTICE, NOW)
  await page.getByTestId('analysis-passage').first().click()
  await expect(page.getByTestId('passage-filters')).toBeVisible()
}
const option = (page: Page, row: 'session' | 'tempo' | 'compare', name: string) =>
  page.getByTestId(`filter-${row}`).getByRole('button', { name, exact: true })
const own = (page: Page) => page.getByTestId('figure-primary')
const earlier = (page: Page) => page.getByTestId('figure-before')
const dots = (page: Page, primary: boolean) =>
  page.locator(`[data-testid="press-dot"][data-primary="${primary}"]`)
const openLens = (page: Page, name: string) =>
  page.getByTestId('analysis-lens').getByText(name, { exact: true }).click()

test('@analysis the filters open on the latest session, its usual tempo and 30 days; each can be changed', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await openPassage(page)
  await expect(own(page)).toContainText(/29 Dec \d\d:\d\d at 75% · 8 measured times through/)
  await expect(earlier(page)).toContainText(
    /Earlier at 75%, the 30 days before · 11 times through · \d+ ms higher than this session/,
  )
  await expect(page.getByTestId('filter-count')).toHaveText('3 earlier sessions')
  await expect(page.getByTestId('filter-session').getByRole('button')).toHaveText([
    '29 Dec',
    '27 Dec',
    '25 Dec',
    '10 Dec',
    'Pick a session… (5)',
  ])

  // A tempo with too little is there, but can't be picked.
  await expect(page.getByTestId('filter-tempo').getByRole('button')).toHaveText([
    '75% · 8',
    '80% · 4',
    '85% · 2 (too few)',
  ])
  await expect(option(page, 'tempo', '85% · 2 (too few)')).toBeDisabled()
  await option(page, 'tempo', '80% · 4').click()
  await expect(own(page)).toContainText('at 80% · 4 measured times through')
  await expect(earlier(page)).toContainText('No earlier times through at 80% in the 30 days before')
  await expect(dots(page, false)).toHaveCount(0)

  // Two at this tempo: drawn, but too few for a figure.
  await option(page, 'compare', '90 days').click()
  await expect(earlier(page)).toContainText('· 2 times through: a figure needs 3')
  await expect(earlier(page)).toContainText('–')
  expect(await dots(page, false).count()).toBeGreaterThan(20)

  await option(page, 'compare', 'Nothing').click()
  await expect(earlier(page)).toContainText('Not compared: choose a time range below')
  await expect(page.getByTestId('filter-count')).toHaveCount(0)
  // Only this session below, at every tempo it played.
  await expect(page.getByTestId('analysis-time')).toHaveCount(14)
  await expect(page.getByTestId('how-to-read')).not.toContainText('faint')
  // The one before still comes from all the practice before it.
  await option(page, 'tempo', '75% · 8').click()
  await expect(page.getByTestId('best-key')).toContainText('25 Dec, 75%')

  // All the earlier ones: more than are drawn.
  await option(page, 'compare', 'All earlier').click()
  await expect(earlier(page)).toContainText('Earlier at 75%, all earlier sessions · 56 times')
  await expect(page.getByTestId('chart-key')).toContainText(
    'Of the earlier times through, the newest 40 are drawn.',
  )
  await openLens(page, 'Tempo')
  const lines = page.getByTestId('tempo-line')
  await expect(lines).toHaveCount(48)
  await expect(page.locator('[data-testid="tempo-line"].primary')).toHaveCount(8)

  // Folded, it says what it's set to.
  await page.getByTestId('filters-toggle').click()
  await expect(page.getByTestId('filters-summary')).toHaveText(
    /^29 Dec \d\d:\d\d at 75% · compared with all earlier sessions$/,
  )
  await expect(page.getByTestId('filter-session')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('@analysis the lists pick the session, and a passage opens on its latest again', async ({
  page,
}) => {
  await openPassage(page)
  await page.getByTestId('filter-list-toggle').click()
  const rows = page.getByTestId('filter-list').getByRole('button')
  await expect(rows).toHaveCount(5)
  await expect(rows.last()).toHaveText(/20 Nov \d\d:\d\d\s*47 times through\s*75%, 80%/)
  await rows.last().click()
  await expect(own(page)).toContainText(/20 Nov \d\d:\d\d at 75% · 45 measured/)
  // Older than the four with a button: it has one while it's picked.
  await expect(page.getByTestId('filter-list')).toHaveCount(0)
  await expect(option(page, 'session', '20 Nov')).toHaveAttribute('data-state', 'on')

  const sessions = page.getByTestId('analysis-session')
  await expect(sessions).toHaveCount(5)
  await sessions.filter({ hasText: '29 Dec' }).click()
  await expect(own(page)).toContainText('29 Dec')
  await expect(sessions.nth(0)).toContainText(/primary\s*75–85%/)
  await expect(sessions.nth(1)).toContainText('compared')
  await expect(sessions.nth(4)).not.toContainText('compared')

  await option(page, 'session', '10 Dec').click()
  await option(page, 'compare', '7 days').click()
  await expect(earlier(page)).toContainText('No earlier times through at 75% in the 7 days before')
  await page.goBack()
  await page.getByTestId('analysis-passage').first().click()
  await expect(own(page)).toContainText('29 Dec')
  await expect(option(page, 'compare', '30 days')).toHaveAttribute('data-state', 'on')
})

test('@analysis a session with nothing to measure keeps the page, without marks', async ({
  page,
}) => {
  await openPassage(page)
  const notes = await page.getByTestId('lens-note').count()
  await option(page, 'session', '27 Dec').click()
  await expect(page.getByTestId('nothing-to-measure')).toHaveText(
    /Too little measured playing in this session to analyse\.\s*A tempo needs at least 3 measured\s+times through\. Pick another session below\./,
  )
  await expect(own(page)).toContainText(/–\s*Nothing to measure in 27 Dec/)
  await expect(option(page, 'tempo', '70% · 2 (too few)')).toBeDisabled()
  await page.getByTestId('analysis-more-toggle').click()
  const none = 'this session has no tempo with three measured times through.'
  await expect(page.getByTestId('over-time-best')).toHaveText(`Nothing to compare: ${none}`)
  for (const kind of ['period', 'pernote', 'small']) {
    await expect(page.getByTestId(`over-time-${kind}`)).toHaveText(none.replace('this', 'This'))
  }
  for (const name of LENSES) {
    await openLens(page, name)
    await expect(page.getByTestId('nothing-to-measure')).toBeVisible()
    await expect(page.getByTestId('lens-note')).toHaveCount(notes)
    await expect(page.getByTestId('press-dot')).toHaveCount(0)
    await expect(page.getByTestId('bar-2').getByTestId('bar-figure')).toHaveText('–')
  }
  await option(page, 'session', '25 Dec').click()
  await expect(page.getByTestId('nothing-to-measure')).toHaveCount(0)
})

for (const [width, height] of [
  [1280, 900],
  [390, 844],
  [360, 760],
] as const) {
  test(`@analysis the chart and the filters stay where they are, whatever is picked: ${width} px`, async ({
    page,
  }) => {
    test.slow()
    await page.setViewportSize({ width, height })
    await openPassage(page)
    const body = page.getByTestId('analysis-body')
    /** What's on the page is what was picked: the work is done and the figures name the session. */
    const shown = async (session: string) => {
      await expect(own(page)).toContainText(session)
      await expect(body).toHaveAttribute('data-loading', 'false')
    }
    /** Both from the top of the page's own content. */
    const places = () =>
      body.evaluate((el) => {
        const top = el.getBoundingClientRect().top
        return ['passage-bars', 'passage-filters'].map((id) => {
          const box = el.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
          return box === undefined ? null : Math.round((box.top - top) * 10) / 10
        })
      })
    for (const lens of LENSES) {
      await openLens(page, lens)
      const seen = new Set<string>()
      const states = new Set<string>()
      for (const session of ['29 Dec', '27 Dec', '10 Dec']) {
        await option(page, 'session', session).click()
        await shown(session)
        for (const range of ['Nothing', '30 days', 'All earlier']) {
          await option(page, 'compare', range).click()
          await expect(option(page, 'compare', range)).toHaveAttribute('data-state', 'on')
          await shown(session)
          seen.add(JSON.stringify(await places()))
          states.add(`${await own(page).innerText()} ${await earlier(page).innerText()}`)
        }
      }
      expect([...seen], lens).toHaveLength(1)
      // They were different pages: a session with nothing says the same of both ranges.
      expect(states.size, lens).toBeGreaterThanOrEqual(7)
    }
    // Nothing leaves the page sideways.
    const wide = await body.evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(wide).toBeLessThanOrEqual(0)
  })
}

test('@analysis a comparison with nothing to draw says what it needs', async ({ page }) => {
  await openPassage(page)
  await page.getByTestId('analysis-more-toggle').click()
  await option(page, 'tempo', '80% · 4').click()
  const view = (kind: string) => page.getByTestId(`over-time-${kind}`)
  for (const kind of ['period', 'pernote']) {
    await expect(view(kind)).toHaveText(
      'Shows once there are at least three earlier times through at 80% in the time range.',
    )
  }
  await expect(view('small')).toHaveText(
    'Shows once the time range has another session with three measured times through at 80%.',
  )
  await option(page, 'compare', 'Nothing').click()
  for (const kind of ['period', 'pernote', 'small']) {
    await expect(view(kind)).toHaveText('Choose a time range above to compare with.')
  }
})

test('@analysis one hand alone has the Chords tab where that hand has chords', async ({ page }) => {
  // The Minuet's left hand opens with a chord; its right hand has none in these bars.
  const take = (practising: 'left' | 'right', day: number) =>
    practisedTake({
      id: practising,
      startedAt: NOW - day * DAY,
      loop: { startBar: 1, endBar: 4 },
      times: 4,
      practising,
      play: (note) => ({ late: note.midi % 7 }),
    })
  await openAnalysis(page, [take('left', 1), take('right', 2)], NOW)
  const tabs = page.getByTestId('analysis-lens')
  await page.getByTestId('analysis-passage').filter({ hasText: 'right hand' }).click()
  await expect(tabs.getByRole('button')).toHaveText(LENSES.slice(0, 5))
  await page.goBack()
  await page.getByTestId('analysis-passage').filter({ hasText: 'left hand' }).click()
  await expect(tabs.getByRole('button')).toHaveText([...LENSES.slice(0, 5), 'Chords'])
  await openLens(page, 'Chords')
  await expect(page.getByTestId('chord-row')).toHaveCount(4)
})

test('@analysis the list of passages has a selector of the songs with something measured', async ({
  page,
}) => {
  const take = (id: string, of: 'minuet' | 'canon', play: () => object | null = () => ({})) =>
    practisedTake({
      id,
      of,
      startedAt: NOW - DAY,
      loop: { startBar: 1, endBar: 4 },
      times: 4,
      practising: 'both',
      play,
    })
  // The Invention has a take too, but nothing in it could be measured.
  const unmeasured = { ...take('none', 'minuet', () => null), songId: SONG_IDS.invention }
  await openAnalysis(page, [take('m', 'minuet'), take('c', 'canon'), unmeasured], NOW)
  const select = page.getByTestId('analysis-song')
  await expect(select).toHaveText('Minuet in G')
  // All the songs asked about: the one without is known to be.
  await expect.poll(async () => (await readStore(page, 'takeAnalyses')).length).toBe(3)
  await select.click()
  // By title, as in Stats, and no "All songs".
  await expect(page.getByRole('option')).toHaveText(['Canon in D', 'Minuet in G'])
  await page.getByRole('option', { name: 'Canon in D' }).click()
  await expect(page).toHaveURL(new RegExp(`#/analysis/${SONG_IDS.canon}$`))
  await expect(page.getByRole('heading', { name: 'Canon in D' })).toBeVisible()
  await expect(select).toHaveText('Canon in D')
  await page.getByTestId('analysis-passage').click()
  await expect(page.getByTestId('figure-primary')).toContainText('4 measured times through')
  // A passage's own page doesn't have it; × leads back to the song's list, then out of the page.
  await expect(select).toHaveCount(0)
  await page.getByTestId('analysis-close').click()
  await expect(select).toHaveText('Canon in D')
  await page.getByTestId('analysis-close').click()
  await expect(page.getByTestId('analysis')).toHaveCount(0)
})

/** Both songs have a take, but only the Minuet's has loops that could be measured. */
async function openWithBothSongs(page: Page): Promise<void> {
  const take = { startedAt: NOW, loop: { startBar: 1, endBar: 4 }, times: 4 } as const
  const minuet = practisedTake({ ...take, id: 'm', practising: 'both', play: () => ({}) })
  const canon = practisedTake({
    ...take,
    id: 'c',
    of: 'canon',
    practising: 'both',
    play: (note) => (note.bar === 1 ? {} : null),
  })
  await openAnalysis(page, [minuet, canon], NOW)
  await expect.poll(async () => (await readStore(page, 'takeAnalyses')).length).toBe(2)
}

test('@analysis @stats Stats offers the analysis only for a song with measured loops', async ({
  page,
}) => {
  await openWithBothSongs(page)
  const record = (songId: string) => ({
    id: `r-${songId}`,
    profileId: 'default',
    sessionId: songId,
    songId,
    bookmarkId: `full:${songId}`,
    startedAt: NOW,
    playedMs: 60_000,
    plays: 1,
    tempoPercent: 100,
    loop: null,
  })
  await seedPractice(page, {
    bookmarks: [],
    playRecords: [record(SONG_IDS.minuet), record(SONG_IDS.canon)],
  })
  // The seeding reloads the page. Issue #82: an address change before the first page is up is
  // ignored. Remove this wait once that is fixed.
  await expect(page.getByTestId('analysis-passage')).toBeVisible()
  await page.goto('./#/stats')
  const button = page.getByTestId('stats-analysis')
  await expect(page.getByTestId('stats-song')).toBeVisible()
  await expect(button).toHaveCount(0)
  await choose(page, page.getByTestId('stats-song'), 'Minuet in G')
  await expect(button).toBeVisible()
  await choose(page, page.getByTestId('stats-song'), 'Canon in D')
  await expect(button).toHaveCount(0)
})

/** The song details, the player's menu and the phone's drawer: each has its entry, or none has. */
async function expectWaysIn(page: Page, title: string, count: 0 | 1): Promise<void> {
  await page.goto('./#/library')
  // Issue #83: the Library selects the player's song once its data has loaded, also after a click
  // on another. It focuses the list right after. Remove this wait once that is fixed.
  await expect(page.getByRole('listbox', { name: 'Songs' })).toBeFocused()
  await page.getByTestId('song-row').getByText(title, { exact: true }).first().click()
  await expect(page.getByTestId('details-takes')).toHaveText('1 take recorded')
  await expect(page.getByTestId('details-analysis')).toHaveCount(count)
  await page.getByTestId('details-play').click()
  await expect(page.getByTestId('hud-title')).toContainText(title)
  await expect(page.getByTestId('menu-stats')).toBeVisible()
  await expect(page.getByTestId('menu-analysis')).toHaveCount(count)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByTestId('open-app-drawer').click()
  await expect(page.getByTestId('drawer-stats')).toBeVisible()
  await expect(page.getByTestId('drawer-analysis')).toHaveCount(count)
}

test('@analysis every way in is there for a song with measured loops', async ({ page }) => {
  await openWithBothSongs(page)
  await expectWaysIn(page, 'Minuet in G', 1)
  await page.getByTestId('drawer-analysis').click()
  await expect(page.getByTestId('analysis-passage')).toBeVisible()
})

test('@analysis no way in is there for a song without measured loops', async ({ page }) => {
  await openWithBothSongs(page)
  await expectWaysIn(page, 'Canon in D', 0)
})

test('@analysis nothing on any tab is called better', async ({ page }) => {
  await openPassage(page)
  await page.getByTestId('analysis-more-toggle').click()
  await expect(page.getByTestId('over-time-small')).toBeVisible()
  for (const name of LENSES) {
    await openLens(page, name)
    const text = await page.getByTestId('analysis-body').innerText()
    expect(text, name).toContain('means')
    expect(text, name).not.toMatch(/\b(better|worse)\b/i)
  }
})

test('@analysis on a phone the figures are one above the other, and each tab is one line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 })
  await openPassage(page)
  const a = await own(page).boundingBox()
  const b = await earlier(page).boundingBox()
  expect(b?.x).toBe(a?.x)
  expect(b?.y).toBeGreaterThanOrEqual((a?.y ?? 0) + (a?.height ?? 0))
  const lines = await page
    .getByTestId('analysis-lens')
    .getByRole('button')
    .evaluateAll((tabs) =>
      tabs.map((tab) => {
        const range = document.createRange()
        range.selectNodeContents(tab)
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size
      }),
    )
  expect(lines).toEqual(LENSES.map(() => 1))
})
