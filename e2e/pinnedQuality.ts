import process from 'node:process'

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
 * - polish, **High**: the project that checks the looks, so every fill, the bloom and the
 *   shader detail are drawn (Lite and Minimal draw fallbacks: at Minimal, Diagonal stripes is
 *   Solid). High is what its tests were written against: Auto's level on a desktop GPU.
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

/** polish's render settings, stored at the current version: High with its own details. */
export const POLISH_RENDER = { quality: 'high', ...QUALITY_LEVELS.high.cost } as const

/** The same, stored at v6: High was called Medium before v14. */
export const POLISH_RENDER_V6 = { ...POLISH_RENDER, quality: 'medium' } as const
