/** The limits behind the measures (Settings → MIDI → Advanced): none of them changes what's stored. */
export interface AnalysisRules {
  /** A release within this share of the meter's beat is in time… */
  readonly releaseBeats: number
  /** …but no more than this share of the note's length… */
  readonly releaseShare: number
  /** …and never less than this, in ms. */
  readonly releaseMinMs: number
}

export const DEFAULT_ANALYSIS_RULES: AnalysisRules = {
  releaseBeats: 0.125,
  releaseShare: 0.25,
  releaseMinMs: 40,
}
