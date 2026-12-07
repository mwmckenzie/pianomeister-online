# Report: `feat/m11-5-rolling-cages` (milestone 11.5)

## Round 1, 2026-12-07: plan

**Done:**

- The spec and the mockup committed as given (`ae73cfb`).
- The plan written: `docs/milestones/m11-5-plan.md`. No code yet.

**Found while planning (in the plan):**

- **The cage layers aren't culled today:** every region is uploaded and the shader clips to what's visible. For the culling and presizing you asked for, the plan moves them onto the notes' `InstanceWindow` path (packed, culled per frame, presized). The pedal cage goes there too.
- **`CageRegion` already takes arbitrary tick edges,** since milestone 10 joins bars into regions. So positions need no new idea. Ribbons and reshapes need trapezoids: end edges per instance, with slanted borders kept centred.
- **The cages are computed on the main thread at load today** (`PlaybackSession`). The planner goes to the hands worker, as the spec asks.
- **The mockup's caption says "fewest moves";** the spec's cost model says not. The plan follows the spec (question 8).

**Decisions not in the instructions (proposed in the plan):**

- the file layout of the planner;
- the review sheet as a Node script drawing SVG (no WebGL), with local passages kept out of the repo;
- `bench:cages` for corpus stats;
- overlaps drawn by the right hand's layer;
- the migration rule (By bar for anyone with stored settings).

**Questions:** ten, at the end of the plan.

**Review**

- [ ] The plan's order of work: planner and sheet before rendering.
- [ ] The ten questions.

## Round 2, 2026-12-07: the planner and the review sheet

Plan approved with answers 1–10. Built: the planner (core, unit-tested), the review sheet and the corpus stats. No rendering yet.

### The planner (`src/core/cages/rolling/`, 30 unit tests)

- **What's covered:** the spec's steps 1–4 as planned.
  - **The search** is checked against a brute force over every window sequence (25 random cases).
  - **The mockup's passage** comes out exactly as drawn: left 48–55 (beats 0–3.5), 57–64 (4–6.5), 64–69 (7–12); right 67–72 (0–6), 72–77 (6.5–12); ribbons 3.5→4, 6.5→7 and 6→6.5; no overlap.
  - **Every behaviour test in the spec** passes: comfort, the brief octave, a held stretch replaced by moves, one move for a run, both ends of the balance, the 5-semitone floor under random settings, spare room ahead, a stretched chord, stop after the last note, loop regions planned alone, hidden notes ignored.
- **Definitions I fixed where the spec leaves room** (in the code's comments):
  - **Reshape vs move:** a reshape keeps one edge or the centre (a finger reaching or closing); anything else is a move. A reshape costs its change of width; a move costs no shape change, because a moving hand takes its new shape on the way.
  - **A move's start:** the release of the last note played in the old position. A note still sounding at the new position's first onset, and covered by it, doesn't hold it back. This follows the mockup: the left hand's last move starts at 6.5, after E4.
  - **Free time:** none when a note is held across the onset.
  - **Comfort** is charged for the beats the shape is held, up to the next group or the end of its notes; rests aren't charged.
  - **Fit** aims at the current group, leaning a third towards the next, so spare room points ahead.
  - **A small width cost** makes the narrower of two equal windows win.
- **Weights after the unit tests** (`ROLLING_COSTS.ts`): comfort 1/beat/semitone², reshape 1/semitone, move 4 + 0.25/semitone, ×0.5 when free, ×2 under legato, fit 0.05, width 0.05. Balance scales comfort and moves ×2 each way.
  - **Changed from my first guess, because the mockup fixture and the comfort test asked for it:** no shape cost on a move; width 0.01 → 0.05; reshape 0.3 → 1.

### The review sheet

- **`npm run cages:review -- [--local=<folder>] [--widest=<n>] [<file>:<from>-<to> ...]`:**
  - draws each passage top-down, By bar against Rolling, at the same scale, with the stats per hand;
  - writes `test-results/cages-review/index.html`;
  - with `--docs`, writes SVGs of the repo's passages.
- **The repo's eight passages:** `docs/milestones/m11-5/review/` (`<id>-sheet.png` with the stats, plus `<id>-by-bar.svg` and `<id>-rolling.svg`).
- **Your passages:** the same command with `--local=C:\Users\Matt\Music\midi --widest=2` and the three passages. They appear only in `test-results/`. The two widest files with named hands are `chpn_op25_e12.mid` (bars 70–77) and `liz_et2.mid` (bars 20–27).
- **Fixture:** `test-fixtures/midi/rolling-demo.mid` (from `scripts/make-rolling-demo.mjs`) is the mockup's passage, so it can be played. The parser test now counts 9 fixtures.

### Corpus stats (`npm run bench:cages -- <folder>`)

215 files with named hands, 430 hands, mean per hand:

|                                           | By bar | Rolling     |
| ----------------------------------------- | ------ | ----------- |
| Average width (semitones)                 | 14.04  | 8.43        |
| Time above the comfortable span (7)       | 78 %   | 48 %        |
| Moves per bar                             | 0.85   | 1.44        |
| Longest stretch over 10 semitones (beats) | 4.55   | 6.14        |
| Moves in free time                        | –      | 47 %        |
| Marked overlaps                           | –      | 5234 in all |

**Planner time:** 505 ms a file on average (most of it the search; it will run in the worker). The longest file of the review took 849 ms.

### What I see in the sheets (for your verdict)

1. **The mockup, Minuet A/B, and cages-demo look right:** long comfortable cages, early ribbons, about a third of By bar's moves.
2. **Canon's ground bass (left hand):** Rolling moves four times a bar, each position about 7 wide. By bar draws a 20-semitone box. The four moves a bar are close to the "shuffling" the spec rules out; a wider (9–11) shape with fewer moves may read better. It's a weight question: comfort per beat against the move cost under legato.
3. **Thin slivers (Invention bars 3 and 6, the rags):**
   - **Held notes:** a held note far from a new onset forces a brief stretched state as wide as both, sometimes two octaves.
   - **Ornaments:** they cause one-group reshapes.
   - **Proposal:**
     - a held note that doesn't fit with the onsets within the maximum stretch stops constraining the window (the finger or the pedal has let it go);
     - positions shorter than about 1/8 beat merge into their neighbour.
4. **Dense chords:** every chord wider than the stretch is its own exact-span position, as the spec says, so the right hand gets 8 positions a bar. It's faithful, but busy.
5. **Overlaps against a resting hand (Liszt trans5, bars 69–72):** the right hand's cage stays over its rest, and the left hand's run crosses it, giving 49 marked overlaps. The corpus has 5234. **Proposal:** a hand resting for a whole bar doesn't take part in overlaps; its carried cage yields, so the overlap isn't marked.
6. **The longest stretch is worse than By bar's (6.1 against 4.6 beats):** mostly the held-note stretches of item 3. The proposal there should fix most of it.
7. **Maple Leaf Rag (Smythe), the stride left hand:** Rolling answers "stretch or move" with moves (about 3 a bar, each jump a ribbon). By bar draws a 19-semitone box. Your call.

### Questions

1. **Weights:** keep the current balance, or shift towards stretching (fewer moves, wider shapes held briefly; the Canon bass and stride)?
2. **Held notes:** approve the rule in item 3?
3. **Resting hands:** approve the rule in item 5?
4. **Slivers:** merge positions shorter than 1/8 beat into a neighbour (render-side only, or in the plan)?
5. **Dense wide chords:** keep exact spans per chord, or join consecutive stretched chords into one stretched position covering them while they're within, say, 2 semitones of each other's edges?

**Review**

- [ ] `docs/milestones/m11-5/review/*-sheet.png` (repo passages) and `test-results/cages-review/index.html` (with your local passages, after running the command).
- [ ] The five questions.
