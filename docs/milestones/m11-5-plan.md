# Milestone 11.5: rolling hand cages (plan)

Branch `feat/m11-5-rolling-cages`. Spec: `docs/milestones/m11-5.md`; mockup: `docs/design/m11-5/source/QGCagesRolling.dc.html`.

**Since the spec was written:**

- **Cage borders** are centred on the outline (half outside, half inside). Ribbons and stretched edges follow the same rule.
- **The playfield layer order** is brief decision 132. Ribbons belong to their hand's cage: the left hand at layer 7, the right at layer 8.
- **Culling windows and presizing** (milestone 11) now cover note layers. This plan extends them to the cages, positions and ribbons included.

## Order of work

1. **The planner** (pure `core/` code) and its unit tests.
2. **The review sheet**, so you can judge the shapes before any rendering work. Stop for your verdict on the shapes and weights.
3. **Rendering:** `CageLayer` with non-bar positions, ribbons, stretched edges and overlaps, with culling and presizing.
4. **Settings and the look migration;** the worker and caching; e2e tests; full validation on a clean build of the exact commit; the PR.

## 1. The planner (`src/core/cages/rolling/`)

One export per file, each with its spec:

| File                                                                  | What it does                                                                                                                                                                                                                                      |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HandPosition.ts`, `HandMove.ts`, `CageOverlap.ts`, `RollingCages.ts` | The spec's output types. Times are ticks; each position and move also carries its hand.                                                                                                                                                           |
| `RollingSettings.ts`                                                  | `comfortSpan`, `maxStretch`, `balance` (0–1), `minWidth`. `minWidth` is clamped to ≥ 5 here, whatever is stored, so the floor holds under any settings.                                                                                           |
| `ROLLING_COSTS.ts`                                                    | The named raw weights (comfort, shape change, move fixed and per semitone, free-time discount, legato penalty, fit), in one file, not exposed as settings.                                                                                        |
| `onsetGroups.ts`                                                      | A hand's notes in onset groups (onsets within 30 ms, through the tempo map, as in the split), each with its onsets and the notes still held.                                                                                                      |
| `candidateWindows.ts`                                                 | The states for one group: every `[lo, hi]` within 21–108 that covers the group's sounding notes, `minWidth ≤ hi − lo ≤ maxStretch`. A group wider than `maxStretch` gets exactly its span, marked stretched. That's a few dozen states per group. |
| `planHand.ts`                                                         | The Viterbi search over the groups, with the spec's cost terms. Comfort is charged per beat held, from this group's onset to the next. The fit term pulls spare room towards the next groups' notes, so spare room points ahead.                  |
| `handPositions.ts`                                                    | Step 2: runs of equal windows become positions. A width change without a centre shift is a "reshape" (drawn as the cage changing shape), not a move. Rests keep the position. Nothing after the hand's last note.                                 |
| `placeMoves.ts`                                                       | Step 3: each move runs from the release of the hand's last note needing the old window to the first onset in the new one. Held notes the new window also covers don't block it. A legato move is recorded with `start = end`.                     |
| `resolveOverlaps.ts`                                                  | Step 4, in the spec's order: use spare room, then delay the incoming hand's move (within its free time), otherwise record an overlap. Never adds a move.                                                                                          |
| `planRollingCages.ts`                                                 | Puts it together for a song, or for one loop region (planned as its own passage, from the region's notes only).                                                                                                                                   |
| `rollingCageStats.ts`                                                 | The review stats per hand: average width, % of time above `comfortSpan`, moves per bar, longest stretch held (beats), % of moves in free time.                                                                                                    |

**Inputs:**

- the song's notes, with their hand from `handOf` (hidden notes are left out);
- the tempo map, for the 30 ms groups;
- the bar map: the hand's last note, loop edges, and beats for the comfort term.

**Note ends:** written ends, ignoring the pedal, as in milestone 10.

**Unit tests:** the spec's list, all of it:

- **Optimality:** the DP against a brute force over every state sequence on small inputs (3–5 groups).
- **Comfort:** a long passage within a fifth gets one comfortable cage; a brief octave stretches briefly; a held stretch over 10 semitones becomes a move when there is free time.
- **Balance:** both ends of the slider shift the plan the expected way.
- **The minimum width** is never violated, under random settings and songs.
- **Spare room** points ahead.
- **Move timing** with rests, legato and held notes.
- **The overlap order,** and never an added move.
- **A stretched chord.**
- **Stop after the last note.**
- **Loop regions** planned independently.
- **Hidden notes** ignored.
- **The mockup's passage,** as a fixture: three bars with the expected positions and moves. A new synthetic MIDI file from a `scripts/make-*` script, so it can be played too.

## 2. The review sheet

**Produced by `npm run cages:review -- [<file>:<bars> ...]`** (`scripts/cages-review.mjs`, like `bench:hands`; not part of `check`):

- **Pipeline:** each passage runs through the app's own code: MIDI import, the hand detection the player uses (or a file's right/left track names, which are its truth), By bar (`computeHandCages`) and Rolling (`planRollingCages`). No WebGL.
- **Drawing:** top-down SVG, as in the mockup. Time runs up, keys across, with a keyboard strip at the bottom. Notes are coloured by hand; cages as outlines and fills; ribbons as dashed trapezoids; stretched positions with a double edge; overlaps hatched.
- **Each passage:** By bar and Rolling side by side, at the same scale, with the stats table per hand under them.
- **Output:** `test-results/cages-review/index.html` (one page, every passage), plus PNGs of the bundled and fixture passages in `docs/milestones/m11-5/review/` for the report. **Passages from your local folder are never committed;** they appear only in `test-results/`.

**Corpus stats:** `npm run bench:cages -- <folder>`, the same stats over your 215 files with named hands (both styles, per file and overall, `--costs=<JSON>` to try weights). It prints a table and can write JSON to compare two weight sets.

**The passages, at least 8:**

| #    | Passage                                          | Why                                                                               |
| ---- | ------------------------------------------------ | --------------------------------------------------------------------------------- |
| 1    | The mockup's passage (new fixture, 3 bars)       | the spec's own example: early ribbon, one move not two, L waits for R             |
| 2    | Minuet in G, bars 1–16                           | a melody mostly within a fifth: should be one comfortable cage for long spans     |
| 3    | Minuet in G, bars 17–32                          | runs that leave a fifth: moves, ideally in free time                              |
| 4    | Canon in D, bars 1–12                            | the left hand's ground bass: octave leaps (brief stretch, or moves?)              |
| 5    | Canon in D, a fast variation (bars around 45–60) | quick right-hand runs over more than an octave: moves vs stretch                  |
| 6    | Invention No. 1, bars 1–8                        | two voices close together: overlaps and the delay rule                            |
| 7    | `cages-demo.mid` (milestone 10 fixture)          | a mid-bar shift: By bar's wide cage vs Rolling's two positions                    |
| 8    | `dense-short.mid`                                | wide chords: stretched states                                                     |
| 9–12 | 3–4 passages from your local folder              | real repertoire; you name them, or I pick the files whose By-bar cages are widest |

## 3. Rendering: CageLayer with non-bar regions and ribbons

`CageRegion` already has arbitrary tick edges (milestone 10 joins bars into regions), so positions need no new idea. What's new:

- **Trapezoids:** `CageRegion` gains optional end keys (`endLowMidi`, `endHighMidi`), and the instance data gains the end edges (`x0`, `x1` at the end). The vertex shader interpolates the left and right edges along the piece. The fragment's signed distance uses the distance to the slanted sides (horizontal distance × cos of the slope), so borders stay centred and of even width on slants. A position is a trapezoid with equal ends.
- **One more instance attribute, the kind:**
  - **a position;**
  - **a reshape:** the cage changing width without a move. It joins its neighbours with open ends, so no line is drawn between them;
  - **a move ribbon:** the hand's colour at `moveOpacity` × the fill opacity, with a dashed border when the look has a border;
  - **a stretched position:** a second, thinner line just inside the border;
  - **an overlap:** a neutral diagonal hatch.
- **Layers (decision 132):** each hand's positions, reshapes and ribbons are instances of that hand's layer: left 7, right 8. Overlaps are instances of the right hand's layer (8), so they draw over both cages (question 4). No new mesh or draw call: ribbons and overlaps batch with the cages.
- **Minimum ribbon length:** 1/8 beat, ending at the new position's first onset (a legato move).
- **Loop dimming and Next repeat:** as today. The cage layers are already loop-repeat sources.
- **Carried rests:** a rolling position held over a rest keeps milestone 10's "Carried bars" strength for those spans (question 9).

**Culling and presizing (milestone 11):** the cage layers move onto the same path as the notes:

- **Instance data:** packed with `packInstances`, sorted by start. A ribbon's span is its move's start to end.
- **Culling:** each cage layer, the pedal cage included, gets an `InstanceWindow`. It joins the song's windows, so it's culled per frame like the notes.
- **Presizing:** `Engine.presizeWindows` sizes its buffers, and its loop repeats' slots, for the largest window. No cage buffer grows while playing.
- **Replacing the regions** (a setting change, the plan arriving, a loop's plan) replaces the window's data and re-presizes, never while playing.

**By bar:** unchanged. Its regions go through the same path, so the only difference is culling, which the pixel tests check.

**Checks:**

- **Benchmark:** the `dense` and `loop` segments.
- **The culling pixel tests:** both styles. The cages demo is added to the dense set.

## 4. Settings and the look migration

**New `handCages` keys** (registry, each with reset, in the Hand cages group):

| Key            | Label                             | Default | Range                                   |
| -------------- | --------------------------------- | ------- | --------------------------------------- |
| `style`        | Cage style                        | Rolling | By bar, Rolling                         |
| `comfortSpan`  | Comfortable hand span             | 7       | 5–9 semitones                           |
| `maxStretch`   | Maximum stretch                   | 12      | 10–16 semitones                         |
| `balance`      | Prefer moving ↔ prefer stretching | 0.5     | 0–1                                     |
| `minWidth`     | Minimum width                     | 5       | 5–8 semitones, never below 5            |
| `showMoves`    | Show moves                        | on      |                                         |
| `moveOpacity`  | Move ribbon opacity               | 0.5     | 0–1, a share of the cage's fill opacity |
| `showOverlaps` | Mark shared keys                  | on      |                                         |

- **Shown only with Rolling:** the planner keys, moves and overlaps; By bar shows only milestone 10's keys.
- **Cross-setting rule,** like `constrainKeyboard`: `comfortSpan ≥ minWidth`. The ranges already keep `maxStretch` above `comfortSpan`.

**Migration:** `SETTINGS_VERSION` 11 → 12; one step for stored settings and saved looks alike.

- **What it does:** a stored `handCages` section without `style` gets `style: 'byBar'`. So the player's current settings and every saved look keep By bar until changed, and nothing changes under anyone.
- **New players** get the default, Rolling.
- **Built-in looks with cages** (Study, Blueprint) set `style: 'rolling'`, so picking or re-applying them gives Rolling.
- **Looks** export and import the new keys; an imported older look is migrated the same way.

**Unit tests:**

- the migration (settings and look values from v11);
- the cross-setting rule;
- `minWidth` never below 5;
- the built-in looks' values.

**Worker and caching:**

- **Where it runs:** the planner runs in the hands worker, as a new request kind (`cages`). It gets the notes (pitch, ticks, seconds, hand), the bar data and the settings, and returns `RollingCages`.
- **Cache:** in memory, keyed by the song, the hands' resolved hash and the cage settings. A loop region's plan is keyed by its bars as well.
- **When:** the request goes out with the song load (as milestone 10's cages are computed now), and again when a loop is set or a planner setting changes.
- **Playlists:** each song's plan is shifted onto the timeline per deck, as By bar is (`buildTimeline`).

**The settings page:** the Hand cages section gets a "Cage style" segmented control, then the Rolling keys (hidden for By bar).

## 5. E2e (`@cages`) and validation

**E2e:**

- Rolling on the mid-bar-shift fixture shows two positions in that bar, through the `?stats=1` hook (it gains positions, moves and overlaps per hand).
- By bar gives milestone 10's cages exactly.
- The style switch rebuilds nothing else.
- The pixel tests pass on both styles.

**Validation:**

- **While building:** the fast loop.
- **Before the PR:** full validation once (check, affected e2e, the long pixel cases, the Floor twice, the standard suite), on a clean build of the exact commit, with the commit id in the report.

## Questions

1. **Existing players' current settings:** the migration gives By bar to anyone with stored settings, even someone on an unchanged Study, so nothing changes under them. New players and re-picked built-in looks get Rolling. Or should an unchanged Study/Blueprint switch to Rolling too? I recommend By bar for everyone with stored settings, as the spec says ("nothing changes under anyone").
2. **`minWidth` for By bar:** does it apply to By bar too, or only to Rolling? I recommend Rolling only, so By bar stays exactly milestone 10 (5 semitones).
3. **Before the worker's plan arrives** (tens of milliseconds after a load): draw no cages, or By bar until the plan arrives? I recommend no cages, which then appear: never a visible swap of styles.
4. **Overlaps:** a neutral hatch drawn by the right hand's layer (8), over both cages, in one fixed neutral colour (a light grey at low opacity), not a new look setting. Is that right?
5. **`moveOpacity`:** the spec says "0.5 × cage fill". I read it as a share of the cage's fill opacity, default 0.5, so ribbons follow the look's fill. The dashed edge uses the cage's border at the same share. Right?
6. **Loops:** inside the loop region (and its Next repeats) the loop's own plan replaces the song's; outside it, the song's plan. Where they meet, positions are cut with closed edges. Is that right?
7. **Your local passages for the sheet:** will you name 3–4 (file and bars), or shall I pick the files whose By-bar cages are widest?
8. **The mockup's caption** says "fewest moves", while the spec's cost model says "not fewest moves". I follow the spec. Fine?
9. **Rests:** a rolling position held over a rest is drawn at milestone 10's "Carried bars" strength, as By bar does. Or at full strength, since rolling positions aren't bar-based?
10. **Listening mode (playlists):** cages there use the same plan per song, shifted per deck. Fine?
