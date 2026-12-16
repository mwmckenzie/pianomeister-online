/** Two bits a note, lowest first. */
const LETTERS = ['-', 'R', 'L'] as const

/** Hands as one letter per note (R, L, - for hidden) in two bits a note. */
export function packHands(letters: string): Uint8Array {
  const out = new Uint8Array(Math.ceil(letters.length / 4))
  for (let i = 0; i < letters.length; i++) {
    const code = Math.max(0, LETTERS.indexOf(letters[i] as (typeof LETTERS)[number]))
    out[i >> 2] = (out[i >> 2] as number) | (code << ((i & 3) * 2))
  }
  return out
}

/** The first `count` notes' hands again. */
export function unpackHands(bytes: Uint8Array, count: number): string {
  let out = ''
  for (let i = 0; i < count; i++) {
    out += LETTERS[((bytes[i >> 2] ?? 0) >> ((i & 3) * 2)) & 3] ?? '-'
  }
  return out
}
