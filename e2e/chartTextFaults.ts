import type { Page } from '@playwright/test'

/**
 * What's wrong with the texts of the analysis page's charts (milestone 18, round 7): two that
 * overlap, one that leaves its bar's box, or a figure that is no number. Empty if all is well.
 */
export function chartTextFaults(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const faults: string[] = []
    const root = document.querySelector('[data-testid="analysis"]')
    if (root === null) return ['no analysis page']
    if (/NaN|Infinity|undefined/.test(root.textContent ?? '')) faults.push('a figure is no number')
    for (const svg of root.querySelectorAll('svg')) {
      const texts = [...svg.querySelectorAll('text')]
        .filter((t) => t.textContent?.trim())
        .map((t) => ({ text: t.textContent?.trim() ?? '', box: t.getBoundingClientRect(), el: t }))
      texts.forEach((a, i) => {
        for (const b of texts.slice(i + 1)) {
          // A line of text is taller than its letters: only more than that is an overlap.
          const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
          const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
          if (across > 0.5 && down > 4) faults.push(`"${a.text}" on "${b.text}"`)
        }
        const head = a.el.parentElement?.querySelector(':scope > rect.bar')?.getBoundingClientRect()
        if (head && (a.box.left < head.left - 0.5 || a.box.right > head.right + 0.5)) {
          faults.push(`"${a.text}" leaves its box`)
        }
      })
    }
    return faults
  })
}
