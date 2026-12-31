import type { Hand } from '@/core/hands/Hand'

import { ANALYSIS_COLOURS as C } from './ANALYSIS_COLOURS'

/** How a hand is drawn where the hands are told apart: never by its colour alone. */
export interface PartLook {
  readonly name: string
  /** In a bar's header; none where there's only one to tell. */
  readonly letter: string
  readonly colour: string
  readonly diamond: boolean
  /** An SVG stroke-dasharray. */
  readonly dash: string
}

export function partLook(part: Hand | null): PartLook {
  if (part === 'right')
    return { name: 'right hand', letter: 'R', colour: C.right, diamond: false, dash: 'none' }
  if (part === 'left')
    return { name: 'left hand', letter: 'L', colour: C.left, diamond: true, dash: '5 3' }
  return { name: 'both hands together', letter: '', colour: C.press, diamond: false, dash: 'none' }
}
