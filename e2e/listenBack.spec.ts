import type { Locator, Page } from '@playwright/test'

import type { Take } from '../src/core/play/Take'
import { dayTime } from '../src/ui/analysis/dayTime'
import { fakeMidi } from './fakeMidi'
import { expect, test } from './fixtures'
import { seedTakes } from './openAnalysis'
import { MINUET, practisedTake } from './practisedTakes'
import { readStore, saveAsBookmark, seedPractice, SONG_IDS } from './support'

/** Listening back to a time through (milestone 20), from takes made up by rules. No sound. */
const LOOP = { startBar: 5, endBar: 8 }
const MINUTE = 60_000
const OWN = MINUET.notes.filter((n) => n.bar >= 5 && n.bar <= 8)
/** Uneven, the same way each time. */
const late = (midi: number, time: number) => ((midi * 31 + time * 17) % 60) - 30

/**
 * Newest first: the third of four couldn't be lined up, the last is cut short; and two slower ones
 * before them. An earlier day's make the list long enough to scroll.
 */
function takes(now: number): Take[] {
  const day = 24 * 60 * MINUTE
  const even = { loop: LOOP, practising: 'both' as const }
  return [
    practisedTake({
      ...even,
      id: 'earlier',
      startedAt: now - 2 * day,
      times: 12,
      tempoPercent: 60,
      play: (n, time) => ({ late: late(n.midi, time) * 1.5 }),
    }),
    practisedTake({
      ...even,
      id: 'slow',
      startedAt: now - 20 * MINUTE,
      times: 4,
      tempoPercent: 50,
      play: (n, time) => ({ late: late(n.midi, time) }),
    }),
    practisedTake({
      ...even,
      id: 'main',
      startedAt: now - 10 * MINUTE,
      times: 6,
      tempoPercent: 60,
      pedals: [
        { value: 90, at: 8000 },
        { value: 0, at: 20_000 },
      ],
      play: (n, time) =>
        time === 5 && n.bar > 5
          ? null
          : { late: time === 3 ? ((n.midi * 977) % 1900) - 300 : late(n.midi, time) },
    }),
  ]
}

interface Seams {
  readonly pianomeisterInput: { connected(): boolean }
  readonly pianomeisterTiming: { position(): number }
  readonly pianomeisterNotes: () => { midi: number; startSec: number; hand: string }[]
}
const notesShown = (page: Page) =>
  page.evaluate(() => (window as unknown as Seams).pianomeisterNotes())
const position = (page: Page) =>
  page.evaluate(() => (window as unknown as Seams).pianomeisterTiming.position())
const past = (page: Page, seconds: number) =>
  page.waitForFunction(
    (s) => (window as unknown as Seams).pianomeisterTiming.position() > s,
    seconds,
  )

const rows = (page: Page) => page.getByTestId('analysis-time')
const row = (page: Page, result: string, nth = 0) =>
  page.locator(`[data-testid="analysis-time"][data-result="${result}"]`).nth(nth)
const play = (page: Page) => page.getByTestId('listen-back-play')
const line = (page: Page) => page.getByTestId('listen-back-line')
const state = (page: Page) => page.getByTestId('transport-state')

/** The passage's page, with the takes in, and the player it came from on the Minuet. */
async function openPassage(page: Page, before?: () => Promise<void>): Promise<number> {
  const now = Date.now()
  await page.goto('./?stats=1#/debug')
  await expect(page.getByTestId('fixture-select')).toBeVisible()
  await seedTakes(page, takes(now))
  await page.goto('./?stats=1#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await before?.()
  await page.evaluate((to) => (location.hash = to), `#/analysis/${SONG_IDS.minuet}`)
  await page.getByTestId('analysis-passage').first().click()
  await expect(rows(page).first()).toBeVisible()
  return now
}

async function listenTo(page: Page, nth: number): Promise<void> {
  await play(page).nth(nth).click()
  await expect(page.getByTestId('listen-back')).toBeVisible()
}

/** The option chosen in a segmented control. */
const chosen = (page: Page, control: string) =>
  page.getByTestId(control).locator('[data-state="on"]').first().getAttribute('data-value')

/** All the app keeps of the practice, but when the analysis was. */
async function kept(page: Page) {
  const stores = ['playRecords', 'sessions', 'bookmarks', 'appState', 'takes', 'handAssignments']
  const settings = await page.evaluate(() => ({ ...localStorage }))
  return JSON.stringify([await Promise.all(stores.map((s) => readStore(page, s))), settings])
}

test('@analysis @player every time through can be listened to: its presses, at its tempo', async ({
  page,
}) => {
  await openPassage(page)
  const count = await rows(page).count()
  await expect(play(page)).toHaveCount(count)
  // Whatever could be made of it, and of the tempo looked at or not.
  for (const result of ['measured', 'unclear', 'below']) {
    await expect(row(page, result).getByTestId('listen-back-play')).toBeEnabled()
  }
  const when = (await rows(page).first().locator('.when').textContent()) ?? ''
  await expect(play(page).first()).toHaveAccessibleName(
    `Listen back to the time through of ${when.trim()} at 60%`,
  )
  // The tooltip is above the button: its row can be read.
  // The second time through: the presses of the one that couldn't be lined up are far from it.
  const measured = row(page, 'measured', 2)
  const button = measured.getByTestId('listen-back-play')
  await button.hover()
  const tip = page.locator('.tooltip')
  await expect(tip).toBeVisible()
  await expect
    .poll(async () => {
      const [over, under] = [await tip.boundingBox(), await measured.boundingBox()]
      return over !== null && under !== null && over.y + over.height <= under.y + 0.5
    })
    .toBe(true)
  const text = ((await measured.locator('.when').textContent()) ?? '').trim()

  await button.click()
  await expect(line(page)).toHaveText(`Listening back · ${text} · 60%`)
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  // It plays at once, from the start, and ends by itself at most a bar after the last one.
  await expect(state(page)).toHaveText('playing', { timeout: 60_000 })
  await expect(page.locator('.bar-of')).toContainText('of 5–8')
  await expect(page.getByTestId('hud-tempo')).toContainText('100')

  // The presses as they were played, both hands, and nothing else.
  const shown = await notesShown(page)
  expect(shown).toHaveLength(OWN.length)
  const byMidi = (a: number, b: number) => a - b
  expect(shown.map((n) => n.midi).sort(byMidi)).toEqual(OWN.map((n) => n.midi).sort(byMidi))
  // Uneven as they were: the song's own notes of a chord start together.
  const fromSec = OWN[0]?.startSec ?? 0
  const starts = shown.map((n) => n.startSec)
  const first = Math.min(...starts)
  const written = OWN.map((n) => (n.startSec - fromSec) / 0.6)
  expect(Math.max(...starts) - first).toBeCloseTo(Math.max(...written), 0)
  expect(new Set(starts.map((s) => s.toFixed(3))).size).toBeGreaterThan(
    new Set(written.map((s) => s.toFixed(3))).size,
  )
})

test('@analysis @player it stops at its end and stays there', async ({ page }) => {
  await openPassage(page)
  await listenTo(page, 1)
  await expect(state(page)).toHaveText('playing', { timeout: 60_000 })
  const last = Math.max(...(await notesShown(page)).map((n) => n.startSec))
  await past(page, last)
  await expect(state(page)).not.toHaveText('playing', { timeout: 20_000 })
  await expect(page.getByTestId('listen-back')).toBeVisible()
})

test('@analysis Back leads to the passage as it was: filters, tab, scroll and the row', async ({
  page,
}) => {
  await openPassage(page)
  await page.getByTestId('filter-tempo').getByText(/^50%/).click()
  await page.getByTestId('analysis-lens').getByText('Loudness', { exact: true }).click()
  await expect(rows(page).first()).toBeVisible()
  const list = page.getByTestId('analysis-times-list')
  const scroll = page.getByTestId('analysis-scroll')
  await list.evaluate((e) => (e.scrollTop = 130))
  const nth = 7
  await play(page).nth(nth).focus()
  await play(page).nth(nth).scrollIntoViewIfNeeded()
  const where = async () => ({
    url: page.url(),
    list: await list.evaluate((e) => Math.round(e.scrollTop)),
    page: await scroll.evaluate((e) => Math.round(e.scrollTop)),
    tab: await chosen(page, 'analysis-lens'),
    tempo: await chosen(page, 'filter-tempo'),
    dimmed: await page.locator('[data-testid="analysis-time"].other').count(),
  })
  const before = await where()
  expect(before.list).toBeGreaterThan(50)
  expect(before.page).toBeGreaterThan(50)
  expect(before.dimmed).toBeGreaterThan(0)

  for (const how of ['button', 'Esc', 'browser'] as const) {
    await play(page).nth(nth).press('Enter')
    await expect(page.getByTestId('listen-back')).toBeVisible()
    if (how === 'button') await page.getByTestId('listen-back-back').click()
    else if (how === 'Esc') await page.keyboard.press('Escape')
    else await page.goBack()
    await expect(rows(page).first()).toBeVisible()
    await expect.poll(where).toEqual(before)
    await expect(play(page).nth(nth)).toBeFocused()
  }

  // Opened again from elsewhere it starts afresh.
  await page.evaluate(() => (location.hash = '#/library'))
  await expect(rows(page)).toHaveCount(0)
  await page.evaluate((to) => (location.hash = to), `#/analysis/${SONG_IDS.minuet}`)
  await page.getByTestId('analysis-passage').first().click()
  await expect.poll(() => chosen(page, 'analysis-lens')).not.toBe(before.tab)
})

test('@analysis @player gone back before the sound is awake, nothing starts playing', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const resume = AudioContext.prototype.resume
    AudioContext.prototype.resume = async function (this: AudioContext) {
      await new Promise((done) => setTimeout(done, 1500))
      await resume.call(this)
      document.documentElement.dataset.awake = 'yes'
    }
  })
  await openPassage(page)
  await listenTo(page, 0)
  await page.keyboard.press('Escape')
  await expect(rows(page).first()).toBeVisible()
  await expect(page.locator('html[data-awake]')).toBeAttached()
  // The page works nothing out while something plays.
  const dimmed = page.locator('[data-testid="analysis-time"].other')
  const before = await dimmed.count()
  await page.getByTestId('filter-tempo').getByText(/^50%/).click()
  await expect.poll(() => dimmed.count()).not.toBe(before)
  // Dimmed rows dim their button too.
  await expect(dimmed.first().getByTestId('listen-back-play')).toHaveCSS('opacity', '0.55')
})

test('@analysis @midi @player nothing of it is practice: no record, no take, no bookmark', async ({
  page,
}) => {
  const midi = await fakeMidi(page, { picked: 'NV10S' })
  await openPassage(page, async () => {
    // A setup of one's own: it must be there again afterwards.
    await page.waitForFunction(() => (window as unknown as Seams).pianomeisterInput.connected())
    await page.keyboard.press('ArrowRight')
    await saveAsBookmark(page)
  })
  await expect.poll(async () => (await readStore(page, 'bookmarks')).length).toBe(1)
  const before = await kept(page)

  await listenTo(page, 0)
  await expect(state(page)).toHaveText('playing', { timeout: 60_000 })
  await past(page, 1)
  await midi.send('NV10S', 0x90, 62, 80)
  await midi.send('NV10S', 0x80, 62, 0)
  await past(page, 3.5)
  // No way to save from it, by button or by key; nor to the song's bookmarks or its loop editor.
  await expect(page.getByTestId('save-bookmark-icon')).toHaveCount(0)
  await expect(page.getByTestId('hud-playing-along')).toHaveCount(0)
  for (const key of ['b', 'Shift+B', '[', ']', 'e']) await page.keyboard.press(key)
  await expect(page.getByTestId('listen-back')).toBeVisible()
  await expect(page).toHaveURL(/#\/listen\//)
  // What is changed in it is its own.
  await page.getByTestId('open-playback').click()
  await page.getByTestId('loop-from').fill('6')
  await page.getByTestId('loop-from').press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('listen-back')).toBeVisible()
  await page.getByTestId('listen-back-back').click()
  await expect(rows(page).first()).toBeVisible()
  expect(await kept(page)).toBe(before)

  // And the player has the song again, its bookmark with it.
  await page.evaluate(() => (location.hash = '#/'))
  await expect(page.getByTestId('hud-bookmark')).toBeVisible()
  await expect(page.getByTestId('listen-back')).toHaveCount(0)
  expect((await notesShown(page)).length).toBeGreaterThan(OWN.length * 2)
})

test('@analysis @player the Library and another song end it; the song comes again', async ({
  page,
}) => {
  await openPassage(page)
  await listenTo(page, 0)
  await expect(state(page)).toHaveText('playing', { timeout: 60_000 })
  await page.evaluate(() => (location.hash = '#/library'))
  await expect(page.getByTestId('listen-back')).toHaveCount(0)
  // Back to it: there, and waiting.
  await page.goBack()
  await expect(page.getByTestId('listen-back')).toBeVisible()
  await expect(page.locator('.bar-of')).toContainText('of 5–8')
  await expect(state(page)).not.toHaveText('playing')
  expect(await position(page)).toBe(0)

  await page.keyboard.press('o')
  const canon = page.getByTestId('song-title').getByText('Canon in D', { exact: true })
  await page.getByTestId('picker-song').filter({ has: canon }).click()
  await page.getByTestId('picker-load').click()
  await expect(page.getByTestId('hud-title')).toHaveText(/Canon/)
  await expect(page.getByTestId('listen-back')).toHaveCount(0)
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByTestId('hud-bars')).toHaveText('102')
})

test('@analysis @player after a reload it waits at its start, and Back opens its passage', async ({
  page,
}) => {
  const now = await openPassage(page)
  await listenTo(page, 0)
  const what = (await line(page).textContent()) ?? ''
  expect(what).toContain(dayTime(now).split(' ')[0])
  await page.reload()
  await expect(line(page)).toHaveText(what.trim())
  await expect(page.getByTestId('hud-bars')).toHaveText('5–8')
  await expect(state(page)).not.toHaveText('playing')
  await page.getByTestId('listen-back-back').click()
  await expect(rows(page).first()).toBeVisible()
})

test('@analysis @player a time through that is gone says so and opens the song', async ({
  page,
}) => {
  await page.goto(`./#/listen/${SONG_IDS.minuet}/gone/0/5`)
  await expect(page.getByTestId('toast')).toContainText("Couldn't open this time through")
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
})

test("@analysis @player another profile's playing can't be listened to", async ({ page }) => {
  await page.goto('./#/debug')
  await expect(page.getByTestId('fixture-select')).toBeVisible()
  const [take] = takes(Date.now())
  if (take === undefined) throw new Error('no take')
  await seedPractice(page, { profiles: [] })
  await seedTakes(page, [{ ...take, profileId: 'someone' }])
  await page.goto(`./#/listen/${SONG_IDS.minuet}/${take.id}/0/5`)
  await expect(page.getByTestId('toast')).toContainText("Couldn't open this time through")
})

for (const size of [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 844, height: 390 },
]) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true })
    test(`@analysis @touch on a phone, ${size.width}×${size.height}`, async ({ page }) => {
      const now = Date.now()
      await page.goto('./?stats=1#/debug')
      await expect(page.getByTestId('fixture-select')).toBeVisible()
      await seedTakes(page, takes(now))
      await page.goto(`./?stats=1#/analysis/${SONG_IDS.minuet}`)
      await page.getByTestId('analysis-passage').first().click()
      const button = play(page).first()
      await button.scrollIntoViewIfNeeded()
      const box = await button.boundingBox()
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44)
      // Two lines, the button beside both (decision 10).
      const lines = await row(page, 'measured').boundingBox()
      expect(lines?.height ?? 99).toBeLessThan(60)
      const heads = page.locator('.heads').first()
      await expect(heads).toContainText('When · Tempo')
      await expect(heads).toContainText('Start · Then')
      // Nothing of a row reaches past the page.
      const wide = await page
        .getByTestId('analysis-times-list')
        .evaluate((e) => e.scrollWidth - e.clientWidth)
      expect(wide).toBeLessThanOrEqual(0)

      await button.tap()
      await expect(line(page)).toBeVisible()
      const back = page.getByTestId('listen-back-back')
      const at = await back.boundingBox()
      expect(at?.height ?? 0).toBeGreaterThanOrEqual(44)
      expect((at?.x ?? 999) + (at?.width ?? 999)).toBeLessThanOrEqual(size.width)
      // Back covers neither the line nor the bar counter.
      for (const other of [line(page), page.locator('.bar-of')]) {
        // Its words: the box of a line is as wide as its column.
        const box = await other.evaluate((e) => {
          const words = document.createRange()
          words.selectNodeContents(e)
          const { x, y, width, height } = words.getBoundingClientRect()
          return { x, y, width, height }
        })
        const apart =
          at === null ||
          box.x + box.width <= at.x + 0.5 ||
          at.x + at.width <= box.x + 0.5 ||
          box.y + box.height <= at.y + 0.5 ||
          at.y + at.height <= box.y + 0.5
        expect(apart).toBe(true)
      }
      await back.tap()
      await expect(rows(page).first()).toBeVisible()
    })
  })
}

/** How far what shows a button as hovered or focused is cut, px: by what it scrolls in or under. */
const ringCut = (button: Locator) =>
  button.evaluate((e) => {
    // The ring is a shadow's spread (its last length) or an outline.
    const style = getComputedStyle(e)
    const spreads = style.boxShadow
      .replace(/rgba?\([^)]*\)/g, '')
      .split(',')
      .map((s) => Number.parseFloat(s.trim().split(/\s+/)[3] ?? '0') || 0)
    const line =
      style.outlineStyle === 'none'
        ? 0
        : Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset)
    const ring = Math.max(0, line, ...spreads)
    const box = e.getBoundingClientRect()
    const cuts: { readonly by: string; readonly px: number }[] = []
    const cutBy = (by: string, ...px: number[]) => cuts.push({ by, px: Math.max(...px) })
    for (let over = e.parentElement; over !== null; over = over.parentElement) {
      if (getComputedStyle(over).overflowX === 'visible') continue
      const edge = over.getBoundingClientRect()
      const left = edge.left + over.clientLeft
      const top = edge.top + over.clientTop
      cutBy(
        over.dataset.testid ?? over.className,
        left - (box.left - ring),
        box.right + ring - (left + over.clientWidth),
        top - (box.top - ring),
        box.bottom + ring - (top + over.clientHeight),
      )
    }
    const heads = e.closest('[data-testid="analysis-times-list"]')?.querySelector('.heads')
    if (heads) cutBy('headings', heads.getBoundingClientRect().bottom - (box.top - ring))
    // Less than a tenth of a pixel is rounding.
    return { ring, cut: cuts.filter((c) => c.px > 0.1) }
  })

for (const size of [
  { width: 1280, height: 800, phone: false },
  { width: 390, height: 844, phone: true },
]) {
  test.describe(`ring ${size.width}`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: size.phone,
      isMobile: size.phone,
    })
    test(`@analysis the ring of ▶ is whole on every row, hovered and focused, ${size.width} px wide`, async ({
      page,
    }) => {
      await openPassage(page)
      const list = page.getByTestId('analysis-times-list')
      await list.scrollIntoViewIfNeeded()
      const last = (await play(page).count()) - 1
      // Long enough to scroll, so there is a middle and an end to reach.
      expect(await list.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeGreaterThan(20)
      // Down row by row with the keyboard, then up again: each comes into view by itself.
      // From the keyboard: a focus after a click shows no ring.
      await play(page).first().focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      const down = Array.from({ length: last + 1 }, (_, i) => i)
      const steps = [...down, ...down.slice(0, -1).reverse()]
      for (const [i, nth] of steps.entries()) {
        if (i > 0) await page.keyboard.press(i <= last ? 'Tab' : 'Shift+Tab')
        const button = play(page).nth(nth)
        await expect(button).toBeFocused()
        const { ring, cut } = await ringCut(button)
        expect(ring, `row ${nth} has a ring`).toBeGreaterThan(0)
        expect(cut, `row ${nth}, step ${i}`).toEqual([])
      }
      for (const nth of [0, Math.floor(last / 2), last]) {
        const button = play(page).nth(nth)
        // Away from the page's own edge, which cuts whatever is scrolled past it.
        await button.evaluate((e) => e.scrollIntoView({ block: 'center' }))
        // The tooltip of the row before, fading where this one is now, would take the mouse.
        await expect(page.locator('.tooltip')).toHaveCount(0)
        await button.focus()
        // By the mouse itself: hover() may scroll the page again, up to its edge.
        const box = await button.boundingBox()
        if (box === null) throw new Error('no button')
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        expect(await button.evaluate((e) => e.matches(':hover'))).toBe(true)
        expect((await ringCut(button)).cut, `row ${nth} hovered`).toEqual([])
      }
    })
  })
}
