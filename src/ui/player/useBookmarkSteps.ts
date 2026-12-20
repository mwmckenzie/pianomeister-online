import { onBeforeUnmount } from 'vue'

import type { Bookmark } from '@/core/practice/Bookmark'
import { rangeLabel } from '@/core/practice/bookmarkNames'
import { clampRange } from '@/core/practice/clampRange'
import { stepBookmark } from '@/core/practice/stepBookmark'

import { KEY_SETTLE_MS } from '../input/KEY_SETTLE_MS'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { usePracticeStore } from '../stores/practiceStore'
import { useToastStore } from '../stores/toastStore'

/**
 * Next / Previous bookmark (brief decision 89): steps through the loaded song's bookmarks without
 * the picker. Each step stops playback and says at once where it is; the bookmark itself loads
 * when stepping pauses for KEY_SETTLE_MS, so a run of steps (a dial) is one load. Once that's done
 * the notice names what is loaded; a load that fails or gives way to another takes it away.
 */
export function useBookmarkSteps(options: {
  /** Stops playback, if it plays: the take ends and is saved as at any Stop. */
  readonly stop: () => void
  /** Loads a bookmark of the loaded song, as the picker does; whether it was loaded. */
  readonly open: (bookmark: Bookmark) => Promise<boolean>
}) {
  const practice = usePracticeStore()
  const bookmarks = useBookmarkStore()
  const toasts = useToastStore()

  /** The bookmark stepped to, until it's loaded. */
  let pending: Bookmark | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let loading: { readonly bookmark: Bookmark; readonly done: Promise<void> } | null = null
  /** `open` is being called: the load that starts is this one's own. */
  let opening = false
  let notice: number | null = null

  /** Its name, bars and tempo; an automatic name has those in it. */
  function textOf(b: Bookmark): string {
    if (b.autoName) return b.name
    const range = clampRange(b.config.loop, practice.bars.first, practice.bars.last)
    return `${b.name} · ${rangeLabel(range)} · ${b.config.tempoPercent}%`
  }

  function say(message: string): void {
    notice = toasts.showNotice(message)
  }

  function step(direction: -1 | 1): void {
    const songId = practice.songId
    if (songId === null) return
    const marks = bookmarks.forSong(songId)
    if (marks.length === 0) {
      say('No bookmarks in this song')
      return
    }
    const now = practice.now
    const bookmarkId = pending?.id ?? (now?.kind === 'bookmark' ? now.bookmark.id : null)
    const place = { bookmarkId, loop: practice.current.loop }
    const next = stepBookmark(marks, place, direction, practice.bars)
    if (next === null) {
      say(direction === 1 ? 'Last bookmark' : 'First bookmark')
      return
    }
    options.stop()
    pending = next
    say(textOf(next))
    clearTimeout(timer)
    timer = setTimeout(() => void load(), KEY_SETTLE_MS)
  }

  async function load(): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    const bookmark = pending
    if (bookmark === null) return
    opening = true
    const opened = options.open(bookmark)
    opening = false
    const done = opened.then((ok) => {
      if (loading?.done === done) loading = null
      // Stepped on, or something else was loaded, meanwhile: the notice is no longer this one's.
      if (pending !== bookmark) return
      pending = null
      const loaded = practice.bookmark
      if (ok && loaded?.id === bookmark.id) say(textOf(loaded))
      else clearNotice()
    })
    loading = { bookmark, done }
    await done
  }

  function clearNotice(): void {
    if (notice !== null) toasts.dismiss(notice)
    notice = null
  }

  /** Something else is being loaded: a step still on its way gives way to it. */
  function giveWay(): void {
    if (opening) return
    clearTimeout(timer)
    timer = undefined
    pending = null
    clearNotice()
  }

  /**
   * Runs `action` on the bookmark the notice names: at once, or after loading it if it's still on
   * its way (Play, or Save as bookmark, right after a step).
   */
  function whenLoaded(action: () => void): void {
    if (pending === null) action()
    else void (loading?.bookmark === pending ? loading.done : load()).then(action)
  }

  onBeforeUnmount(() => clearTimeout(timer))
  return { step, giveWay, whenLoaded, waiting: () => pending !== null }
}
