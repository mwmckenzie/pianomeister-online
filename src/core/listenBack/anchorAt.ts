import type { TakeAnchor } from '../play/Take'

/** The anchor a time of the time through goes by: the last before it, else its first. */
export function anchorAt(anchors: readonly TakeAnchor[], at: number): TakeAnchor {
  return [...anchors].reverse().find((a) => a.at <= at) ?? (anchors[0] as TakeAnchor)
}
