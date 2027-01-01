import type { TimeThrough } from '@/core/listenBack/TimeThrough'

/** Tells the rows of the list apart. */
export const rowKey = ({ takeId, pass, startBar }: TimeThrough): string =>
  [takeId, pass, startBar].join(':')
