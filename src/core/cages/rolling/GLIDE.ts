/**
 * A glide step (milestone 11.5, review round 2): each edge moves at most `semitones` and the
 * onsets are at most `beats` apart, as in runs, scales, arpeggios and close stretched chords.
 * A chain of them is one continuous shape that follows the notes, not moves with ribbons.
 */
export const GLIDE = { semitones: 3, beats: 1 } as const
