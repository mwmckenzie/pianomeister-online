/**
 * The longest way to pair two lists of keys in order, without any times: the written notes with the
 * presses, as [written, pressed] indexes. Someone who hurries, waits or drifts changes nothing in it.
 */
export function pairInOrder(
  written: readonly number[],
  pressed: readonly number[],
): readonly (readonly [number, number])[] {
  const width = pressed.length + 1
  // Which way the best pairing came from, for each pair of beginnings.
  const came = new Uint8Array((written.length + 1) * width)
  let above = new Uint16Array(width)
  for (let w = 1; w <= written.length; w++) {
    const row = new Uint16Array(width)
    for (let p = 1; p < width; p++) {
      const pair = written[w - 1] === pressed[p - 1] ? (above[p - 1] as number) + 1 : 0
      const skipWritten = above[p] as number
      const skipPressed = row[p - 1] as number
      const best = Math.max(pair, skipWritten, skipPressed)
      row[p] = best
      came[w * width + p] =
        pair > 0 && pair === best ? PAIR : skipWritten === best ? WRITTEN : PRESSED
    }
    above = row
  }
  const pairs: (readonly [number, number])[] = []
  let w = written.length
  let p = pressed.length
  while (w > 0 && p > 0) {
    const from = came[w * width + p]
    if (from === PAIR) pairs.push([--w, --p])
    else if (from === WRITTEN) w--
    else p--
  }
  return pairs.reverse()
}

const PAIR = 1
const WRITTEN = 2
const PRESSED = 3
