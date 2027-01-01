/**
 * The analysis page's fixed colours (milestone 18): blue early, orange late, greys for the rest.
 * No red or green verdicts: nothing is graded. Marks that stand only for a measure take the menu
 * colours instead (useMenuColours); where early and late are drawn, nothing else is coloured.
 */
export const ANALYSIS_COLOURS = {
  early: '#6393ea',
  late: '#d0853f',
  middle: '#59637a',
  neutral: '#4a546b',
  /** A note without a figure. */
  outline: '#59637a',
  faint: '#333c50',
  earlier: '#a7b0c6',
  /** A release within what counts as in time. */
  inTime: '#9aa5bd',
  /** Presses that belong to no hand in particular. */
  press: '#dfe4ee',
  /** The hands on Loudness, clear of early and late (Matt, round 8). */
  right: '#38a892',
  left: '#a07be8',
} as const
