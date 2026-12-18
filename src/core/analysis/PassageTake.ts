import type { Take } from '../play/Take'

/** What a report needs of a take: not its input, which stays where it is. */
export type PassageTake = Pick<
  Take,
  | 'id'
  | 'songId'
  | 'bookmarkId'
  | 'startedAt'
  | 'end'
  | 'tempoPercent'
  | 'loop'
  | 'practising'
  | 'loops'
>
