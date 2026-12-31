interface Fitted {
  /** The same text from its longest wording to its shortest. */
  readonly wordings: readonly string[]
  readonly room: number
}

/**
 * For each box the wording that fits it. Boxes of about the full size all use the same length of
 * wording, so a row reads alike; a smaller one goes on to a shorter wording, or to nothing.
 */
export function fitTexts(
  boxes: readonly Fitted[],
  widthOf: (text: string) => number,
): readonly string[] {
  const roomiest = Math.max(0, ...boxes.map((b) => b.room))
  const firstFit = ({ wordings, room }: Fitted, from: number) => {
    const at = wordings.findIndex((w, i) => i >= from && widthOf(w) <= room)
    return at < 0 ? wordings.length : at
  }
  const alike = boxes.filter((b) => b.room >= roomiest * 0.9 && b.wordings.length > 1)
  const common = Math.max(0, ...alike.map((b) => firstFit(b, 0)))
  return boxes.map((b) => {
    const from = Math.min(common, Math.max(0, b.wordings.length - 1))
    return b.wordings[firstFit(b, from)] ?? ''
  })
}
