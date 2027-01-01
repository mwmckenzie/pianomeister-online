import type { Page } from '@playwright/test'

import { expect } from './fixtures'
import { asRows } from './practisedTakes'
import { SONG_IDS } from './support'

/** Writes takes into the app's database as it keeps them, bytes and all. */
export async function seedTakes(page: Page, takes: Parameters<typeof asRows>[0]): Promise<void> {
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

/** Opens the Minuet's analysis with these takes, at a moment of its own. */
export async function openAnalysis(
  page: Page,
  takes: Parameters<typeof asRows>[0],
  now: number,
): Promise<void> {
  await page.clock.setFixedTime(now)
  await page.goto('./#/debug')
  await expect(page.getByTestId('fixture-select')).toBeVisible()
  await seedTakes(page, takes)
  await page.goto(`./#/analysis/${SONG_IDS.minuet}`)
}
