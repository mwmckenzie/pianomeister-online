import type { YouPlay } from './YouPlay'

const LABELS: Readonly<Record<YouPlay, string>> = {
  none: 'off',
  left: 'left hand',
  right: 'right hand',
  both: 'both hands',
}

/** You play as its toggles show it. */
export function youPlayLabel(youPlay: YouPlay): string {
  return LABELS[youPlay]
}
