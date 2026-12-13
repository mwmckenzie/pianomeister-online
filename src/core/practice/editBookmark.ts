import type { Bookmark } from './Bookmark'
import type { BookmarkEdit } from './BookmarkEdit'
import { autoBookmarkName } from './bookmarkNames'

/**
 * A bookmark with one edit applied (brief decision 69): typing a name makes it custom (an empty
 * one keeps the old name); the reset makes it automatic again; an automatic name follows the
 * settings.
 */
export function editBookmark(bookmark: Bookmark, edit: BookmarkEdit, now: number): Bookmark {
  const config = edit.config ?? bookmark.config
  const autoName = edit.autoName ?? (edit.name === undefined ? bookmark.autoName : false)
  const typed = edit.name?.trim() ?? ''
  const name = autoName ? autoBookmarkName(config) : typed === '' ? bookmark.name : typed
  const loop = edit.config?.loop
  const rangeEdited =
    loop !== undefined &&
    (loop.startBar !== bookmark.config.loop.startBar || loop.endBar !== bookmark.config.loop.endBar)
  // Checked once the range is set again or confirmed; any other edit leaves the mark.
  const { checkBars, ...rest } = bookmark
  const keep = checkBars === true && edit.barsChecked !== true && !rangeEdited
  return { ...rest, ...(keep ? { checkBars } : {}), config, autoName, name, updatedAt: now }
}
