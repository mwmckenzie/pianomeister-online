import type { HandCage } from '../cages/HandCage'
import type { Hand } from '../hands/Hand'
import type { HandNote } from '../hands/HandNote'
import type { PedalInterval } from '../song/PedalInterval'
import type { TransportSong } from '../transport/TransportSong'
import type { PlaylistTimelineSegment } from './TimelineSegment'

/**
 * Songs of a playlist placed one after another in time, as one song the transport, scheduler and
 * engine play unchanged (milestone 9.5): a common PPQ, a tempo map that takes each song's tempi
 * from its start, a bar map whose bars restart at each song, and every note tagged with its deck.
 */
export interface PlaylistTimeline {
  readonly song: TransportSong
  readonly ppq: number
  readonly notes: readonly (HandNote & { readonly deck: number })[]
  readonly pedalIntervals: readonly PedalInterval[]
  /** Each song's hand cages in timeline ticks, with the song's deck (milestone 10). */
  readonly handCages: Readonly<Record<Hand, readonly (HandCage & { readonly deck: number })[]>>
  readonly segments: readonly PlaylistTimelineSegment[]
  /**
   * How each song (in order) is placed (milestone 11.5): its deck, its ticks on the timeline,
   * and whether something of it starting at a song tick is still placed (from the middle of an
   * overlap the ending song starts nothing new). For what's placed later: rolling cages.
   */
  readonly placements: readonly {
    readonly deck: number
    readonly toTick: (songTick: number) => number
    readonly starts: (songTick: number) => boolean
  }[]
}
