import { type Page } from '@playwright/test'
import { expect, test } from './fixtures'

import { readStore, seedBookmark, seedPractice, sideButton, watchErrors } from './support'

/**
 * Focus and keys in the song picker, with the keyboard alone (fix(m7.5); brief decisions 86, 90,
 * 91): the search box never takes focus by itself, ↑/↓ move the list in use, and the keys the
 * picker has no use for are the player's.
 */

const search = (page: Page) => page.getByTestId('picker-search')
const picker = (page: Page) => page.getByTestId('song-picker')
const list = (page: Page, name: 'Songs' | 'What to load') => page.getByRole('listbox', { name })
const song = (page: Page) => page.locator('[data-testid="picker-song"][aria-selected="true"]')
const entry = (page: Page) => page.getByTestId('picker-entry-name')
const bookmarkNames = async (page: Page) =>
  (await readStore<{ name: string }>(page, 'bookmarks')).map((b) => b.name).sort()

/** The player with two bookmarks in the Minuet, the picker opened by its key, songs A–Z. */
async function openPicker(page: Page): Promise<void> {
  await page.goto('./#/')
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await seedPractice(page, {
    bookmarks: [
      seedBookmark('a', 'Opening', { startBar: 1, endBar: 4 }),
      seedBookmark('b', 'Middle', { startBar: 17, endBar: 32 }),
    ],
  })
  await expect(page.getByTestId('hud-title')).toHaveText('Minuet in G')
  await page.keyboard.press('o')
  await expect(list(page, 'Songs')).toBeFocused()
  await expect(song(page)).toContainText('Minuet in G')
}

test('@shortcuts picker: B with nothing focused saves a bookmark and types nothing', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPicker(page)
  // Focus on nothing at all, as after a click on plain text.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('b')
  await expect(page.getByTestId('toast')).toContainText('Saved “Bars 1–64')
  await expect(search(page)).toHaveValue('')
  await expect(search(page)).not.toBeFocused()
  await expect(picker(page)).toBeVisible()
  await expect.poll(() => bookmarkNames(page)).toHaveLength(3)
  expect(errors).toEqual([])
})

test('@shortcuts picker: B saves what is loaded, not the marked row; from a list too', async ({
  page,
}) => {
  await openPicker(page)
  // Another song is marked; the player still has the Minuet.
  await page.keyboard.press('ArrowDown')
  await expect(song(page).getByTestId('song-title')).not.toHaveText('Minuet in G')
  await page.keyboard.press('b')
  await expect(page.getByTestId('toast')).toContainText('Saved “Bars 1–64')
  await expect
    .poll(
      async () =>
        new Set((await readStore<{ songId: string }>(page, 'bookmarks')).map((b) => b.songId)).size,
    )
    .toBe(1)
})

test('@shortcuts picker: the search box takes focus only from / or a click', async ({ page }) => {
  const errors = watchErrors(page)
  await openPicker(page)
  // Letters without a command type nothing either.
  for (const key of ['x', 'z', '1', 'ArrowDown', ']', '[']) {
    await page.keyboard.press(key)
    await expect(search(page)).not.toBeFocused()
  }
  await expect(search(page)).toHaveValue('')

  await page.keyboard.press('/')
  await expect(search(page)).toBeFocused()
  await expect(search(page)).toHaveValue('')
  await page.keyboard.type('b/canon')
  await expect(search(page)).toHaveValue('b/canon')
  await search(page).fill('canon')
  await expect(page.getByTestId('picker-song')).toHaveCount(2)

  // The first Esc leaves the box and keeps the text; the list's new rows didn't move focus.
  await page.keyboard.press('Escape')
  await expect(picker(page)).toBeVisible()
  await expect(search(page)).toHaveValue('canon')
  await expect(list(page, 'Songs')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(picker(page)).toBeHidden()

  await page.keyboard.press('o')
  await expect(list(page, 'Songs')).toBeFocused()
  await search(page).click()
  await expect(search(page)).toBeFocused()
  expect(errors).toEqual([])
})

test('@shortcuts picker: in the search box ↑/↓ and Enter are the songs’, ←/→, Home and End the text’s', async ({
  page,
}) => {
  await openPicker(page)
  await page.keyboard.press('/')
  await page.keyboard.type('canon')
  await expect(page.getByTestId('picker-song')).toHaveCount(2)
  const titles = page.getByTestId('picker-song').getByTestId('song-title')
  const [first, second] = await titles.allTextContents()
  await expect(song(page).getByTestId('song-title')).toHaveText(first ?? '')
  await page.keyboard.press('ArrowDown')
  await expect(song(page).getByTestId('song-title')).toHaveText(second ?? '')
  await page.keyboard.press('ArrowUp')
  await expect(song(page).getByTestId('song-title')).toHaveText(first ?? '')
  await expect(search(page)).toBeFocused()

  // The caret moves; no list is switched.
  const caret = () => search(page).evaluate((el) => (el as HTMLInputElement).selectionStart)
  await page.keyboard.press('Home')
  expect(await caret()).toBe(0)
  await page.keyboard.press('ArrowRight')
  expect(await caret()).toBe(1)
  await page.keyboard.press('ArrowLeft')
  expect(await caret()).toBe(0)
  await page.keyboard.press('End')
  expect(await caret()).toBe(5)
  await expect(search(page)).toBeFocused()

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(picker(page)).toBeHidden()
  await expect(page.getByTestId('hud-title')).toHaveText(second ?? '')
})

test('@shortcuts picker: ↑/↓ step through the bookmarks once their list is in use', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPicker(page)
  await expect(list(page, 'Songs')).toHaveClass(/in-use/)
  await page.keyboard.press(']')
  await expect(list(page, 'What to load')).toBeFocused()
  await expect(list(page, 'What to load')).toHaveClass(/in-use/)
  await page.keyboard.press('ArrowDown')
  await expect(entry(page)).toHaveText('Opening')
  await page.keyboard.press('ArrowDown')
  await expect(entry(page)).toHaveText('Middle')
  // The song stays; at the end the bookmark does.
  await page.keyboard.press('ArrowDown')
  await expect(entry(page)).toHaveText('Middle')
  await expect(song(page)).toContainText('Minuet in G')

  // Also with focus on nothing, and after a click on a bookmark.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('ArrowUp')
  await expect(entry(page)).toHaveText('Opening')
  await page.getByTestId('picker-full-song').click()
  await page.keyboard.press('ArrowDown')
  await expect(entry(page)).toHaveText('Opening')

  // Back on the songs, ↓ is theirs; ←/→ switch as [ ] do.
  await page.keyboard.press('[')
  await expect(list(page, 'Songs')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(list(page, 'What to load')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(picker(page)).toBeHidden()
  await expect(page.getByTestId('hud-bookmark')).toHaveText('Opening')
  expect(errors).toEqual([])
})

test('@shortcuts picker: the player’s keys act on the player, and one that opens a page closes it', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPicker(page)
  const tempo = page.getByTestId('hud-tempo-percent')
  await page.keyboard.press('-')
  await expect(tempo).toHaveText('95%')
  await page.keyboard.press('0')
  await expect(tempo).toHaveText('100%')
  await expect(picker(page)).toBeVisible()

  // O is open already; a focused button keeps Enter and Space.
  await page.keyboard.press('o')
  await expect(picker(page)).toBeVisible()
  await page.getByTestId('picker-sort-title').focus()
  await page.keyboard.press('Space')
  await expect(page.getByTestId('transport-state')).not.toHaveText('playing')

  await page.keyboard.press(',')
  await expect(page.getByTestId('settings-window')).toBeVisible()
  await expect(picker(page)).toBeHidden()
  await page.getByTestId('close-settings').click()
  await expect(page.getByTestId('settings-window')).toBeHidden()

  await page.keyboard.press('o')
  await expect(list(page, 'Songs')).toBeFocused()
  await page.keyboard.press('?')
  await expect(page.getByTestId('shortcuts-sheet')).toBeVisible()
  await expect(picker(page)).toBeHidden()
  await page.keyboard.press('Escape')

  await page.keyboard.press('o')
  await expect(list(page, 'Songs')).toBeFocused()
  await page.keyboard.press('l')
  await expect(page).toHaveURL(/#\/library/)
  await expect(picker(page)).toBeHidden()
  expect(errors).toEqual([])
})

test('@shortcuts picker: a bound mouse button works from the search box', async ({ page }) => {
  await page.addInitScript(() => {
    const back = {
      kind: 'mouse',
      input: 'back',
      ctrl: false,
      alt: false,
      shift: false,
      meta: false,
    }
    const stored = JSON.parse(localStorage.getItem('pianomeister.settings') ?? '{}')
    stored.shortcuts = { ...stored.shortcuts, tempoDown: [back] }
    localStorage.setItem('pianomeister.settings', JSON.stringify(stored))
  })
  await openPicker(page)
  await page.keyboard.press('/')
  await page.keyboard.type('min')
  await sideButton(page, 'back')
  await expect(page.getByTestId('hud-tempo-percent')).toHaveText('95%')
  await expect(search(page)).toHaveValue('min')
})

test('@shortcuts / and Esc in the Library’s and Bookmarks’ search; Playlists’ Add songs takes ↑/↓ and Enter', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await openPicker(page)
  await page.keyboard.press('Escape')
  await expect(picker(page)).toBeHidden()
  for (const [path, id] of [
    ['library', 'search'],
    ['bookmarks', 'bookmark-search'],
  ] as const) {
    await page.goto(`./#/${path}`)
    const box = page.getByTestId(id)
    await expect(box).toBeVisible()
    await expect(box).not.toBeFocused()
    await page.keyboard.press('/')
    await expect(box).toBeFocused()
    await page.keyboard.type('min')
    await page.keyboard.press('Escape')
    await expect(box).not.toBeFocused()
    await expect(box).toHaveValue('min')
    await expect(page).toHaveURL(new RegExp(`#/${path}`))
  }

  await page.goto('./#/playlists')
  await page.getByTestId('playlist-new').click()
  await expect(page.getByTestId('playlist-name')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('/')
  const add = page.getByTestId('playlist-add-search')
  await expect(add).toBeFocused()
  await page.keyboard.type('canon')
  const found = page.getByTestId('playlist-add-song')
  await expect(found).toHaveCount(2)
  await expect(found.first()).toHaveClass(/marked/)
  await page.keyboard.press('ArrowDown')
  await expect(found.nth(1)).toHaveClass(/marked/)
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('playlist-row')).toHaveCount(1)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('playlist-row')).toHaveCount(2)
  // Still in the box, for the next song; Esc leaves it, and the page stays.
  await expect(add).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(add).toHaveValue('canon')
  await expect(page.getByTestId('playlists-page')).toBeVisible()
  expect(errors).toEqual([])
})
