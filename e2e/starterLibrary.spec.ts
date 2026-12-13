import { expect, test } from './fixtures'

import { seedBookmark, seedPractice, watchErrors } from './support'

/** Milestone 12: the bundled Minuet before it was replaced (its file's hash), and Invention 1. */
const OLD_MINUET = '23a649ebc53696bc6ce551246cc0ef74ee99f1e1fa964d55a2997999527485ca'

const titleRow = (page: import('@playwright/test').Page, title: string) =>
  page
    .getByTestId('song-row')
    .filter({ has: page.getByTestId('song-title').getByText(title, { exact: true }) })

test('@library @bookmarks data on the old Minuet moves to ours when the database upgrades', async ({
  page,
}) => {
  const errors = watchErrors(page)
  // A database as milestone 11.6 left it (Dexie v10 = IndexedDB version 100), with a bookmark,
  // plays, a meter override and the last opened song on the old Minuet's id. Made once, before
  // the app opens it.
  await page.addInitScript((old) => {
    if (sessionStorage.getItem('seeded') !== null) return
    sessionStorage.setItem('seeded', '1')
    const open = indexedDB.open('pianomeister', 100)
    open.onupgradeneeded = () => {
      const db = open.result
      const store = (
        name: string,
        keyPath: string | string[],
        indexes: [string, string | string[]][],
      ) => {
        const s = db.createObjectStore(name, { keyPath })
        for (const [index, path] of indexes) s.createIndex(index, path)
        return s
      }
      const both: [string, string[]] = ['[profileId+songId]', ['profileId', 'songId']]
      store('uploads', 'songId', [['addedAt', 'addedAt']])
      store('songMeta', 'songId', [])
      store('meterOverrides', 'songId', []).put({
        songId: old,
        override: { timeSignature: { numerator: 4, denominator: 4 }, barOneStartTick: 0 },
      })
      store('handAssignments', ['profileId', 'songId'], [['songId', 'songId']])
      store('appState', 'key', []).put({
        key: 'lastOpened:default',
        value: JSON.stringify({ songId: old, bookmarkId: null }),
      })
      store('profiles', 'id', []).put({ id: 'default', name: 'Me', color: '#8AB4FF', createdAt: 0 })
      store('bookmarks', 'id', [both, ['songId', 'songId']]).put({
        id: 'b-old',
        profileId: 'default',
        songId: old,
        name: 'B section',
        autoName: false,
        config: {
          loop: { startBar: 17, endBar: 32 },
          tempoPercent: 100,
          handAudio: { right: 'on', left: 'on' },
          preRollBeats: 0,
          preRollMode: 'muted',
        },
        createdAt: 1,
        updatedAt: 1,
      })
      store('sessions', 'id', [
        ['profileId', 'profileId'],
        ['[profileId+endedAt]', ['profileId', 'endedAt']],
      ])
      store('playRecords', 'id', [
        both,
        ['[profileId+bookmarkId]', ['profileId', 'bookmarkId']],
        ['[profileId+startedAt]', ['profileId', 'startedAt']],
        ['profileId', 'profileId'],
        ['songId', 'songId'],
      ]).put({
        id: 'r-old',
        profileId: 'default',
        sessionId: 's',
        songId: old,
        bookmarkId: `full:${old}`,
        startedAt: Date.now() - 86_400_000,
        playedMs: 600_000,
        plays: 3,
      })
      store('looks', 'id', [['createdAt', 'createdAt']])
      store('playlists', 'id', [['profileId', 'profileId']])
      store('handDetections', 'songId', [])
      store('stages', 'id', [['createdAt', 'createdAt']])
    }
    open.onsuccess = () => open.result.close()
  }, OLD_MINUET)
  await page.goto('./#/library')
  // The last opened song, the plays and the bookmark are the new Minuet's now.
  const minuet = titleRow(page, 'Minuet in G')
  await expect(minuet.getByTestId('row-plays')).toHaveText('3')
  await expect(minuet).toContainText('1 bookmark')
  await minuet.click()
  // Its meter override described the old file, so it went.
  await expect(page.getByTestId('song-details')).toContainText('from file')
  await page.getByTestId('tab-bookmarks').click()
  await expect(page.getByTestId('bookmark-row').filter({ hasText: 'B section' })).toBeVisible()
  // Same bars in both Minuets: no "check the bars" mark.
  await expect(page.getByTestId('bookmark-row-check-bars')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('@bookmarks a bookmark on a replaced song with other bars says so until checked', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await seedPractice(page, {
    bookmarks: [{ ...seedBookmark('b', 'Middle', { startBar: 9, endBar: 16 }), checkBars: true }],
  })
  await page.goto('./#/bookmarks')
  await expect(page.getByTestId('bookmark-row-check-bars')).toHaveText(
    'Song replaced: check the bars',
  )
  await page.getByTestId('bookmark-row').filter({ hasText: 'Middle' }).click()
  await expect(page.getByTestId('bookmark-check-bars')).toBeVisible()
  await page.getByTestId('bookmark-bars-checked').click()
  await expect(page.getByTestId('bookmark-check-bars')).toHaveCount(0)
  await expect(page.getByTestId('bookmark-row-check-bars')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('bookmark-row').filter({ hasText: 'Middle' })).toBeVisible()
  await expect(page.getByTestId('bookmark-row-check-bars')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('@library a bundled song shows its source, licence and attribution', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('./#/library')
  await titleRow(page, 'Für Elise').click()
  const credits = page.getByTestId('details-credits')
  await expect(credits).toBeVisible()
  await expect(page.getByTestId('details-credits-licence')).toHaveText('CC BY-SA 3.0 DE')
  await expect(page.getByTestId('details-credits-licence').locator('a')).toHaveAttribute(
    'href',
    'https://creativecommons.org/licenses/by-sa/3.0/de/',
  )
  await expect(page.getByTestId('details-credits-attribution')).toHaveText(
    'Bernd Krueger, http://www.piano-midi.de',
  )
  // Our own file: CC0, made for PianoMeister, with what we changed.
  await titleRow(page, 'Minuet in G').click()
  await expect(page.getByTestId('details-credits-licence')).toHaveText('CC0 1.0')
  await expect(page.getByTestId('details-credits-from')).toHaveText('Made for PianoMeister')
  await expect(page.getByTestId('details-credits-changes')).toContainText('Ornaments written out')
  expect(errors).toEqual([])
})
