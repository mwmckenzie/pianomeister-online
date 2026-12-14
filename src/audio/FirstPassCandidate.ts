/**
 * A first pass of piano samples to choose from (milestone 14, round 1's table): which velocity
 * layers, and how far apart their samples are. `mf3` is the default; the others are for
 * listening checks (`?firstpass=`).
 */
export type FirstPassCandidate =
  'mf3' | 'mf4' | 'mf6' | 'mp3' | 'mf-all' | 'mp-all' | 'pp-mf4' | 'pp-mf6'
