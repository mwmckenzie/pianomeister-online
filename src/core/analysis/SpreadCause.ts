/** What most of a session's attack spread comes from, where that can be said. */
export type SpreadCause =
  | { readonly kind: 'pace' }
  | {
      readonly kind: 'jumps'
      /** The bars they were in, in order, with the middle size of each, ms: positive is a pause. */
      readonly at: readonly { readonly bar: number; readonly ms: number; readonly loops: number }[]
    }
