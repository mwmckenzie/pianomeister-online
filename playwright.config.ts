import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

import { CHROMIUM_RENDER, POLISH_RENDER } from './e2e/pinnedQuality'
import { SETTINGS_VERSION } from './src/core/settings/loadSettings'

// The production preview by default (what CI and users get). On the dev server every lazy chunk
// queues behind the ~230 sample downloads on HTTP/1.1's six connections, so tests flake there;
// `npm run test:e2e:dev` (or PW_DEV=1) still runs against it for quick checks of unbuilt code.
const useDevServer =
  process.env.PW_DEV === '1' || process.env.npm_lifecycle_event === 'test:e2e:dev'
const port = useDevServer ? 5173 : 4173
// Trailing slash matters: tests use relative paths (`page.goto('./')`) so they stay under the Vite base.
const baseURL = `http://localhost:${port}/pianomeister-online/`

/**
 * The functional projects' stored settings: each pinned to a quality level (e2e/pinnedQuality.ts:
 * chromium Lite, polish Balanced), so no functional test depends on the device's Auto level.
 * chromium's is also without "Open Home when a new session starts" (milestone 9.2), which seeded
 * old sessions would set off. This only seeds the stored settings; the app's defaults are
 * unchanged. A test that seeds its own stored settings (e.g. a migration) opts out with
 * `test.use({ storageState: EMPTY_STORAGE })`.
 */
const seeded = (value: object) => ({
  cookies: [],
  origins: [
    {
      origin: `http://localhost:${port}`,
      localStorage: [{ name: 'pianomeister.settings', value: JSON.stringify(value) }],
    },
  ],
})
/**
 * No test makes a sound. Playwright mutes only a headless Chromium, and local runs are headed; the
 * silent samples (e2e/fixtures.ts) don't cover the metronome, nor a page a test opens by itself.
 * A project with launch options of its own replaces the shared ones, so it names this again.
 */
const MUTED = '--mute-audio'
const CHROMIUM_STORAGE = seeded({
  version: SETTINGS_VERSION,
  settings: {
    render: CHROMIUM_RENDER,
    // Tests seed sessions from hours or days ago; Home on a new session would open
    // over the page they test. homeOnNewSession.spec turns it back on.
    appearance: { homeOnNewSession: false },
  },
})
const POLISH_STORAGE = seeded({ version: SETTINGS_VERSION, settings: { render: POLISH_RENDER } })

/** The touch range's sizes (milestone 13, round 6): upright and sideways, and a tablet upright. */
const RANGE = [
  // Installed (brief decision 140, round 7): upright 360–430 wide, standalone heights.
  { name: '360x640', width: 360, height: 640 },
  { name: '375x667', width: 375, height: 667 },
  { name: '390x780', width: 390, height: 780 },
  { name: '412x860', width: 412, height: 860 },
  { name: '430x900', width: 430, height: 900 },
  // Sideways 640–930 × 340–430.
  { name: '640x340', width: 640, height: 340 },
  { name: '750x360', width: 750, height: 360 },
  { name: '860x390', width: 860, height: 390 },
  { name: '930x430', width: 930, height: 430 },
  { name: '800x1280', width: 800, height: 1280 },
  // An iPhone sideways, installed, with its insets emulated (touchSweep's emulateSafeAreas).
  { name: 'safari', width: 844, height: 390 },
  // The browser tab's floor, sideways with its bars: everything reachable, nothing more.
  { name: 'floor-640x320', width: 640, height: 320 },
] as const

/**
 * Tests that flaked twice carry @quarantine (CLAUDE.md, Testing, Flakes): the functional projects
 * leave them out, and PW_QUARANTINE=1 runs them alone (the CI job that doesn't block a merge).
 */
const QUARANTINE = process.env.PW_QUARANTINE === '1'
const functional = (without: string) =>
  QUARANTINE
    ? { grep: /@quarantine/, grepInvert: new RegExp(without) }
    : { grepInvert: new RegExp(`${without}|@quarantine`) }

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './e2e',
  /*
   * Playwright empties its output folder before every run. Its own artifacts get a folder of
   * their own, so review output written beside it (test-results/visual: shots, range sheets,
   * their zip) survives the next run of any project.
   */
  outputDir: 'test-results/playwright',
  /* Maximum time one test can run for. */
  timeout: 30 * 1000,
  expect: {
    /**
     * Maximum time expect() waits for a state. Every wait is on a state, never a fixed sleep, so
     * passing tests aren't slowed; 10 s (5 s until the e2e hardening) gives song and chunk loads
     * room when, under parallel load, they queue behind ~230 sample downloads per page.
     */
    timeout: 10_000,
  },
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /*
   * One retry in CI: a test that passes on its retry is reported as flaky (the job summary lists
   * it) without failing the job. Locally none: re-run failures with --last-failed instead.
   */
  retries: process.env.CI ? 1 : 0,
  /*
   * CI: two workers per shard (4-core runners, the suite split across four shards). Locally a
   * quarter of the logical cores, not Playwright's
   * half: every test runs a headless browser rendering WebGL in software (well over a core),
   * and at half the machine saturates — the preview server then answers in ~300 ms per file,
   * on-demand chunks and songs queue behind ~230 sample downloads, and tests time out.
   */
  workers: process.env.CI ? 2 : '25%',
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  // CI: a blob per shard, merged into one HTML report and a summary (.github/workflows/e2e.yml).
  reporter: process.env.CI ? [['blob'], ['github'], ['list']] : 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Maximum time each action such as `click()` can take. Defaults to 0 (no limit). */
    actionTimeout: 0,
    baseURL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',

    /*
     * No service worker in tests (milestone 16): a stale one serving another build is the risk.
     * The offline tests (e2e/offline.spec.ts) allow it for themselves.
     */
    serviceWorkers: 'block',

    /* Only on CI systems run the tests headless */
    headless: !!process.env.CI,

    launchOptions: { args: [MUTED] },
  },

  // Chromium only for now (the only browser installed locally). WebKit returns in milestone 3.
  projects: [
    {
      name: 'chromium',
      // Visual-review screenshots (for a human) and performance runs are separate projects.
      ...functional('@visual|@perf|@pixels|@exact|@full-|@range'),
      testIgnore: /visualPolish\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: CHROMIUM_STORAGE,
      },
    },
    {
      // Milestone 9's controls, presets and looks: at Balanced, with bloom and the fills.
      name: 'polish',
      testMatch: /visualPolish\.spec\.ts/,
      ...functional('@visual|@perf'),
      use: {
        ...devices['Desktop Chrome'],
        storageState: POLISH_STORAGE,
      },
    },
    {
      // The perf fast loop's pixel comparison, on the real GPU (docs/performance.md): `npm run perf:fast`.
      name: 'pixels',
      grep: process.env.PERF_FULL ? /@pixels|@full-pixels/ : /@pixels/,
      timeout: 120_000,
      use: { ...devices['Desktop Chrome'], viewport: { width: 640, height: 360 } },
    },
    {
      // Its exact case: software WebGL draws the same frame the same way twice.
      name: 'exact',
      grep: process.env.PERF_FULL ? /@exact|@full-exact/ : /@exact/,
      timeout: 300_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 640, height: 360 },
        headless: true,
        launchOptions: {
          args: [MUTED, '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
      },
    },
    {
      // The fast loop's counters (triangles, instances, draw calls at fixed positions) on
      // software WebGL: counts don't depend on the GPU, so CI runs them (milestone 11 Phase 5).
      name: 'counters',
      grep: /@counters/,
      timeout: 120_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 640, height: 360 },
        headless: true,
        launchOptions: {
          args: [MUTED, '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
      },
    },
    // Milestone 13, round 6: the touch range, on demand only (never in CI). Each runs the sweep
    // (touchSweep.spec.ts) and the touch audit (touchAudit.spec.ts) at one size of the phone range
    // (brief decision 140), touch emulated; range-safari emulates an iPhone's safe areas sideways.
    ...RANGE.map(({ name, width, height }) => ({
      name: `range-${name}`,
      metadata: { floor: name.startsWith('floor') },
      grep: /@range/,
      timeout: 300_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width, height },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        headless: true,
        launchOptions: { args: [MUTED] },
        storageState: CHROMIUM_STORAGE,
      },
    })),
    {
      // touch.spec.ts on WebKit (Safari's engine), on demand: npx playwright test --project=webkit-touch
      name: 'webkit-touch',
      testMatch: /touch\.spec\.ts/,
      grepInvert: /@visual|@perf|@range/,
      use: {
        ...devices['iPhone 13'],
        headless: true,
        // WebKit doesn't know Chromium's flag; its samples are the silent ones.
        launchOptions: { args: [] },
        storageState: CHROMIUM_STORAGE,
      },
    },
    {
      name: 'visual',
      grep: /@visual/,
      // Headless (CI=1) renders WebGL in software; glass panels over the canvas make some
      // screenshots take longer than the default 30 s.
      timeout: 90_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 900 },
      },
    },
    {
      // Frame timings on a real GPU: run headed (locally) with `npm run test:perf`.
      name: 'perf',
      grep: /@perf/,
      timeout: 120_000,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 900 },
      },
    },
  ],

  webServer: {
    command: useDevServer ? 'npm run dev' : 'npm run preview',
    // Wait on the app's real path; the server root isn't served under a Vite base.
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
