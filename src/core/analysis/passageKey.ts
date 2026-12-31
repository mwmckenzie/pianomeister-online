import type { Passage } from './Passage'

/** The same for the same passage, and only then. */
export function passageKey({ songId, loop, hands }: Passage): string {
  return `${songId}|${loop === null ? 'full' : `${loop.startBar}-${loop.endBar}`}|${hands}`
}
