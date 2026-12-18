import process from 'node:process'

import { LOOK_KEYS } from '../src/core/looks/LOOK_KEYS'
import { loadSettings } from '../src/core/settings/loadSettings'
import type { SettingKey } from '../src/core/settings/SettingKey'
import { QUALITY_LEVELS } from '../src/core/settings/QUALITY_LEVELS'

/**
 * The quality level every functional test runs at (milestone 11 Phase 5), so none depends on
 * the device: the app's default, Auto, picks the device's level (Minimal on a GPU-less CI
 * runner, High on a desktop GPU). The seeded settings (playwright.config.ts) and every helper
 * that writes stored settings of its own use these. Tests of Auto choose it themselves and give
 * the probe's result (quality.spec); the migration tests check that Auto is what they get.
 *
 * - chromium, **Lite**: no bloom and a small particle pool, so parallel headless runs don't time
 *   out rendering in software; what the project has run at since milestone 9 (stored then as
 *   Off, which v14 migrates to Lite). In CI also half the pixels and no anti-aliasing.
 * - polish, **Balanced**: the project that checks the looks, so the bloom and the fills are
 *   drawn (Lite and Minimal draw fallbacks: at Minimal, Diagonal stripes is Solid; Balanced draws
 *   only the four heavy fills by theirs). High was tried first (Phase 5 round 2) and made the
 *   slowest CI shard 11.5 min, over the 10 min bound, so Balanced it is.
 */

/** chromium's render settings, stored at v6 (the seed's version). */
export const CHROMIUM_RENDER_V6 = {
  quality: 'off',
  bloomResolution: 'off',
  particleBudget: 512,
  shaderDetail: 'minimal',
  // Uncapped, so tests that count frames aren't throttled; the cap has its own test.
  frameRate: '60',
  // CI runners have no GPU: WebGL renders in software on the cores the tests use.
  // Half the pixels and no anti-aliasing keep the frame cheap there.
  ...(process.env.CI ? { scaleAuto: false, scale: 0.5, maxPixelRatio: 1, antialias: 'off' } : {}),
} as const

/**
 * chromium's render settings at the current version: exactly what the v6 seed became, so the
 * level, pixel ratio and anti-aliasing tests ran with stay the same; without bloom's strength,
 * radius and threshold, which are look settings (Default's then, as a new player's). Seeds are at the current
 * version from fix(m9): a store from before v17 with no look picked is an upgrade, and gets
 * "My look" on the old defaults, where a new player gets Default.
 */
export const CHROMIUM_RENDER = Object.fromEntries(
  Object.entries(
    loadSettings({ version: 6, settings: { render: CHROMIUM_RENDER_V6 } }).render,
  ).filter(([field]) => !LOOK_KEYS.includes(`render.${field}` as SettingKey)),
)

/** polish's render settings, stored at the current version: Balanced with its own details. */
export const POLISH_RENDER = { quality: 'balanced', ...QUALITY_LEVELS.balanced.cost } as const

/** The same, stored at v6: Balanced was called Low before v14. */
export const POLISH_RENDER_V6 = { ...POLISH_RENDER, quality: 'low' } as const

/**
 * The note-label tests' render settings (milestone 11 Phase 5, round 3), at the current version:
 * Lite with chromium's frame rate and CI overrides. Labels are drawn the same at every level, and
 * at Balanced a runner's software WebGL took frames of over 0.9 s, which the engine counts as a
 * jump (a seek), so the tests could check little there.
 */
export const LABELS_RENDER = {
  quality: 'lite',
  ...QUALITY_LEVELS.lite.cost,
  frameRate: '60',
  ...(process.env.CI ? { scaleAuto: false, scale: 0.5, maxPixelRatio: 1, antialias: 'off' } : {}),
} as const
