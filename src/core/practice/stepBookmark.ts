import type { LoopRange } from '../transport/LoopRange'
import type { Bookmark } from './Bookmark'
import { clampRange } from './clampRange'

/** Where the player is among a song's bookmarks: on one, or at a setup that matches none. */
export interface BookmarkPlace {
  /** The bookmark the setup matches exactly, or the one on its way. */
  readonly bookmarkId: string | null
  /** The loop in effect; null is the whole song. */
  readonly loop: LoopRange | null
}

/**
 * The bookmark before (-1) or after (1) `place`, by start bar, then end bar, then age; null at
 * either end. From a setup that matches none: the first that starts after the loop's start, or the
 * last that starts before it. Without a loop that's the song's first bookmark, and none before.
 */
export function stepBookmark(
  bookmarks: readonly Bookmark[],
  place: BookmarkPlace,
  direction: -1 | 1,
  bars: { readonly first: number; readonly last: number },
): Bookmark | null {
  const range = (b: Bookmark) => clampRange(b.config.loop, bars.first, bars.last)
  const ordered = [...bookmarks].sort(
    (a, b) =>
      range(a).startBar - range(b).startBar ||
      range(a).endBar - range(b).endBar ||
      a.createdAt - b.createdAt,
  )
  const at = ordered.findIndex((b) => b.id === place.bookmarkId)
  if (at >= 0) return ordered[at + direction] ?? null
  const start = place.loop?.startBar ?? -Infinity
  return (
    (direction === 1
      ? ordered.find((b) => range(b).startBar > start)
      : ordered.reverse().find((b) => range(b).startBar < start)) ?? null
  )
}
