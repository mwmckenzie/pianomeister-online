import { startsPass } from '../play/startsPass'
import type { TakeAnchor } from '../play/Take'

/** The anchors of one time through: where its clock met the song, and again after a jump ahead. */
export function passAnchors(anchors: readonly TakeAnchor[], pass: number): readonly TakeAnchor[] {
  let at = 0
  return anchors.filter((anchor, i) => {
    if (startsPass(anchor, anchors[i - 1])) at++
    return at === pass
  })
}
