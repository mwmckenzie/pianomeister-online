/** Bundled songs whose file changed or went (milestone 12): what their stored data becomes. */
export interface SongReplacements {
  /** Old id → the new song's id, and whether its bar count and meter are the same. */
  readonly renamed: Readonly<Record<string, { readonly newId: string; readonly sameBars: boolean }>>
  /** Old ids dropped with no replacement: their data shows as a missing song. */
  readonly dropped: readonly string[]
}
