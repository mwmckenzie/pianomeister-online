import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { type Page } from '@playwright/test'

import { BUILT_IN_LOOKS } from '../src/core/looks/BUILT_IN_LOOKS'
import { DEFAULT_SETTINGS } from '../src/core/settings/DEFAULT_SETTINGS'
import { SETTINGS_VERSION } from '../src/core/settings/loadSettings'
import { QUALITY_LEVELS } from '../src/core/settings/QUALITY_LEVELS'
import { LONG_DEMO, openSong, type Settings } from './contactSheet'
import { expect, test } from './fixtures'
import { seedPractice, SONG_IDS, watchErrors } from './support'

/**
 * Milestone 11, Phase 1a: only the notes in view are drawn, and nobody can tell. The same frames
 * are drawn with the whole song and with the notes in view (docs/performance.md, "The fast loop").
 *
 * - `@exact`: software WebGL, not one pixel may differ.
 * - `@pixels`: the real GPU, whose redraws of one frame differ now and then by a level. The
 *   whole song drawn again gives that noise; culling must stay within it.
 * - `-full` (`@pixels-full`, `@exact-full`): once, before a pull request.
 */
const DENSE_SHORT = fileURLToPath(new URL('../test-fixtures/midi/dense-short.mid', import.meta.url))
const CAGES_DEMO = fileURLToPath(new URL('../test-fixtures/midi/cages-demo.mid', import.meta.url))
/** Both cage styles (milestone 11.5): culled cages, By bar's and Rolling's, must not show. */
const STYLES = ['byBar', 'rolling'] as const
type CageStyleName = (typeof STYLES)[number]
/** Pixels over the measured noise that don't count. */
const NOISE_MARGIN = 24
/**
 * The GPU's one-draw refill effect (2026-12-07, docs/performance.md "The refill effect",
 * docs/reports/fix-m11-gpu-pixels.md): the first frame drawn right after a culling window's
 * buffer is refilled may differ from the whole song at black-head and outline edges, by at
 * most a few levels; drawn again it matches. Capped tightly over the run's redraw noise, and
 * only that first draw (the second draw's culling check stays strict).
 *
 * Level 5, not 3 (milestone 11.5, review round 9): the known ANGLE/D3D11 refill flip on note
 * heads is 5 levels where they lie over the dark highway, 3 where a cage's fill lightens what is
 * behind them. It is independent of the cage style: By bar with its cages hidden shows the same
 * 11 px at level 5 as Rolling (dense chords, bar 10; docs/reports/feat-m11-5-rolling-cages.md,
 * round 9). The pixel limit is unchanged.
 */
const REFILL_CAP = { pixels: 48, level: 5 }
/**
 * Software WebGL draws a frame the same way every time (noise 0 px in every Phase 1a case), so
 * one redraw shows its noise is still 0; the GPU keeps 20. More only cost time: 2.6 h in Phase 1a.
 */
const SOFTWARE_REDRAWS = 1

type Step =
  | { readonly kind: 'at'; readonly bar: number; readonly seconds: number; readonly paused?: true }
  | { readonly kind: 'seconds'; readonly seconds: number; readonly paused?: true }
  /** Plays on at 60 fps for `frames`, from the last position. */
  | { readonly kind: 'play'; readonly frames: number }
  | { readonly kind: 'loop'; readonly bars: readonly [number, number] | null }

/** The worst frame of one run against another. */
interface Difference {
  readonly pixels: number
  readonly level: number
  readonly where: string
}

interface Result {
  readonly frames: number
  /** The whole song against itself: the same first frame drawn again. */
  readonly noise: Difference
  /** Only the notes in view, the same frame drawn again (no refill since): culling itself. */
  readonly culled: Difference
  /** The first culled draw, right after its window's buffers were refilled. */
  readonly refill: Difference
  /** With the window cut short at one edge: the comparison must notice. */
  readonly near: Difference | null
  readonly far: Difference | null
  /** Distinct frames: a blank or stuck canvas would compare equal. */
  readonly distinct: number
  /**
   * The whole song built again at once against the scene as shown (a playlist's next song built
   * ahead between frames, milestone 11 Phase 4); null where not asked.
   */
  readonly rebuilt: Difference | null
}

interface Api {
  start(seed?: number): void
  tickAt(bar: number, seconds: number): number
  tickAtSeconds(seconds: number): number
  step(tick: number, dt: number, playing?: boolean): void
  loop(range: { startBar: number; endBar: number } | null, preRollBeats?: number): void
  cull(on: boolean, broken?: 'near' | 'far' | null): void
  drawn(): { drawn: number[]; notes: number }
  info(): { triangles: number; drawCalls: number }
  rebuild(): Promise<void>
}

async function compare(
  page: Page,
  steps: readonly Step[],
  canFail: boolean,
  redraws = 20,
  rebuild = false,
): Promise<Result> {
  return page.evaluate(
    async ({ steps, canFail, redraws, rebuild }): Promise<Result> => {
      const api = (window as unknown as { pianomeisterCapture: Api }).pianomeisterCapture
      const stage = document.querySelector<HTMLCanvasElement>('[data-testid=stage]')
      const gl = stage?.getContext('webgl2')
      if (stage === null || gl === null || gl === undefined) throw new Error('no canvas')
      const { width, height } = stage
      // Read in the task that drew it.
      const grab = () => {
        const pixels = new Uint8Array(width * height * 4)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return pixels
      }
      const none: Difference = { pixels: 0, level: 0, where: '' }
      const worse = (a: Difference, b: Difference): Difference => ({
        pixels: Math.max(a.pixels, b.pixels),
        level: Math.max(a.level, b.level),
        where: b.pixels > a.pixels ? b.where : a.where,
      })
      const difference = (a: Uint8Array, b: Uint8Array, where: string): Difference => {
        let pixels = 0
        let level = 0
        for (let p = 0; p < a.length; p += 4) {
          let d = 0
          for (let c = 0; c < 3; c++) {
            d = Math.max(d, Math.abs((a[p + c] as number) - (b[p + c] as number)))
          }
          if (d > 0) pixels++
          level = Math.max(level, d)
        }
        return { pixels, level, where }
      }
      let noise = none
      let culled = none
      let refill = none
      let near = canFail ? none : null
      let far = canFail ? none : null
      let frames = 0
      const hashes = new Set<number>()
      // Every picture is a first frame: from a fresh start, one frame at the position before and
      // then this one, as a seek, a wrap or the next frame of playing shows it.
      let before = 0
      const drawFirst = (
        tick: number,
        playing: boolean,
        from: number,
        cull: boolean,
        broken: 'near' | 'far' | null = null,
      ) => {
        api.cull(cull, broken)
        api.start(1)
        api.step(from, 1 / 60)
        api.step(tick, 1 / 60, playing)
        return grab()
      }
      const shown: {
        name: string
        tick: number
        playing: boolean
        from: number
        full: Uint8Array
      }[] = []
      const shot = (name: string, tick: number, playing: boolean, from = before) => {
        const first = (cull: boolean, broken: 'near' | 'far' | null = null) =>
          drawFirst(tick, playing, from, cull, broken)
        // One to settle what the last picture left behind.
        first(false)
        const full = first(false)
        if (rebuild) shown.push({ name, tick, playing, from, full })
        // Culled twice: the first draw may follow a refill of the window's buffers (the GPU's
        // refill effect); the second, with the same windows, refills nothing.
        refill = worse(refill, difference(full, first(true), name))
        culled = worse(culled, difference(full, first(true), name))
        for (let i = 0; i < redraws; i++) noise = worse(noise, difference(full, first(false), name))
        if (near !== null) near = worse(near, difference(full, first(true, 'near'), name))
        if (far !== null) far = worse(far, difference(full, first(true, 'far'), name))
        hashes.add(full.reduce((h, x) => (Math.imul(h, 31) + x) | 0, 7))
        frames++
        before = tick
      }
      let where: (extra: number) => number = () => 0
      for (const [i, s] of steps.entries()) {
        const name = `${i} ${JSON.stringify(s)}`
        if (s.kind === 'loop') {
          const range = s.bars === null ? null : { startBar: s.bars[0], endBar: s.bars[1] }
          api.loop(range, 2)
          // The practice watcher applies it before the next task.
          await new Promise((resolve) => setTimeout(resolve, 0))
        } else if (s.kind === 'play') {
          for (let f = 1; f <= s.frames; f++) {
            shot(`${name} frame ${f}`, where(f / 60), true, where((f - 1) / 60))
          }
        } else {
          where =
            s.kind === 'at'
              ? (extra) => api.tickAt(s.bar, s.seconds + extra)
              : (extra) => api.tickAtSeconds(s.seconds + extra)
          shot(name, where(0), s.paused !== true)
        }
      }
      let rebuilt: Difference | null = null
      if (rebuild) {
        await api.rebuild()
        rebuilt = none
        for (const s of shown) {
          drawFirst(s.tick, s.playing, s.from, false)
          const again = drawFirst(s.tick, s.playing, s.from, false)
          rebuilt = worse(rebuilt, difference(s.full, again, `${s.name}, built again`))
        }
      }
      api.cull(true)
      return { frames, noise, culled, refill, near, far, distinct: hashes.size, rebuilt }
    },
    { steps, canFail, redraws, rebuild },
  )
}

/** A built-in look's values as stored settings, with everything that draws notes again on. */
function settingsOf(look: string, over: Settings = {}): Settings {
  const out: Settings = {}
  const values = BUILT_IN_LOOKS.find((l) => l.id === `builtin:${look}`)?.values ?? {}
  for (const [key, value] of Object.entries(values)) {
    const [section, field] = key.split('.') as [string, string]
    out[section] = { ...out[section], [field]: value }
  }
  out.render = { ...out.render, quality: 'high', ...QUALITY_LEVELS.high.cost }
  out.handCages = { ...out.handCages, show: true }
  out.pedal = { ...out.pedal, show: true }
  out.names = { ...out.names, mode: 'both', showWithin: 1, fadeLength: 0.5, glow: 'subtle' }
  out.loop = { ...out.loop, after: 'repeat', dim: true }
  out.appearance = { homeOnNewSession: false, hideControls: false }
  for (const [section, fields] of Object.entries(over)) {
    out[section] = { ...out[section], ...fields }
  }
  return out
}

/** Opens a bundled song, so later loads open it again. */
async function openCanon(page: Page): Promise<void> {
  await page.goto('./#/library')
  await page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText('Canon in D', { exact: true }) })
    .click()
  await page.getByTestId('details-play').click()
  await expect(page.getByTestId('hud-title')).toHaveText('Canon in D')
}

/**
 * A look's settings with a cage style, opened, and for Rolling its plan drawn (it comes from
 * the hands worker) before anything is compared.
 */
async function openStyled(
  page: Page,
  look: string,
  style: CageStyleName,
  over: Settings,
  title: string,
): Promise<void> {
  await openWith(page, settingsOf(look, { ...over, handCages: { style } }), '&stats=1', title)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as { pianomeisterCages: () => { style: string } | null }
          ).pianomeisterCages()?.style ?? null,
      ),
    )
    .toBe(style)
}

/**
 * Canon in a look and view, opened with its cages drawn: a look with Rolling cages has them
 * planned in a worker, so the frames compared wait for its plan (review round 10), as the
 * per-style cases do; By bar's draw at once.
 */
async function openCanonViewed(page: Page, look: string, view: Settings): Promise<void> {
  await openWithCages(page, settingsOf(look, view), 'Canon in D')
}

/** A song opened with settings, once its cages are drawn (Rolling's plan from the worker). */
async function openWithCages(page: Page, settings: Settings, title: string): Promise<void> {
  await openWith(page, settings, '&stats=1', title)
  const style =
    (settings.handCages as { style?: string } | undefined)?.style ??
    DEFAULT_SETTINGS.handCages.style
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as { pianomeisterCages: () => { style: string } | null }
          ).pianomeisterCages()?.style ?? null,
      ),
    )
    .toBe(style)
}

async function openWith(page: Page, settings: Settings, query = '', title = ''): Promise<void> {
  await page.evaluate(
    (value) => localStorage.setItem('pianomeister.settings', value),
    JSON.stringify({ version: SETTINGS_VERSION, settings }),
  )
  // A fresh page: a change of hash alone would leave the app running.
  await page.goto('about:blank')
  await page.goto(`./#/?capture=1${query}`)
  await page.waitForFunction(() => 'pianomeisterCapture' in window)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  await expect(page.getByTestId('hud-bar-beat')).toHaveText('1:1')
  if (title !== '') await expect(page.getByTestId('hud-title')).toHaveText(title)
}

const LONGEST = { highway: { lookAheadBeats: 32 } }

function report(name: string, r: Result): void {
  const text = (d: Difference | null) => (d === null ? '-' : `${d.pixels} px, level ${d.level}`)
  console.log(
    `[culling] ${name}: ${r.frames} frames; noise ${text(r.noise)}; culled ${text(r.culled)}${
      r.culled.pixels > 0 ? ` (${r.culled.where})` : ''
    }; first after a refill ${text(r.refill)}${
      r.refill.pixels > 0 ? ` (${r.refill.where})` : ''
    }; broken near ${text(r.near)}; broken far ${text(r.far)}${
      r.rebuilt === null ? '' : `; built again ${text(r.rebuilt)}`
    }`,
  )
}

/** Culled frames are within the noise, and cutting the window short is far outside it. */
function check(name: string, result: Result, exact: boolean): void {
  report(name, result)
  const { noise, culled } = result
  expect(result.distinct).toBeGreaterThan(result.frames / 2)
  const limit = exact
    ? { pixels: 0, level: 0 }
    : { pixels: noise.pixels + NOISE_MARGIN, level: Math.max(noise.level, 1) }
  if (exact) expect(noise, 'the same frames drawn twice').toMatchObject({ pixels: 0, level: 0 })
  expect(culled.pixels, culled.where).toBeLessThanOrEqual(limit.pixels)
  expect(culled.level, culled.where).toBeLessThanOrEqual(limit.level)
  if (result.rebuilt !== null) {
    expect(result.rebuilt.pixels, result.rebuilt.where).toBeLessThanOrEqual(limit.pixels)
    expect(result.rebuilt.level, result.rebuilt.where).toBeLessThanOrEqual(limit.level)
  }
  // Software WebGL has no refill effect. On the GPU it stays within its cap over the run's own
  // redraw noise (a noisy first frame, level 9 at times, is noise, not refill).
  const refillCap = exact
    ? { pixels: 0, level: 0 }
    : {
        pixels: result.noise.pixels + REFILL_CAP.pixels,
        level: Math.max(result.noise.level, REFILL_CAP.level),
      }
  expect(result.refill.pixels, `first after a refill: ${result.refill.where}`).toBeLessThanOrEqual(
    refillCap.pixels,
  )
  expect(result.refill.level, `first after a refill: ${result.refill.where}`).toBeLessThanOrEqual(
    refillCap.level,
  )
  for (const broken of [result.near, result.far]) {
    if (broken === null) continue
    expect(broken.pixels).toBeGreaterThan(Math.max(50, limit.pixels * 5))
    expect(broken.level).toBeGreaterThan(Math.max(20, limit.level * 5))
  }
}

/** The far fade moving, paused, just after a seek, a loop's wrap and repeats, both ends. */
const JOURNEY = (b: { far: number; loop: readonly [number, number]; last: number }): Step[] => [
  { kind: 'at', bar: 4, seconds: 0.2 },
  { kind: 'play', frames: 3 },
  { kind: 'at', bar: 4, seconds: 0.4, paused: true },
  { kind: 'at', bar: b.far, seconds: 0.31 },
  { kind: 'play', frames: 2 },
  { kind: 'loop', bars: b.loop },
  { kind: 'at', bar: b.loop[0], seconds: 0.1 },
  { kind: 'at', bar: b.loop[1] + 1, seconds: -0.02 },
  { kind: 'at', bar: b.loop[0], seconds: 0 },
  { kind: 'play', frames: 2 },
  { kind: 'loop', bars: null },
  { kind: 'at', bar: 1, seconds: -0.5 },
  { kind: 'at', bar: b.last, seconds: 0.5 },
]
const CANON = JOURNEY({ far: 40, loop: [20, 21], last: 100 })
const DENSE = JOURNEY({ far: 9, loop: [10, 10], last: 26 })
const CAGES_JOURNEY = JOURNEY({ far: 6, loop: [5, 6], last: 14 })

async function acrossSeam(page: Page, settings: Settings): Promise<Step[]> {
  await page.goto('./')
  await openWith(page, settings, '&stats=1')
  await seedPractice(page, {
    playlists: [
      {
        id: 'p',
        profileId: 'default',
        name: 'Two',
        lookId: null,
        entries: [SONG_IDS.invention, SONG_IDS.minuet].map((songId) => ({ songId, lookId: null })),
        shuffle: false,
        repeat: 'playlist',
        createdAt: 1,
        updatedAt: 1,
        lastPlayedAt: null,
      },
    ],
  })
  await page.reload()
  await page.waitForFunction(() => 'pianomeisterListening' in window)
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 60_000 })
  await page.getByTestId('stage').click({ position: { x: 320, y: 300 } })
  const seam = await page.evaluate(async () => {
    interface Listening {
      play(id: string): void
      seek(seconds: number): void
      state(): { parts: { startSec: number; endSec: number }[] } | null
    }
    const l = (window as unknown as { pianomeisterListening: Listening }).pianomeisterListening
    const until = async (ready: () => boolean) => {
      for (let i = 0; i < 200 && !ready(); i++) await new Promise((r) => setTimeout(r, 50))
      if (!ready()) throw new Error('the next song never came')
    }
    l.play('p')
    await until(() => (l.state()?.parts.length ?? 0) > 0)
    l.seek((l.state()?.parts[0]?.endSec ?? 0) - 9)
    await until(() => (l.state()?.parts.length ?? 0) > 1)
    return l.state()?.parts[1]?.startSec ?? 0
  })
  expect(seam).toBeGreaterThan(5)
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).toHaveText('paused')
  return [
    { kind: 'seconds', seconds: seam - 4 },
    { kind: 'seconds', seconds: seam - 0.05 },
    { kind: 'play', frames: 5 },
    { kind: 'seconds', seconds: seam + 0.8, paused: true },
    { kind: 'seconds', seconds: seam + 1.5 },
  ]
}

// ── The fast loop ────────────────────────────────────────────────────────────────────────────

for (const style of STYLES) {
  test(`@exact culling: Canon on software WebGL, ${style}`, async ({ page }) => {
    const errors = watchErrors(page)
    await openCanon(page)
    await openStyled(page, 'study', style, LONGEST, 'Canon in D')
    const steps: Step[] = [
      { kind: 'at', bar: 20, seconds: 0.2 },
      { kind: 'at', bar: 40, seconds: 0.31, paused: true },
    ]
    check(`Canon, software, ${style}`, await compare(page, steps, true, SOFTWARE_REDRAWS), true)
    expect(errors).toEqual([])
  })
}

for (const look of ['study', 'classic']) {
  for (const style of STYLES) {
    test(`@pixels culling: Canon, ${look}, ${style}`, async ({ page }) => {
      const errors = watchErrors(page)
      await openCanon(page)
      await openStyled(page, look, style, LONGEST, 'Canon in D')
      check(`Canon ${look} ${style}`, await compare(page, CANON, look === 'study'), false)
      expect(errors).toEqual([])
    })

    test(`@pixels culling: dense chords, ${look}, ${style}`, async ({ page }) => {
      const errors = watchErrors(page)
      await openSong(page, DENSE_SHORT, 'Dense short')
      await openStyled(page, look, style, LONGEST, 'Dense short')
      check(`dense ${look} ${style}`, await compare(page, DENSE, look === 'study'), false)
      expect(errors).toEqual([])
    })

    test(`@pixels culling: the cages demo, ${look}, ${style}`, async ({ page }) => {
      const errors = watchErrors(page)
      await openSong(page, CAGES_DEMO, 'Cages demo')
      await openStyled(page, look, style, LONGEST, 'Cages demo')
      check(
        `cages demo ${look} ${style}`,
        await compare(page, CAGES_JOURNEY, look === 'study'),
        false,
      )
      expect(errors).toEqual([])
    })
  }

  test(`@pixels culling: a crossfade, ${look}`, async ({ page }) => {
    const errors = watchErrors(page)
    const steps = await acrossSeam(page, settingsOf(look, LONGEST))
    // The next song was built ahead between frames: it must draw as one built at once.
    check(`crossfade ${look}`, await compare(page, steps, false, 20, true), false)
    expect(errors).toEqual([])
  })
}

/** One position's counts: the whole song drawn, then only what's in view. */
interface Counts {
  readonly triangles: number
  readonly instances: number
  readonly drawCalls: number
}

/**
 * The counters' exact numbers (milestone 11 Phase 5). They depend on the song and the code, not
 * the device: software WebGL and the GPU count the same. A change that moves them on purpose
 * writes them again with `UPDATE_COUNTERS=1` and commits the file with the change.
 */
const COUNTERS = fileURLToPath(new URL('./counters.json', import.meta.url))

/** The counts against the stored ones, or stored again with `UPDATE_COUNTERS=1`. */
function matchCounters(counted: Readonly<Record<string, unknown>>): void {
  if (process.env.UPDATE_COUNTERS === '1') {
    writeFileSync(COUNTERS, `${JSON.stringify(counted, null, 2)}\n`)
    return
  }
  expect(
    counted,
    'The counters moved (diff below). If on purpose, write them again and commit e2e/counters.json: UPDATE_COUNTERS=1 npx playwright test --project=counters',
  ).toEqual(JSON.parse(readFileSync(COUNTERS, 'utf8')))
}

test('@pixels @counters culling: triangles, instances and draw calls at fixed positions', async ({
  page,
}) => {
  const errors = watchErrors(page)
  const counted: Record<string, { readonly full: Counts; readonly culled: Counts }> = {}
  const count = async (song: string, title: string, bars: readonly number[]) => {
    for (const quality of ['lite', 'high'] as const) {
      const render = { quality, ...QUALITY_LEVELS[quality].cost }
      // Counted once the cages are drawn: Rolling's plan comes from the hands worker, and a
      // count before it lacked the cages' instances and draw calls (milestone 11 Phase 5).
      await openWithCages(page, settingsOf('study', { render, names: { mode: 'both' } }), title)
      const rows = await page.evaluate((bars) => {
        const api = (window as unknown as { pianomeisterCapture: Api }).pianomeisterCapture
        api.start(1)
        return bars.map((bar) =>
          [false, true].map((cull) => {
            api.cull(cull)
            api.step(api.tickAt(bar, 0.2), 1 / 60)
            const { triangles, drawCalls } = api.info()
            const instances = api.drawn().drawn.reduce((a, b) => a + b, 0)
            return { triangles, instances, drawCalls }
          }),
        )
      }, bars)
      for (const [i, [full, culled]] of rows.entries()) {
        if (full === undefined || culled === undefined) throw new Error('no counts')
        console.log(
          `[counters] ${song} ${quality} bar ${bars[i]}: triangles ${full.triangles} → ${culled.triangles}, instances ${full.instances} → ${culled.instances}, draw calls ${full.drawCalls} → ${culled.drawCalls}`,
        )
        counted[`${song} ${quality} bar ${bars[i]}`] = { full, culled }
        // A layer with nothing in view isn't drawn.
        expect(culled.drawCalls).toBeLessThanOrEqual(full.drawCalls)
        expect(culled.triangles).toBeLessThan(full.triangles / 2)
      }
    }
  }
  await openCanon(page)
  await count('Canon', 'Canon in D', [1, 20, 60, 100])
  await openSong(page, LONG_DEMO, 'Long demo')
  await count('long-demo', 'Long demo', [4, 24, 100, 300])
  expect(errors).toEqual([])
  matchCounters(counted)
})

// ── Full validation: once, before a pull request ─────────────────────────────────────────────

const VIEWS: Record<string, Settings> = {
  'as it is': {},
  'flattest tilt': { ...LONGEST, camera: { tiltDeg: 25 } },
  'steepest tilt, offset labels': {
    ...LONGEST,
    camera: { tiltDeg: 85 },
    names: { offset: 2, anchor: 'behind', avoidOverlaps: false },
  },
  'square heads, ridges, outline, Lite': {
    notes: { headRounded: false, blackRidge: true, blackOutline: true },
    render: { quality: 'lite', ...QUALITY_LEVELS.lite.cost },
  },
}
/**
 * Known GPU failures, listed and skipped by look and view. Study's (5 px at level 25, a depth
 * tie between a black ridge's translucent top and opaque sides) is fixed since milestone 11
 * Phase 3: the ridge draws its sides, then its top without depth write. Classic's remains: on
 * the first draw after a refill (bar 20) the left-hand cage's translucent fill differs by level
 * 1 over 51–52 px, just past the refill allowance of 48 px. Hiding that cage or its fill removes
 * it; the pedal cage, the right-hand cage and the cage border don't matter. Why the first draw
 * after a refill rounds differently isn't found (the refill effect, docs/performance.md). Open
 * in docs/roadmap.md, "Other ideas": "GPU pixel case: Canon, Study and Classic, square heads +
 * ridges + outline, Off quality". Software WebGL draws the view exactly (`@full-exact` runs).
 */
const KNOWN_GPU_FAILURES: ReadonlySet<string> = new Set([
  'classic square heads, ridges, outline, Lite',
])

for (const look of ['study', 'classic']) {
  for (const [name, view] of Object.entries(VIEWS)) {
    test(`@full-pixels culling: Canon, ${look}, ${name}`, async ({ page }) => {
      test.fixme(
        KNOWN_GPU_FAILURES.has(`${look} ${name}`),
        'Known GPU pixel case (roadmap: "GPU pixel case: Canon, Study and Classic, square heads + ridges + outline, Off quality")',
      )
      test.setTimeout(600_000)
      await openCanon(page)
      await openCanonViewed(page, look, view)
      check(`${look} ${name}`, await compare(page, CANON, false), false)
    })
    test(`@full-exact culling: Canon, ${look}, ${name}`, async ({ page }) => {
      // Software WebGL at the longest look-ahead takes seconds per frame.
      test.setTimeout(900_000)
      await openCanon(page)
      await openCanonViewed(page, look, view)
      check(`${look} ${name}, software`, await compare(page, CANON, false, SOFTWARE_REDRAWS), true)
    })
  }
}
