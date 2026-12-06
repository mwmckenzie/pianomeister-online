import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { watchErrors } from './support'

/**
 * Milestone 11 Phase 1e: a right-column toggle's hover text expands its status in place ("Loop ·
 * bars 1–4"), never printed over another text. Checked for every toggle, with all off and all on.
 */
const TOGGLES = ['toggle-loop', 'toggle-tempo', 'toggle-pre-roll', 'toggle-metronome'] as const
const ALL = ['open-playback', ...TOGGLES, 'save-bookmark-icon'] as const

/** Other texts in the right column the hovered toggle's text overlaps, as "a / b". */
async function overlaps(page: Page, testid: string): Promise<string[]> {
  await page.getByTestId(testid).hover()
  return page.evaluate((id) => {
    const column = document.querySelector('.side.right')
    const label = document.querySelector(`[data-testid="${id}"] .label`)
    if (column === null || label === null) return ['no column or label']
    const found: string[] = []
    const apart = (a: DOMRect, b: DOMRect) =>
      a.right <= b.left + 0.5 ||
      a.left >= b.right - 0.5 ||
      a.bottom <= b.top + 0.5 ||
      a.top >= b.bottom - 0.5
    /** The shown text boxes under `root`: out-of-sight (clipped) and unlaid ones left out. */
    const texts = (root: Node) => {
      const shown: { text: string; box: DOMRect }[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const text = node.textContent?.trim() ?? ''
        if (text === '') continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const box = range.getBoundingClientRect()
        if (box.width <= 1 || box.height <= 1) continue
        const style = getComputedStyle(node.parentElement as Element)
        if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue
        shown.push({ text, box })
      }
      return shown
    }
    // Its own pieces (name, status, key) side by side, not printed over each other.
    const own = texts(label)
    own.forEach((a, i) =>
      own.slice(i + 1).forEach((b) => {
        if (!apart(a.box, b.box)) found.push(`${a.text} / ${b.text}`)
      }),
    )
    const whole = label.getBoundingClientRect()
    for (const other of texts(column)) {
      if (own.some((o) => o.text === other.text && o.box.x === other.box.x)) continue
      if (!apart(other.box, whole)) found.push(`${label.textContent?.trim()} / ${other.text}`)
    }
    return found
  }, testid)
}

test('@player no right-column hover text overlaps another text, each toggle off and on', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await page.goto('./#/')
  await expect(page.getByTestId('hud-bars')).toHaveText('64')
  await expect(page.getByTestId('sample-status')).toHaveText('loaded', { timeout: 30_000 })

  for (const id of ALL) expect(await overlaps(page, id), `${id}, off`).toEqual([])
  // The bare name while off.
  await page.getByTestId('toggle-loop').hover()
  await expect(page.getByTestId('toggle-loop')).toHaveAccessibleName('Loop')

  for (const id of TOGGLES) {
    await page.mouse.move(0, 0)
    await page.getByTestId(id).click()
    await expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true')
  }
  await page.mouse.move(0, 0)
  for (const id of ALL) expect(await overlaps(page, id), `${id}, on`).toEqual([])
  // Name and status, in one text.
  await expect(page.getByTestId('toggle-loop')).toHaveAccessibleName('Loop · bars 1–4')
  await expect(page.getByTestId('toggle-tempo')).toHaveAccessibleName('Tempo · 75%')
  await expect(page.getByTestId('toggle-pre-roll')).toHaveAccessibleName('Pre-roll · 3 beats')
  await expect(page.getByTestId('toggle-metronome')).toHaveAccessibleName('Metronome · on')
  expect(errors).toEqual([])
})
