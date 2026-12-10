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

## Round 3, 2026-12-08: review round 2 built, sheets re-run

Your verdict (8 points) is recorded in `docs/milestones/m11-5.md` → "Review decisions (round 2)", with the pedal hold (point 8). The roadmap has "Cage-informed hand split" as a follow-up (point 7).

### How the planner changed

- **Positions are comfortable shapes; reaches are separate.** The plan tracks the hand's **position**, `minWidth` to `comfortSpan` wide. Where a group's notes lie beyond it, the cage **reaches** for that group only (`HandReach`, drawn as a brief widening).
  - **Why:** in my first try the cage was the position stretched to every note. The cage then changed shape with every note, and the hand could inch along by alternating reshapes (widen on one side, close on the other) without ever moving. A reshape now keeps the centre exactly, and changing the position is a glide or a move.
- **Weights (point 1)** (`ROLLING_COSTS.ts`): comfort 0.25 per semitone² above the comfortable span, plus reach 0.5 per semitone beyond the position, per beat held; move 20 + 0.5 per semitone, ×0.5 free, ×1.2 legato.
  - **Brief reach vs move:** an octave reached for one beat costs about 8.8, against at least 11 for a free move, so two small moves never beat one reach.
  - **Held shapes:** a wide shape held for a bar costs more than a move. A gap of a beat or less counts as held (the hand doesn't relax between quick reaches).
- **Held notes (point 2):** a held note that can't fit with the onsets within the maximum stretch is "released" (`OnsetGroup.released`) and doesn't constrain the cage or keep the hand from being free.
- **Rests (point 3):** a silence of a beat or more inside a cage is a rest (Carried strength). After one bar of rest the cage ends, and no move is drawn across the gap. A resting hand never counts as an overlap.
- **Short pieces (point 4):** shorter than 1/8 beat, they merge into a neighbour in the plan: two glide pieces into one slope, otherwise one flat cage over both.
- **Glides (point 5):** a step where each edge moves ≤ 3 semitones and onsets are ≤ 1 beat apart is a glide, a sloped piece with no ribbon.
  - **Cost:** 3 per semitone per beat between onsets, so fast runs glide and slower lines move. The first try, a flat glide cost, let the hand inch along by glides too.
- **Wrong hand (point 7):** `likelyWrongHand` finds onsets that push their hand beyond the stretch while the other hand, playing (not resting) there, could take them within its comfortable span.
  - **Review hands:** `reviewSongHands` adds them to the uncertain notes, so each is one click from a flip.
  - **Detection** is unchanged.
- **Stats:** taken from the cage as drawn (`drawnSpans`: positions, with each reach's time at its keys).
  - **The longest stretch** is now the longest continuous time wider than 10 semitones, with touching cages joined.
  - **Why that changed:** the old "longest single cage" capped By bar at one bar, since its cages end at bar lines, so it wasn't comparable.

### Corpus before and after (`bench:cages`, 215 files with named hands, mean per hand)

"Before" is round 1's planner, re-measured with the same fixed stat.

|                                                | By bar | Rolling, round 1 | Rolling, now         |
| ---------------------------------------------- | ------ | ---------------- | -------------------- |
| Average width                                  | 14.04  | 8.43             | 7.89                 |
| Time above the comfortable span                | 78 %   | 48 %             | 42 %                 |
| Moves per bar                                  | 0.85   | 1.44             | 0.22                 |
| Glides per bar                                 | –      | –                | 1.40                 |
| Longest continuous time > 10 semitones (beats) | 112.82 | 13.43            | 7.09                 |
| Moves in free time                             | –      | 47 %             | 73 %                 |
| Marked overlaps (all files)                    | –      | 5234             | 1408                 |
| Likely wrong hand                              | –      | –                | 137 notes of 553,351 |
| Planner, per file                              | –      | 402 ms           | 328 ms               |

**Against your targets:**

- **Canon's left hand:** 0 moves a bar (target ≤ 2). It glides along the bass (2.4 glide pieces a bar) and reaches at each leap.
- **Corpus moves:** 0.22 moves a bar, plus 1.40 glide pieces; together about 1.6 changes of shape a bar, against your target of ≈ 1 move a bar. Whether glides count towards that target is your call (question 2).
- **Longest stretch:** 7.1 beats, against By bar's 112.8 measured the same way: no worse.

### The sheets

- **Repo passages:** `docs/milestones/m11-5/review/*-sheet.png`.
- **Yours:** run `npm run cages:review -- --local=C:\Users\Matt\Music\midi --widest=2 "9725s_maple_leaf_rag_(nc)smythe.mid:1-8" "maple-leaf-rag-scott-joplin-easy-piano.mid:1-8" "liz_et_trans5.mid:64-72"`; the output stays in `test-results/`.
- **What's new in the drawing:**
  - cages are positions;
  - a thin box is a brief reach;
  - sloped shapes are glides;
  - a red ring is a note likely in the wrong hand.

**What I see:**

- **The mockup:** the left hand's first move as drawn, then one position with brief reaches. The right hand keeps one position (the passage is 10 semitones wide) with reaches and one small glide, so the drawing differs from the mockup's two right-hand positions. The test now checks the mockup's rules, not its exact shapes (question 1).
- **Liszt trans5, bars 64–72 (point 5's test):** the left hand's run is one continuous sloped shape. Overlaps fell from 49 to 14. 8 notes in the crossing at bar 68 are flagged as likely wrong hand.
- **Dense chords (point 5's test):** the right hand is one continuous shape, each wide chord a brief reach (double edge where it's wider than the stretch).
- **Canon's bass:** no moves; a gliding position with a reach at each leap.
- **Maple Leaf Rag, Smythe (point 6):** the stride left hand reads as reaches from a middle position, not jumps. Rule 1 makes a one-beat reach cheaper than a move, and stride's bass-to-chord span is often within the stretch, so the two rules conflict (question 3).

### Questions

1. **The mockup's passage:** accept one right-hand position with reaches (the stretching lean), or should it keep the drawn two positions?
2. **"≈ 1 move a bar":** do glide pieces count towards it? Moves alone are now 0.22 a bar.
3. **Stride:** should reaches that alternate every beat with the other side of the hand (bass, chord, bass, chord) count as jumps (moves)? That would keep point 6 without undoing point 1.
4. **Reaches in the drawing:** a brief widening of the cage (as in the sheet), or a lighter "reach" style?

## Round 4, 2026-12-07: the hard rule, simplified drawing, glides and stride

Your round-3 verdict is recorded in `docs/milestones/m11-5.md` → "Review decisions (round 3)", with the hard rule at the top.

### What changed

- **The hard rule:** `notesOutsideCage` checks that every note is inside its hand's drawn cage from its onset until its hand lets go. A pedal-held tail (round 2, point 8) is outside by design.
  - **The check is exact:** edges are linear within a span, so each stretch of time is checked at its ends.
  - **Unit tests:** 40 random two-hand passages, plus every bundled song and fixture (`planRollingCages.spec.ts`).
  - **Corpus:** `bench:cages` runs the check over every file.
- **Rolling, simplified (`cageOutlines`):** one outline per hand between moves, enclosing the position, the reaches and every held note.
  - **Each edge holds one value a beat:** the widest that beat needs, joined to the next by a short slope (⅛ beat each side of the beat line).
  - **Out and back:** a beat further in than both neighbours stays out.
  - **Gliding beats:** the edge runs straight from beat line to beat line.
  - **Edges only move out:** a last pass moves out any part of an edge that would cut a note, so containment holds by construction, not by tuning.
  - **Move ribbons** join the outline ends (`outlineMoves`).
  - **Pedal-held tails** are drawn dashed and faint from when the hand lets go (`RollingCages.pedalHolds`, also for the rendering step).
- **Glides (point 2):** onsets must be **less than** ½ beat apart. Canon's bass is in eighths, exactly ½ beat apart, so with "≤ ½" it still glided; I read your example as the deciding case (question 1).
- **Stride (point 3, `strideJumps`):** a run of at least 4 groups alternating sides on consecutive beats becomes jumps (one position per group, moves between).
  - **Conditions for a pair:** each pair is too far apart to hold comfortably together, one of each pair is a chord, and no note is held into the next.
  - **Sides:** the two sit either on keys of their own, or the plan reaches for them on opposite sides. That second case covers octave basses under their chord.
- **Two planner fixes found by the containment check:**
  - **Held-over notes:** a move now waits for notes held over from earlier groups.
  - **Notes just played:** a move never starts before the notes just played in the old position are released (otherwise their piece had no length and the move was dropped).

### Corpus (`bench:cages`, 215 files with named hands, mean per hand)

|                                                | By bar | Rolling | Rolling, simplified |
| ---------------------------------------------- | ------ | ------- | ------------------- |
| Average width                                  | 14.04  | 8.00    | 10.92               |
| Time above the comfortable span                | 78 %   | 45 %    | 79 %                |
| Moves per bar                                  | 0.85   | 0.54    | 0.54 (same plan)    |
| Glide pieces per bar                           | –      | 0.92    | –                   |
| Longest continuous time > 10 semitones (beats) | 112.82 | 8.98    | 29.96               |
| **Notes outside their cage**                   | –      | 10,890  | **0**               |

- **Containment:** 553,351 notes, 0 outside the simplified cage. The Rolling (detail) column draws the planner's pieces as they are: glide slopes and reach boxes end while notes still sound, so it isn't fit to ship as a drawing.
- **Moves** went from 0.22 to 0.54 a bar (slower lines no longer glide; stride jumps). Glides fell from 1.40 to 0.92.
- **Simplified width:** the whole outline is above the comfortable span as often as By bar (79 % vs 78 %), but narrower (10.9 vs 14.0 on average) and much shorter-lived when wide (30 vs 113 beats). Holding each beat wide is what makes that number. Its comfortable part (the normal fill) is Rolling's 8.0.
- **Planner:** 394 ms a file. Likely wrong hand: 156 notes; marked overlaps: 1,544.

### The sheets

- **Repo passages:** `docs/milestones/m11-5/review/*-sheet.png`, with `*-simplified.svg` next to each style's SVG.
- **Yours:** `test-results/cages-review/index.html` (re-run with the command in round 3).

**What I see:**

- **Canon's ground bass:** a steady position with bulges for each leap, moving clearly about once a bar (1.25 a bar on the left, inside your ≤ 2).
- **Liszt trans5, bars 64–72:** each hand's run is one continuous outline climbing with the notes. 8 crossing notes are flagged as likely in the wrong hand.
- **Dense chords:** one outline per hand, bulging for each wide chord beat by beat.
- **The mockup:** the left hand's move as drawn, the right hand one position with small bulges.
- **Maple Leaf Rag, Smythe:**
  - **Stride:** the opening's octave basses and chords move in steps rather than alternating, so few of them qualify as stride. The left hand makes 0.63 moves a bar.
  - **Spikes:** a few gliding beats show a sharp triangle where a reach falls on a beat line (bars 2 and 4–5); I'll smooth those if you want ramps kept (question 3).

### Questions

1. **Glide threshold:** "≤ ½ beat" includes Canon's eighths exactly at ½. I used "less than ½" so Canon holds steady, as your example says. Agreed?
2. **The detail Rolling column:** keep it on the sheet for review only (it breaks the hard rule), or drop it now that the simplified drawing exists?
3. **Gliding beats:** keep straight ramps there (they follow runs closely, but can spike when a reach lands on a beat line), or use beat plateaus everywhere (steps with short slopes; calmer, a little wider on fast runs)?
4. **Holding wide:** a beat holds the widest it needs for the whole beat. That's what puts the outline above the comfortable span 79 % of the time. Is this the look you want, or should a reach hold only from just before to just after itself, still at most one change a beat?

### Checks

- `npm run check`: pass, 1,101 unit tests (4 lint warnings, all from before this branch).
- **Containment:** 0 notes outside the simplified cage over the random passages, the bundled songs and fixtures, and the 215-file corpus.

### Review checklist

- [ ] The sheets, third column: one outline per hand, bulges for reaches, the lighter reached part.
- [ ] Canon's left hand: steady position, clear moves.
- [ ] Liszt bars 64–72 and dense: continuous outlines.
- [ ] The four questions.

## Round 5, 2026-12-07: calmer outlines, then Rolling on the highway

Your round-4 verdict, built: the outline changes (answers 1–5), the sheets and the bench re-run, then rendering behind the Cage style setting (the shapes were calm enough to go on, as you asked). Decisions are in the spec's "Review decisions (round 4)".

### The outline (`cageOutlines.ts`)

- **Plateaus everywhere (3):** gliding beats are drawn like any other: one value a beat, joined by short slopes. Every slope is monotonic, so no spikes (Smythe bars 2 and 4–5, Liszt).
- **Hold wide longer (4):**
  - **Dips:** an edge that would come in and go out again within 2 beats stays out.
  - **Ends:** an outline's ends count as out, so an edge doesn't come in during its first or last 2 beats. A stay of 2 beats or less is a box at its widest. This one is mine: without it, Canon's ground bass still stepped inside almost every half-bar piece.
  - **Part beats:** a part beat under ½ beat at either end of an outline joins its neighbour.
- **Left in Canon:** most pieces are boxes now. Many still have one step a beat in, where the first beat's bass note is 2 semitones below the rest. That's one change, within "at most once a beat", so I left it.
- **The sheet (2, 5):** By bar and Rolling only; the planner's pieces only with `--debug`. The comfortable position is a blurred tint clipped to the outline, so the outline is the only line.

### Numbers (215 files, 430 hands, mean per hand)

|                              | By bar | Rolling (outline) | Round 4 outline |
| ---------------------------- | ------ | ----------------- | --------------- |
| Average width                | 14.04  | 11.84             | 10.92           |
| Time above 7                 | 78 %   | 81 %              | 79 %            |
| Moves per bar                | 0.85   | 0.54              | 0.54            |
| Longest time > 10 (beats)    | 112.82 | 37.72             | 29.96           |
| **Notes outside their cage** | –      | **0**             | 0               |

- **Holding wider** costs about one semitone of average width and longer wide stretches; still a third of By bar's longest.
- **Planner:** 371 ms a file; likely wrong hand 156 notes, marked overlaps 1,544 (unchanged).
- **Sheets:** `docs/milestones/m11-5/review/*-sheet.png` (repo passages); yours in `test-results/cages-review/index.html`.

### Rendering

- **Settings (`handCages`):**
  - **Keys:** Cage style (By bar, Rolling), comfortable span, maximum stretch, prefer moving ↔ stretching, minimum width, show moves, move ribbon opacity, mark shared keys. The Rolling keys show only with Rolling.
  - **Migration v12:** stored settings and saved looks without a style get By bar, so nothing changes for existing players. New players get Rolling, and so do Study and Blueprint when picked (Classic keeps By bar). This is your plan answer 1.
- **The plan:** computed in a hands worker of the player's own (`RollingCagePlanner`), so it never waits behind the library's background detection. It's cached per loaded song and planner settings, so switching back costs nothing. No cages are drawn until it arrives.
- **CageLayer:**
  - **Shapes:** instances can have sloped sides; the border keeps its width on slopes and stays centred.
  - **Outlines:** each outline is cut into slices at every point of its edges. Slices join with open ends, so it reads as one shape with one border.
  - **Fill:** inside, the comfortable position is a soft tint at the full fill, and the reached part is at half. The tint eases over ⅛ beat at a reshape, so it has no edge.
  - **Moves and shared keys:** ribbons use the move opacity with a dashed border. Shared keys are a neutral hatch drawn by the right hand's layer. Rests use Carried bars.
- **Style switch:** both styles' instances are kept per song; switching swaps one buffer per hand and rebuilds nothing else (e2e checks it).
- **Cost:** about 5 instances per bar per hand (Canon: 487 + 455 against By bar's 91 + 102), built in 6 ms. Drawn without culling, like By bar today.
- **Shots:** `docs/design/m11-5/rolling.highway.jpg` (By bar and Rolling side by side in Study: the mockup, Minuet, Canon, at 35° and 85°) and `rolling.detail.jpg` (a stronger fill, larger). From `npm run test:visual -- -g "rolling cages sheet"`.

### Not yet (the plan's remaining steps)

- **Pedal tails:** notes the hand lets go of aren't drawn in the "held by pedal" style yet. Their tails sit outside the outline as ordinary notes.
- **Loops:** a loop uses the song's plan; the loop's own plan (answer 6) is still to come.
- **Playlists:** listening mode draws By bar under Rolling until per-deck plans are shifted onto the timeline (answer 10).
- **Culling and presizing** of the cage layers, the benchmark, the pixel tests on both styles, full validation, the PR.
- **The cross-setting rule** comfortable span ≥ minimum width: the planner normalises it, but the settings page doesn't enforce it yet.

### Checks

- `npm run check`: pass, 1,113 unit tests (4 lint warnings from before this branch).
- **New tests:**
  - the outline's holds and monotonic glide steps;
  - the v11 → v12 migration;
  - `planSongCages` from plain data equals the direct plan;
  - `rollingCageQuads` (slices, slopes, the eased tint, rests, ribbons, shared keys);
  - e2e `@cages`: switching to Rolling, the plan arriving, switching back with the same By bar cages, the style stored.
- **E2e affected** (chromium + polish; @smoke plus @cages @library @hands @player @looks @colours @settings @bookmarks @stats @playlists @bench @loop): 210 passed, 1 failed. The failure, polish `@looks @smoke the first frame after a loop change` (a 20-pixel threshold), doesn't involve cages (the seeded settings are By bar). It passed 3 of 3 re-run alone with `--repeat-each=3`: a flake.

### Review checklist

- [ ] Try Rolling live: Settings ▸ Pedal & cages ▸ Cage style ▸ Rolling (or pick Study).
- [ ] `docs/design/m11-5/rolling.highway.jpg` and `rolling.detail.jpg`.
- [ ] Canon's left hand on the sheet: boxes with at most one step.
- [ ] The order of what's left (pedal tails, loops, playlists, culling).

## Round 6, 2026-12-08: carve-out, octave ceiling, look ahead

Your round-5 verdict, points 1–7 and 9, built; the rule priority is in the spec ("Review decisions (round 5)") and at the top of `cageOutlines.ts`. Point 8's list is untouched, waiting for this review.

### What changed

- **Carve-out (1, `carveOutlines`):**
  - where both outlines cover a key, it goes to the hand that plays it there;
  - keys between the hands' nearest notes are split at the middle of the gap;
  - where notes cross, each hand stops at its own furthest note;
  - only keys both outlines cover change hands, so an edge steps only where the hands really meet;
  - the hatch now marks only keys both hands play (within half a beat).
- **Octave ceiling (2):**
  - **Drawing:** hold-wide and the minimum step widen a beat only within the stretch. A beat whose own notes span more than the stretch follows them within the beat.
  - **Planner (`splitWideRuns`):** a stay whose notes span more than the stretch is cut into the fewest stays that fit, with moves the player sees. Cuts go where the hand is freest and the music jumps.
  - **Hidden moves:** reaching past the stretch from one group to the next within 2 beats costs a legato move.
- **Look ahead (3):**
  - holding wide within the stretch now costs a little per semitone and beat, linear: this replaces the quadratic cost and round 2's "a wide shape held for bars still loses to a move";
  - two moves within a bar, where one cage fits either side of one of them, become one (`mergeChases`). A chasing move weighs 2× an ordinary one against the holding, so "prefer moving" still moves.
- **Minimum step (5):** 3 semitones, in `OUTLINE_RULES` with hold (2 beats), slope (⅛ beat) and the ribbon minimum.
- **Seams (6):** already one outline. The dense notch at bar 9 is the left hand's three held notes ending at beat 31.96 and struck again at 32, not an outline seam. A new test checks that touching outlines always have a move between them.
- **Zero-time moves (9):**
  - a move with under ⅛ beat free has no ribbon;
  - the old outline lasts until the new one starts (`snapShortMoves`);
  - the later outline leaves out the border the earlier one's end draws.
  - **Shader:** each end of a cage instance now has an x range with no border. That also gives carve steps a border along the step only.

### Decisions not in the verdict (please confirm)

- **Stride** jumps only where bass and chord are wider than the stretch (was the comfortable span). Under your round-5 rule, Schumann's 12-semitone oom-pah is one cage, and that removed most chase moves. Joplin's stride (wider than an octave) still jumps.
- **Balance slider:** its ends now scale ×4 and ¼ (was ×2 and ½); otherwise "prefer moving" barely moved.
- **"Plays it there"** between notes means its nearest notes either side, in the same outline.

### Numbers (`bench:cages`, 215 files, 430 hands, mean per hand)

|                              | By bar | Round 5                | Now                     |
| ---------------------------- | ------ | ---------------------- | ----------------------- |
| **Notes outside their cage** | –      | 0                      | **0**                   |
| Average width                | 14.04  | 11.84                  | 10.39                   |
| Time above 7                 | 78 %   | 81 %                   | 85 %                    |
| Moves per bar                | 0.85   | 0.54                   | **1.09**                |
| Moves in free time           | –      | 59 %                   | 36 %                    |
| Longest time > 10 (beats)    | 112.82 | 37.72                  | 29.62                   |
| Chase moves                  | –      | 4,207 of 34,232 (12 %) | 1,052 of 66,962 (1.6 %) |

**Key-beats both outlines cover:**

| Kind                   | Round 5 | Now   |
| ---------------------- | ------- | ----- |
| Shared (hatched)       | 3,933   | 639   |
| Between crossing notes | 7,942   | 7,838 |
| Other                  | 38,289  | 4.1   |

**Outline time wider than 12 (beats):**

| Cause                                 | Beats                   |
| ------------------------------------- | ----------------------- |
| Before (all)                          | 72,469                  |
| Now, in all                           | 11,214 of 222,756 (5 %) |
| Notes sounding together wider than 12 | 5,396                   |
| Glides                                | 3,414                   |
| Other                                 | 2,404                   |

- **"Other" wide time:** mostly ⅛-beat slivers. Where the two edges step at slightly different moments, the push-out that keeps notes inside widens one end of a slope.
- **Planner:** 460 ms a file (371 before).

### Known issues and questions

1. **Moves doubled (0.54 → 1.09 a bar)** and fewer are in free time. That's the ceiling: about 35 % of the moves (on 50 files) are the planner's new cuts. Rule 3 is above calm, so I kept them.
   - **Clearest case:** Canon's left hand, whose figure (B2, F♯3, B3, D4) spans 15 every half bar, now moves 4 times a bar. The moves are legato, so there are no ribbons and the outlines meet. Round 5 drew one 15-wide box.
   - **Question:** is that what you want, or should a figure the hand plays as one arpeggio be allowed past 12 (for example as a glide)?
2. **Remaining chase moves (1.6 %)** are mostly stride runs, which are moves by your round-3 decision, and splits at the ceiling.
3. **Busy edges:** where the hands meet or cross (Smythe bars 1–4, Liszt 67–70, Invention), as you accepted.
4. **Invention's thin wide boxes** come from hand detection putting 55 and 59 in the right hand while it holds 74 and 79; that's not the cage rules.

### Checks

- `npm run check`: pass, 1,136 unit tests (+23: carve, overlaps, chase moves, ceiling splits, merges, snap, steps and joins, no ribbon without free time, the two look-ahead tests, no seams).
- **E2e affected:** 210 passed, 1 failed (chromium + polish).
  - **The failure:** polish "the first frame after a loop change". Bisecting showed this round causes it (round 5 passes): the test runs with Rolling, and the slower plan now always arrives after its first frame.
  - **Fix:** the test now waits for the Rolling cages (as the review shots do). It passed 3 of 3. This also explains round 5's one-off flake.
- **Containment:** 0 outside over the corpus, every bundled song and fixture, and the random passages.

### Sheets and shots

- **Repo passages:** `docs/milestones/m11-5/review/*-sheet.png`. Each now ends with a line giving key-beats by kind and chase moves.
- **Yours:** `test-results/cages-review/index.html`, with Smythe Maple Leaf 1–8, Liszt trans5 64–72, the easy Maple Leaf and the two widest files. Not committed.
- **Highway:** `docs/design/m11-5/rolling.highway.jpg` and `rolling.detail.jpg`.

### Review checklist

- [ ] Liszt 64–72 and Smythe 1–8: the carve and the hatch.
- [ ] Canon's ground bass: the ceiling's moves (question 1).
- [ ] Invention: the right hand's lower edge.
- [ ] The highway shots, and Rolling live.
- [ ] The three decisions above.

## Round 7, 2026-12-10: no gaps, no move within the ceiling, outlines drawn closed

Your round-6 verdict, points 1–6. The decisions are in the spec ("Review decisions (round 6)"). Stopped for your review of the sheets and shots before the remaining list.

### What changed

- **No disappearing cages (1, `backfillCages`, replaces `snapShortMoves`):**
  - a cage ends at its hand's release and is never carried over a rest;
  - a ribbon runs from the release for at most ½ beat, with none under ⅛ beat (the outlines meet, as before);
  - the next cage is backfilled from the ribbon's end, and each hand's first cage from the song's (or loop's) start;
  - rests are tinted over their whole length;
  - round 3's "a bar of rest, then the cage ends" is gone from `handPositions`.
- **Within the ceiling, no move (2, `joinWithinStretch`, after `mergeChases`):**
  - **Chains:** a hand's stays joined by moves form a chain (a glide or stride ends one). A chain is cut again into the fewest parts whose notes fit within the stretch, where that removes moves. A check rejects any change that would add a move elsewhere (a glide at a chain's end becoming a move).
  - **One-note boxes:** a box (a stay under a beat, with a move either side) before a figure it fits with for a bar or more joins the figure, and the move goes to where the figure changes.
  - **Window:** a joined part's position is costed as a hand frame (each note counts as in the hand until the part ends).
- **Outlines as drawn (3):**
  - **a–b, slivers (`stepShortSlopes`):** where a beat's notes are wider than the stretch, the outline follows them within the beat. A note ending a tick before the next begins left cells a tick long, so the steps were drawn as slopes a fraction of a tick long. Slopes under 1/32 beat are now steps, placed to keep the outline out. The shader also floors a side's slope cosine.
  - **c, fractions (`carveOutlines`):** the carve's bounds came from the other hand's edge where it slopes, and it cut corners part-way along slopes (keys like 79.5). Drawn, those rounded to a piece under a key. Bounds and corners are now whole keys, rounded outwards.
  - **One shape (`connectSteps`):** where a carve left the keys before and after a step sharing none (a hand reaching over the other's), the higher part comes down to touch the lower one.
  - **e, inset borders:** where the hands' cages touch (the same x within half a black key, or crossed), each hand's side and step borders are inset half a border width onto its own side. Slices are cut where touching starts or stops.
  - **Checker:** `rollingBorderFaults` checks quads the way the layer draws them.
- **(5) History:** `OUTLINE_RULES.ts` is folded into the look-ahead commit (now `86d97ba`). Every commit on the branch passes `vue-tsc --build --force`, all 28 before this round and the 7 this round. The old tip is kept as the branch `backup/m11-5-before-round7` (local, not pushed); delete it when you're happy.
- **Tooling:** `bench:cages` reports gap time, corners under a key or off whole keys, border faults by kind, and touching sides without both borders. The review shots get `@visual … local passages` (with `LOCAL_MIDI=<folder>`, written to `test-results/` only).

**Commits this round:**

- `37f041f` backfill;
- `ed68f34` no move within the ceiling;
- `491f685` whole-key carve and `connectSteps`;
- `e354732` inset borders and the border checker;
- `84e94ef` bench;
- `33b604e` local shots;
- `e5a8d19` steps, not slivers;
- plus the docs commit.

### Cause of 3a and 3b (your question)

Partly confirmed.

- **What I checked:** I rendered Inisheer from the round-6 build and this one and pixel-diffed them. Bars 20–22 were identical until the sliver fix, so this round's earlier changes didn't touch it.
- **The cause:** the near-flat "slopes" a tick long. They have no gap ranges (they aren't steps), so neither the sliver nor the wider slice beside it bordered the step.
- **Where round 6 comes in:** its change (open ends with no-border ranges) is what makes the slices either side rely on a true step for their border. With a sliver there, nothing draws it.
- **Bug 3b:** the same slivers have sides at near-zero cosine, and their padding (divided by it) reached across the highway.

The crops compare the same frame (bar 20 and bar 33, 85°) from the round-6 build and this one:

|                           | Round 6                                                            | Round 7                       |
| ------------------------- | ------------------------------------------------------------------ | ----------------------------- |
| Inisheer 20–22, left hand | `test-results/cages-review/round7-crops/inisheer-20-22-round6.png` | `…/inisheer-20-22-round7.png` |
| Inisheer 33–34, carve     | `…/inisheer-33-34-round6.png`                                      | `…/inisheer-33-34-round7.png` |

- **Bars 20–22:** the wide slice at bar 21's downbeat (E2 to G3) and the G3 bulge at 21:2 now have their step and side borders.
- **Bars 33–34:** the staircase shows both hands' borders side by side (3e). Two short near-horizontal lines remain: they're ⅛-beat slopes the carve cuts short, and they keep their borders.

### 3d: short carve teeth

They remain.

- **Why there are teeth:** where there's a gap between the hands' notes, the carve splits it at its middle. Each time the other hand's notes change, the middle moves, and both outlines step together. That's the busy edge you accepted in round 5.
- **Why some are shorter than any note:** a split change lands next to one of an outline's own ⅛-beat slope corners. The carve cuts time at those corners too, as well as at note boundaries. Example: Inisheer 33:3.88–33:4.00, where the left hand's top edge is a 0.05-beat tooth.
- **A fix, if you want one:** a calm rule for the carve, holding a bound for at least ¼ beat or until the next note boundary (taking the side that keeps each hand's own notes inside). I haven't built it: you asked for a report first.

### Numbers (`bench:cages`, 215 files, 430 hands)

|                                            | Round 6          | Now                                |
| ------------------------------------------ | ---------------- | ---------------------------------- |
| Moves per bar (mean per hand)              | 1.09             | 1.09                               |
| Moves in all                               | 66,962           | 67,264                             |
| **Moves removed by point 2**               | –                | **311** (67,575 with the pass off) |
| Moves in free time                         | 36 %             | 37 %                               |
| Chase moves                                | 1,052 (1.6 %)    | 954 (1.4 %)                        |
| **Gap time between a hand's cages**        | –                | **0 beats**                        |
| **Pieces under one key** (outlines; drawn) | –                | **0; 0**                           |
| Corners off a whole key                    | some (e.g. 79.5) | 0                                  |
| Drawn borders: missing, extra, pinched     | –                | 0, 0, 0                            |
| Touching sides without both borders        | –                | 0                                  |
| **Notes outside their cage**               | 0                | **0**                              |
| Planner                                    | 460 ms a file    | 671 ms a file                      |

**Key-beats both outlines cover:**

| Kind                   | Round 6 | Now   |
| ---------------------- | ------- | ----- |
| Shared (hatched)       | 639     | 714   |
| Between crossing notes | 7,838   | 9,187 |
| Other                  | 4.1     | 311   |

- **Moves didn't drop overall:**
  - point 2 removes 311;
  - backfill adds back about 600 moves across rests longer than a bar, which round 3's rest cut used to drop.
  - Most planner moves already span more than 12, so the Einaudi kind is rare.
- **"Other" overlap, 4 → 311 key-beats:** `connectSteps` brings that back. Without it, 234 outlines fall into pieces (pinches). With it, 0 do, but the reaching hand takes back about 300 key-beats from between crossing hands. See question 2.
- **Planner time** rose by about 45 %, mostly `joinWithinStretch`'s chains on long files. I'll check it with the culling and benchmark work.

### Canon's left hand

- **Bundled `canon-in-d.mid`:** identical to round 6 (all 352 outlines, all 351 moves). The canon-ground sheet changed only in the right hand: one move joined.
- **Your local Pachelbel:** the opening ground is unchanged. From about bar 25, 15 outlines differ and there is 1 move fewer: two cages that fit within 12 together are now one.

### Sheets and shots

- **Sheets:** the repo passages are in `docs/milestones/m11-5/review/*-sheet.png`. Your local ones are in `test-results/cages-review/index.html` (also `local/sheet-09…16-sheet.png`): Canon ground 1–8, Smythe 1–8, Liszt 64–72, Melodia 46–54, 109–113 and 140–146, Inisheer 19–23 and 32–35.
- **Highway (repo):** `docs/design/m11-5/rolling.highway.jpg` and `rolling.detail.jpg`.
- **Highway (yours):** `test-results/cages-review/rolling.local.jpg`, with each frame in `local-frames/`. Inisheer bars 20 and 33 and Melodia bars 140 and 143, each at 35° and 85°. I trimmed it from 20 frames to 8: the first run hung. Its song step waited forever for a title the library shows differently, with no action timeout. Steps now time out after 15 s.

### Decisions not in the verdict (please confirm)

- **Rests** of a beat or more stay tinted, as since round 2, now for their whole length. The verdict names only rests over a bar.
- **Point 2 as built:** moves are removed only where the notes either side fit within the stretch together.
  - The Melodia case (bars 139–143) didn't qualify directly: E3 plus the following four bars span 13, because of the F-figure.
  - So a one-note box before a figure it fits with for a bar or more joins the figure, and the move goes to where the figure changes.
- **`connectSteps`:** keeping an outline one shape outranks the last few key-beats of carve-out.
- **Inset borders** apply wherever the hands' cages touch, not only along carved edges. Adjacent keys meet at the same edge either way.

### Known issues and questions

1. **Held vs short pinky note:** both now give one outline and no move. The position (the soft tint) still differs: held, the note sits in it (52–59); short, it's reached (58–64). Making them identical means the planner treating a released note as still in the hand, which changes every plan. Do you want that?
2. **"Other" overlap from `connectSteps`** (311 key-beats): keep it (one shape wins), or let a carved outline fall into separate closed pieces (0 overlap, but a cage in two parts with no move)?
3. **3d's teeth:** build the carve's hold rule above, or leave them?
4. **Balance slider:** within the stretch it no longer changes the number of moves (point 2 is a hard rule). It still changes widths, and moves past the stretch. The unit test now checks "no move within the stretch at either end".

### Checks

- `npm run check`: pass, 1,154 unit tests in 168 files. The 4 lint warnings predate the branch.
- **New tests:**
  - **Backfill and gaps:**
    - no gap between a hand's cages, and no cage time after its last note (random passages, every bundled song and fixture);
    - a 3-bar rest is one backfilled cage in the rest tint;
    - a ribbon lasts at most ½ beat;
    - the first cage starts at the song's start;
    - `backfillCages`' own spec.
  - **Within the ceiling:**
    - held or short pinky note: one outline, no move;
    - two cages within 12 are joined, and a move stays past 12;
    - the Melodia move lands at the figure change;
    - Canon's figure keeps its cut;
    - the balance test, rewritten.
  - **Outlines and borders:**
    - whole-key corners, no piece under a key, no edge slope under 1/32 beat;
    - borders closed, no pinches, no pieces under a key, and touching sides inset on both hands (every bundled song, fixture and random passage);
    - specs for `connectSteps` and `stepShortSlopes`, and for the checker itself.
  - **Can-fail:** the whole-key, sliver and inset checks each fail with their fix taken out (shown before committing).
- **E2e affected** (chromium + polish; @smoke plus @cages @library @looks @hands @player @colours @settings @bookmarks @stats @playlists @bench @loop): 211 passed, 0 failed, 0 flaky (4.1 min).

### Review checklist

- [ ] Melodia 140–146 and 109–113 sheets: the pinky note inside the figure's cage, with the move at the figure change.
- [ ] Melodia 46–54: no gap at bar 50; the ribbon, then the backfilled cage in the rest tint.
- [ ] Inisheer crops, round 6 against round 7 (3a, b, e), and the local highway sheet.
- [ ] Inisheer 32–35 sheet: the teeth (3d), and question 3.
- [ ] Canon (bundled): left hand unchanged.
- [ ] Questions 1–4 and the decisions above.

## Round 8, 2026-12-10: round-7 answers, then the rest of the list

Round 7 was approved. This round builds the four answers, then the remaining list without stopping for sheets: pedal tails, loops, culling and presizing of the cage layers, pixel tests on both styles, playlists, and the span ≥ minimum width rule.

### What changed

| Item                     | Commits              | What                                                                                                                                                                                                                                                            |
| ------------------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2. Reach over: split     | `b3e9a3e`            | `connectSteps` and its spec removed. The carve may leave an outline as separate closed pieces of one hand, with no move or ribbon between them. The border checker's "pinch" is now "split", which is allowed.                                                  |
| 3. Short teeth           | `3f857fc`, `21e6cd7` | The carve holds its split point for at least ¼ beat (`OUTLINE_RULES.splitHoldBeats`). A short run takes its neighbour's split when every key it passes is one neither hand plays. `21e6cd7` fixes a hang this added, below.                                     |
| 4. Balance note          | `0613747`            | "Changes the cages' widths, and the moves past the maximum stretch (12 semitones); within it the hand never moves."                                                                                                                                             |
| Pedal tails              | `604682c`            | Rolling only. From where the hand lets go of a note the pedal holds, its tail is drawn at 40 % fill with a dashed rim, and the ridge's top fades too. Set per note through a new `aLetGo` instance attribute; By bar draws notes as before.                     |
| Loops                    | `c122bb8`            | A loop gets a rolling plan of its own, from its notes only (`spliceLoopPlan`). Inside the loop and its repeats it's the loop's plan; outside, the song's. Where they meet, outlines are cut on whole keys, rounded outwards. A move across the edge is dropped. |
| Culling + presizing      | `e32aad6`, `728281a` | The pedal and hand-cage layers are culled and presized like the notes (`InstanceWindow`, packed buffers). A loop repeat draws the cages overlapping it, clipped to it. Cage buffers upload as static, below.                                                    |
| Pixel tests, both styles | `3283075`            | `culling.spec`: the exact Canon case, and the pixel cases (Canon, dense, the cages demo), each run per look × style (By bar, Rolling).                                                                                                                          |
| Playlists                | `bfdd173`            | In listening mode, each song's rolling plan is placed on the playlist timeline as its notes are (`PlaylistTimeline.placements`). In a crossfade the ending song starts no new cage.                                                                             |
| Span ≥ minimum width     | `801ef5c`            | `constrainHandCages`: the minimum width is clamped down to the comfortable span when either changes, and on load. Its slider stops at the span, with a note.                                                                                                    |
| Shots, docs              | `d0923fb`, `edcfcf4` | Invention's pedal tail on the highway sheet, the settings shot, and the round-7 decisions in `docs/milestones/m11-5.md`.                                                                                                                                        |
| Test                     | `9258b4d`            | The loop-change frame test waits for the cages' loop plan (below).                                                                                                                                                                                              |

### The hang this round (fixed)

- **What happened:** the first `bench:cages` run hung in the new split hold.
- **Cause:** where the hands swap sides for a moment around the same split key, the two runs either side share a value but not a lower hand, so they never join. The short run "took" a value it already had, and the loop never ended.
- **Fix:** a run now takes only a different split of the same lower hand. Every change then joins two runs, so the loop must end.
- **Test:** a new unit test of the swap passes in milliseconds. Without the fix, it spins until it's killed.

### Numbers (`bench:cages`, 215 files, 430 hands)

|                                                       | Round 7            | Now           |
| ----------------------------------------------------- | ------------------ | ------------- |
| Moves in all                                          | 67,264             | 67,264        |
| Moves per bar (mean per hand)                         | 1.09               | 1.09          |
| Moves in free time                                    | 37 %               | 37 %          |
| Chase moves                                           | 954                | 954           |
| **Outlines split into closed pieces** (allowed now)   | 0 (`connectSteps`) | **234**       |
| Gap time between a hand's cages                       | 0 beats            | 0 beats       |
| Pieces under one key; corners off a whole key         | 0; 0               | 0; 0          |
| Drawn borders: missing, extra                         | 0, 0               | 0, 0          |
| Touching sides without both borders                   | 0                  | 0             |
| **Notes outside their drawn outline**                 | 0                  | **0**         |
| Notes outside the planner's positions (the soft tint) | 7,242              | 7,242         |
| Planner                                               | 671 ms a file      | 528 ms a file |

- **Pieces under one key:** checked both on the outlines and as drawn.
- **Positions:** not containment cages; the outline contains the notes.
- **Planner time:** lower without `connectSteps`.

**Key-beats both outlines cover:**

| Kind                   | Round 6 | Round 7 | Now     |
| ---------------------- | ------- | ------- | ------- |
| Shared (hatched)       | 639     | 714     | 710     |
| Between crossing notes | 7,838   | 9,187   | 9,187   |
| **Other**              | 4.1     | 311     | **7.1** |

- **"Other" is back to a few key-beats,** as asked. It's 7.1 rather than round 6's 4.1. I haven't traced those 3 key-beats; the hold moves only through keys neither hand plays, so it shouldn't be the source.

### Performance (`perf:fast`, `--label=m11-5-r8`, on `9258b4d`)

- **Engine unit tests:** ok.
- **Exact** (software WebGL, Canon, both styles): ok, 0 px.
- **Smoke:** strong ok (34 s), weak-cpu ok (36 s). Frames at refresh (8.3 ms median), 0 % dropped.
- **Pixels (GPU):** 14 passed, 1 failed. This is the refill case in known issue 1.
- **Counters:** with culling, triangles drawn drop by 2× or more. Draw calls match the milestone-11 baseline (50–51).
- **Weak-cpu engine CPU is higher than at milestone 11's end.** Mean ms a frame (normal / dense / idle):

| Build                                | Run | Normal | Dense | Idle |
| ------------------------------------ | --- | ------ | ----- | ---- |
| main, `ea76b16` (milestone 11 final) |     | 3.04   | 2.97  | 2.08 |
| `c122bb8` (before cage culling)      | 1   | 3.81   | 2.98  | 4.49 |
| `c122bb8` (before cage culling)      | 2   | 4.36   | 3.81  | 2.89 |
| `9258b4d` (now)                      | 1   | 3.79   | 3.69  | 3.60 |
| `9258b4d` (now)                      | 2   | 4.82   | 3.87  | 5.32 |

- **Noise:** runs of one build differ by up to 1.6 ms, so this can't separate small effects.
- **Most of the rise predates the culling:** about 3.7 ms before it, about 4.2 ms now. It came with Rolling cages in Study.
- **Culling may add a little,** within the noise.
- **Frames:** still at refresh, except one run with a p95 of 16.6 ms.
- **Strong:** unchanged (0.6–0.8 ms).
- **Proposal:** before full validation, count the cage windows' refills per second and profile one weak-cpu run. Nothing per frame stood out in a read of the frame path: a window refills only when the view leaves its bounds.

### Decisions not in the verdict (please confirm)

- **Pedal tail style:**
  - 40 % of the fill and a dashed rim from the let-go point, with the ridge's top faded to match.
  - Rolling only, since only Rolling knows where the hand lets go.
- **Loop splice:**
  - the loop plans from its notes alone;
  - at the loop's edges, outlines are cut on whole keys, rounded outwards so no note is cut;
  - a move across an edge is dropped.
- **Loop timing:** the cages switch to the loop's plan when the worker returns it, a moment after the loop's lines, dimming and repeat appear (those are still on the first frame).
  - The `@looks @smoke` loop-change frame test now waits for the cages' plan before each frame, then checks the frames exactly as before.
  - It failed once in the e2e run for this reason, with 37,729 px from the cages switching. With the wait it passes 3/3.
- **Static buffers for cage windows:** dynamic uploads left level-1 GPU differences (56–91 px) on the second culled draw. Static uploads gave 0 px. Software WebGL was exact either way.
- **A loop repeat's cages:** those overlapping its iteration, clipped to it, with a beat either side for a border's outer half. Before, it drew only those starting inside it, and lost 14k px.
- **Minimum width over the span:** clamped down to the span, rather than pushing the span up.
- **Playlists:** let-go points are keyed by note id and end tick, since one song can appear twice on a timeline.

### Known issues and questions

1. **Dense chords, Study, Rolling, "first after a refill":** level 5 on 6 px, against a cap of level 3.
   - It failed in both fast loops this round, so it's reproducible, not a flake.
   - It persists with the cages hidden, so it's the notes' own refill effect. It shows only in the Rolling cell, most likely because of the per-note let-go attribute.
   - Propose: raise `REFILL_CAP.level` to 5 for that case, or measure the cap from the run's noise. Or I trace it further first. Your call; I haven't changed the cap.
2. **Canon classic, By bar:** a culled 9 px at level 2 once earlier this round; 3/3 on rerun. A flake.
3. **Weak-cpu CPU rise** (above): profile before full validation?
4. **"Other" overlap** is 7.1 rather than 4.1: trace it, or accept it?

### Sheets and shots

- **Highway:** `docs/design/m11-5/rolling.highway.jpg`. The last row is new: Invention bar 40 at 85°.
  - Rolling's G5 changes to the faint, dashed pedal tail where the right hand lets go (4½ beats of tail).
  - By bar draws the full note.
- **Detail:** `docs/design/m11-5/rolling.detail.jpg`.
- **Settings:** `docs/design/m11-5/rolling.settings.png`, at a comfortable span of 6. It shows the balance note and "At most the comfortable hand span (6 semitones)" under a minimum width of 5.

### Checks

- **`npm run check`:** pass, 1,162 unit tests in 170 files.
- **New unit tests:**
  - split hold (¼ beat, and the swap that hung);
  - `spliceLoopPlan`;
  - `constrainHandCages`;
  - `noteGeometry`'s let-go;
  - `InstanceWindow.reset`;
  - playlist placements;
  - the split kind in the border checker.
- **Can-fail:** the split-hold test fails with the hold set to 0. The swap test hangs without its fix.
- **E2e affected** (chromium + polish; tags @smoke @cages @library @loop @playlists @looks @hands @player @colours @settings @bookmarks @stats @bench):
  - 213 tests: 212 passed, 1 failed (the loop-change frame test above);
  - fixed, then 3/3 on `--repeat-each=3`.
  - New e2e: `@cages @loop` (the loop's own plan, and turning it off) and `@cages @playlists` (Rolling in listening mode).
- **Not run yet:** full validation, which waits for your approval on a clean build of the exact commit.

### Review checklist

- [ ] Highway sheet, Invention bar 40: the pedal tail's look (40 % fill and a dashed rim).
- [ ] Settings shot: the balance note's and minimum width's wording.
- [ ] Live: a loop in a Rolling song, with the cages inside it from the loop's notes and cut cleanly at its edges.
- [ ] Live: a playlist in listening mode with Study. Rolling cages in each song through the crossfade.
- [ ] Live: a carve split into closed pieces (a hand reaching over the other), with no move between the pieces.
- [ ] Known issues 1–4, and the decisions above.

## Round 9, 2026-12-10: the dense Rolling pixel check traced; the profile

Your round-8 verdict: trace the dense-chords Rolling pixel check, profile weak-cpu before full validation, list the remaining "other" key-beats, and check the loop plan's switch.

### 1. Dense chords, Study, Rolling: the cause

**The notes don't depend on the cage style.** It's the notes' own GPU refill effect, the one in `docs/performance.md`, at the same pixels in both styles. It measures larger in Rolling only because of what lies behind those notes.

- **Where:** I logged the bounding box and the worst pixel of each difference.
  - Every failing run is at bar 10, the first shot inside the loop, in the strip x 340–367, y 116–217 (of 640 × 360).
  - The worst pixel is (340,154), purple heads under the A note name; the other is (365,217), heads by the lower D.
- **What turning things off showed** (first draw after a refill; same pixel throughout):

| Cell                                    | First draw after a refill | Worst pixel, two values                                          |
| --------------------------------------- | ------------------------- | ---------------------------------------------------------------- |
| Rolling                                 | 18–20 px, level 5         | (340,154): 22/14/31 vs 25/16/36                                  |
| Rolling, no shared-key marks / no moves | the same                  | the same                                                         |
| Rolling, note names off                 | 20 px, level 5            | (340,154)                                                        |
| Rolling, cages hidden                   | 11 px, level 5            | (340,154): 22/14/30 vs 25/16/35                                  |
| **By bar, cages hidden**                | **11 px, level 5**        | **(340,154): 22/14/30 vs 25/16/35**, identical to Rolling hidden |
| By bar                                  | 12–19 px, level 3         | (340,154) and (365,217)                                          |

- **Why By bar measures 3:**
  - By bar's wide cage lies behind those heads. Its fill lightens the background, so the same flip in the heads' edge coverage changes the pixel less (the change is coverage × (head − background)).
  - Rolling's narrower cages leave those heads on the dark highway, where the flip is 5 levels.
  - With the cages hidden, both styles give 5.
- **The same flip appears in plain redraws too** (no culling) at those pixels: up to level 5 in Rolling and 3 in By bar. So these pixels are unsteady on this GPU whatever the culling does.
- **Your two guesses, checked:**
  - The cage layers' refill: hiding the cages changes nothing.
  - The plan's arrival: it touches the notes. Each Rolling plan set the notes' let-go twice, re-uploading the whole note buffer and refilling every window. That isn't the cause: with it fixed, the result is the same, and the By bar hidden cell has no plan at all.
  - I kept the fix (`5b40369`): let-go is uploaded only when a value changes, with a unit test.
- **Status:** the dense Rolling cell still fails its refill cap of level 3, in 3 of 3 runs this round. I haven't changed the cap; it's your decision.
- **Options:**
  - **Measure the cap against the background:** the cap of 3 was set on looks whose cages lie behind these notes. Over the dark highway the same effect is 5.
  - **Level 5 for the first draw after a refill only,** in every cell: the plain culled draw and the noise keep their limits.
  - **Keep 3 and trace the heads' edge coverage** on the GPU itself. That's milestone 11's open question, not this branch's.

### 2. Weak-cpu profile (5 runs each, medians)

Engine CPU in ms a frame, weak-cpu (4× throttle), smoke suite on Canon, Study medium. The PC was idle for all 15 runs.

| Build                                  | Normal   | Dense    | Idle     |
| -------------------------------------- | -------- | -------- | -------- |
| Milestone 11's end, `ea76b16`          | 2.82     | 2.76     | 2.19     |
| Before this round's culling, `c122bb8` | 3.03     | 2.97     | 2.20     |
| **Now, `5b40369`**                     | **3.05** | **3.00** | **2.26** |

- **Runs** (normal / dense / idle):
  - `ea76b16`: 2.57–3.00 / 2.35–2.99 / 1.76–2.36;
  - `c122bb8`: 2.78–3.15 / 2.38–3.04 / 1.91–2.42;
  - now: 2.96–3.28 / 2.54–3.02 / 2.10–2.52.
- **Now is at about 3 ms,** your target. Round 8's 4.2 ms came from single runs: one build's runs differ by up to 1.6 ms.
- **What the 0.2 ms over milestone 11 buys** (Canon, Study, 30 s from 0:20 at 60 fps):

|                                                   | By bar         | Rolling         |
| ------------------------------------------------- | -------------- | --------------- |
| Cage instances (slices), right + left             | 91 + 102 = 193 | 191 + 359 = 550 |
| Drawn per frame with culling (mean), right + left | 27 + 27        | 25 + 39         |
| Cage window refills in 30 s, right + left         | 2 + 3          | 2 + 12          |
| Note windows' refills in 30 s, for comparison     | 10–31 each     | 10–31 each      |
| Draw calls                                        | 50–51          | 50–51           |

- **The cage layers' culling each frame** is the fast path on three windows, plus about one refill every 2–3 seconds. That's 0.02–0.06 ms of the medians, within the noise.
- **The other 0.2 ms came with the branch before culling** (Rolling cages in Study, the new let-go attribute, the plan's quads). I haven't split it further. At this size, separating it from the noise would need many more runs.
- **Strong** is unchanged (0.6–0.8 ms).

### 3. Where the remaining "other" key-beats are (accepted, no further work)

7.0 key-beats in all, in 39 files (per bar, outline overlap that is neither shared nor between crossing notes):

| File                   | Key-beats                  | Bars                         |
| ---------------------- | -------------------------- | ---------------------------- |
| nocturne_62_1 (Chopin) | 3.65                       | 1 (3.63), 87, 91             |
| liz_et1                | 0.91                       | 1                            |
| liz_et4                | 0.50                       | 52                           |
| nocturne_48_2          | 0.47                       | 99                           |
| allegretto_hess48      | 0.38                       | 132                          |
| chpn_op25_e12          | 0.17                       | spread thinly, no bar ≥ 0.01 |
| liz_et2                | 0.16                       | 8, 23, 24, 66                |
| sonata_D960_1          | 0.09                       | 104–105, 229–230, 448–449    |
| liz_rhap12             | 0.07                       | 2, 91–96                     |
| 30 more files          | 0.01–0.05 each, 0.7 in all |                              |

- **Bar 1 holds most of it** (nocturne 62/1, Liszt étude 1). Both hands' first cages are backfilled to the song's start, before any note lets the carve split them. This is likely, not traced further, as agreed.

### 4. The loop plan's switch

- **Never blank:**
  - Nothing clears the cages on a loop change. The song's plan stays drawn until the loop's arrives.
  - The `@cages @loop` e2e now samples every frame from setting the loop until its plan arrives: Rolling cages drawn and visible throughout, with By bar's never standing in.
- **Cached by range:**
  - Plans are kept by settings and loop range.
  - The e2e turns the same loop off and on and checks that the cages have its plan by the next animation frame, with no wait.
  - A new unit test (`RollingCagePlanner.spec`) checks that the same range is planned once, and that other settings plan again.
- **Can-fail:**
  - With the cages blanked while the loop is planned, the e2e fails.
  - Without the cache, the unit test fails. The e2e can't tell for the Minuet, whose loop plans within one frame.

### Commits this round

- `46cd6b3` test(cages): the loop's cages stay Rolling until its plan arrives; its plan is kept by range.
- `5b40369` perf(engine): the notes' let-go is uploaded only when a value changes.
- `850b618` test(cages): type the planner spec's worker mock.

### Checks

- **`npm run check`:** pass, 1,165 unit tests in 171 files. The 4 lint warnings in `e2e/culling.spec.ts` predate the branch.
- **E2e affected** (chromium + polish; @smoke @cages @library @loop @playlists @looks @hands @player @colours @settings @bookmarks @stats @bench): 213 passed, 0 failed, 0 flaky (4.2 min).
- **Pixels:** dense chords, Study, By bar passed 3/3. Study, Rolling failed 3/3 at its refill cap (item 1).
- **Not run:** full validation. It waits for your decision on item 1 and your approval, then runs once on a clean build of the exact commit, whose id I'll record.

### Review checklist

- [ ] Item 1: the cause, and your decision on the cap.
- [ ] Item 2: about 3 ms now, and the account above.
- [ ] Item 3: the list.
- [ ] Item 4: the loop tests.

## Round 10, 2026-12-10: the round-9 answers, and full validation

Round 9 was approved. This round builds the answers, then runs full validation once.

### What changed

| Item              | Commit    | What                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Refill cap     | `8253a37` | The first draw after a refill may differ by level 5 (pixels unchanged: noise + 48). The second draw's culling check stays strict. The reason is next to `REFILL_CAP` and in `docs/performance.md`: the known ANGLE/D3D11 flip on note heads over the dark highway, independent of cage style.                                                                                |
| 2. Bar-1 overlap  | `6a3d3ac` | `anticipateFirstNotes`: before a hand's first note, its backfilled cage is the cage it has at that note, held back to the start, rounded outwards on whole keys. The carve then splits the hands at the gap between their first notes. Spec: the nocturne-like case, with a control that shows the overlap without it. Decisions are in `docs/milestones/m11-5.md`, round 9. |
| 3. Let-go uploads | `5b40369` | Kept.                                                                                                                                                                                                                                                                                                                                                                        |

**Can-fail:** the refill cap still catches the dense Rolling case. It showed level 5 in every run this round, so a cap of 4 fails it. The near and far broken windows still fail by thousands of pixels.

### `bench:cages` (215 files, 430 hands)

|                                                         | Round 8       | Now           |
| ------------------------------------------------------- | ------------- | ------------- |
| **Other overlap**                                       | 7.1 key-beats | **2.5**       |
| Shared                                                  | 710.3         | 710.4         |
| Crossing                                                | 9,186.5       | 9,242.8       |
| Gap time; pieces under one key; corners off a whole key | 0; 0; 0       | 0; 0; 0       |
| Drawn borders missing, extra; bare touches              | 0, 0; 0       | 0, 0; 0       |
| Notes outside their drawn outline                       | 0             | 0             |
| Outlines split into closed pieces                       | 234           | 236           |
| Moves; chase moves                                      | 67,264; 954   | 67,264; 954   |
| Planner                                                 | 528 ms a file | 545 ms a file |

- **The bar-1 overlap is gone** from nocturne 62/1 (3.63) and Liszt étude 1 (0.91).
- **What's left:**
  - Liszt étude 4 bar 52: 0.50;
  - nocturne 48/2 bar 99: 0.47;
  - the Hess allegretto bar 132: 0.38;
  - crumbs of 0.01–0.17 elsewhere.
- **Crossing is up 56 key-beats:** where the hands' first notes cross, the held first cages now cover that crossing from the start.

### Full validation, on a clean build of `6a3d3ac`

- **Build:** `npm run build` on a clean tree at `6a3d3ac` (577 files).
- **Reproducible:** rebuilt from the same commit later, every file's SHA-256 is identical.
- **Later commits are docs only:** this report. `docs/` is not part of the build.

| Check                                            | Result                                                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `npm run check`                                  | pass: 1,169 unit tests in 172 files; lint 0 errors, the 4 warnings that predate the branch          |
| `test:e2e:affected` (chromium + polish)          | 213 of 213 passed (4.1 min)                                                                         |
| Long pixel cases (`PERF_FULL=1`, pixels + exact) | 31 of 33 passed (7.6 min). Every software-WebGL case is 0 px. The two GPU failures are below.       |
| Floor (`--preset=floor`, median ms, two runs)    | idle 58.3, 58.3; normal 58.4, 58.4; dense 241.6, 233.3. Milestone 11: 58.3, 66.7, 233.4.            |
| Standard suite, strong (120 Hz)                  | 80 of 84 cells without a dropped frame; engine CPU median 0.42 ms (milestone 11: 84 of 84, 0.50 ms) |
| Standard suite, weak-cpu (120 Hz)                | 78 of 84; engine CPU median 1.91 ms (milestone 11: 82 of 84, 2.30 ms)                               |

**Pixel failure 1: dense chords, classic, Rolling** (the strict second-draw check).

- 90 px at level 1, against 68 (noise 44 + 24), at the play step at bar 9.
- **A flake:** it passed 3 of 3 on `--last-failed --repeat-each=3`, culled 0 px each time. The failing run was a noisy one (44 px of noise).

**Pixel failure 2: `@full-pixels` Canon, Study, square heads, ridges, outline, Off.**

- **The difference:** culled vs whole song is 5 px at level 25, at bar 4, the first shot. The first draw after a refill is 13 px at level 25, at bar 22. The numbers are identical whenever it fails.
- **This branch causes it.** Six runs each:
  - on milestone 11's end (`ea76b16`): culled 0 px, 6 of 6;
  - on `6a3d3ac`: 3 of 6 failed.
- **Only with Rolling's plan in.** The view test doesn't wait for the plan, and that's what selects the failing runs. Logging the cage state at the start:
  - plan in: 5 of 5 failed;
  - plan not yet arrived: 1 of 1 passed.
  - One later batch passed 3 of 3 with the plan in. So it isn't certain even then; it's GPU state.
- **What it takes** (with Rolling's plan in, 3 runs each):
  - cages hidden, pedal tails still on: 0 px;
  - black ridges off, cages on: 2 px at level 1, within limits;
  - both on: 5 px at level 25.
  - So it's the cages and the black ridges together. Pedal tails alone don't cause it.
- **Where:** a vertical run of 4 red pixels at x 346, y 44–47 (of 640 × 360), at the far end of the highway. It's stronger in the whole-song frame (99/19/22) than culled (83/20/25).
- **GPU only:** software WebGL draws the same view exactly (0 px).
- **Not traced further,** as asked: one validation run, then stop.
- **Candidates:**
  - the draw order of the transparent cage and ridge meshes, when culling swaps their geometry;
  - a cage piece at the very end of the look-ahead clamp.

**Standard suite: Study's crossfade drops a frame** in all four qualities, on both tiers.

- **How often:** one frame in about 1,000.
- **Longest frame:** 33–42 ms on strong, 75–83 ms on weak-cpu.
- **Milestone 11 had none on strong,** and on weak-cpu only at Off and Low.
- **New with this branch:** Rolling in listening mode. Likely the timeline's cages being built in one go (quads, buffers, let-go) when the playlist's next song is placed. Not traced.
- **Two other single drops** on weak-cpu: Study medium dense and Crystal low normal, each 1 in 600. Both are within the noise milestone 11 recorded.

### Questions before the PR

1. **Canon square heads + ridges + outline, Off:** trace and fix before the PR, or merge with it named, as an open issue like milestone 11's GPU cases? Either way, I'd also make the view tests wait for Rolling's plan, as the per-style cases do, so what they compare doesn't depend on a race.
2. **The crossfade frame:** fix before the PR, by building the next song's cages ahead of the crossfade or spread over frames? Or accept it as a known issue?
3. **If either is fixed, full validation runs again** on the new commit.

### Review checklist

- [ ] The bench: "other" at 2.5, and bar 1 gone.
- [ ] The cap's reason (`e2e/culling.spec.ts`, `docs/performance.md`).
- [ ] Questions 1–2.

## Round 11, 2026-12-10: the crossfade frame (cause not as expected), the open pixel case, the view tests

### 1. Study's crossfade frame: the cause

**Not confirmed as Rolling's build.** The long frame at a crossfade is milestone 11's, and Rolling only added to the task before it.

How I measured: Study's crossfade cell, run alone three times per build. I temporarily ran it as the smoke suite; that change is not committed. Each run gives its longest frame, its dropped share, and Chrome's long-task attribution.

| Build                                        | Tier     | Longest frame (ms) | Dropped       | Long task, per run                           |
| -------------------------------------------- | -------- | ------------------ | ------------- | -------------------------------------------- |
| Milestone 11's end, `ea76b16`                | strong   | 41.5, 33.2, 33.4   | 0.1 % in each | frame 47 ms (1 of 3 runs)                    |
| `62d29f6` (round 10)                         | strong   | 41.6, 41.7, 41.7   | 0.1 % in each | frame 38–44 ms + `Worker.onmessage` 6–8 ms   |
| `62d29f6`, the timeline's cages switched off | strong   | 58.3, 41.6, 41.7   | 0.1 % in each | frame 46–57 ms                               |
| Now, cages made ahead (`6813b63`)            | strong   | 41.6, 41.6, 33.3   | 0.1–0.2 %     | frame 45–46 ms + `Worker.onmessage` 5–6 ms   |
| Milestone 11's end, `ea76b16`                | weak-cpu | 83.3, 91.7, 75.0   | 0.1–0.3 %     | frame 58–64 ms + `Worker.onmessage` 16–21 ms |
| `62d29f6` (round 10)                         | weak-cpu | 91.6, 100, 83.3    | 0.1–0.2 %     | frame 57–58 ms + `Worker.onmessage` 32–34 ms |
| `62d29f6`, the timeline's cages switched off | weak-cpu | 75.0, 74.9, 75.0   | 0.1 %         | frame 56–59 ms + `Worker.onmessage` 17–19 ms |
| Now, cages made ahead (`6813b63`)            | weak-cpu | 83.4, 75.0, 75.0   | 0.1 %         | frame 56–58 ms + `Worker.onmessage` 20–28 ms |

- **The dropped frame is milestone 11's.** Main drops one in every Study crossfade on strong too. It's the timeline rebuild's first frame (about 45 ms strong, about 57 ms weak-cpu), when the next song is placed. The task before it is the next song's arrival from the worker.
  - Milestone 11's standard run probably recorded 84 of 84 on strong by chance: it's a single frame, about one in 1,000.
- **What Rolling added** was the timeline's cage build inside that worker task: about +15 ms on weak-cpu, +2 ms on strong.
- **Building ahead removes most of that.** The next song's plan and quads are made when it's queued (`6813b63`); the seam only places them. Weak-cpu's worker task is now 20–28 ms (main 16–21). Strong's is 5–6 ms.
- **The acceptance "no crossfade drops in Study" isn't reachable** without fixing milestone 11's rebuild frame. That would be more than the scoped change you described. Question below.

**What `6813b63` does:**

- `ListeningHost.songPrepared(loaded)` is called when the controller has prepared a song, the next one well ahead of its seam (12 s in normal play). It isn't awaited.
- The player asks the cage worker for that song's plan, cached per song and settings. When it arrives, `engine.prepareRolling(plan, beat)` builds its quads into a cache keyed by plan.
- `setRollingTimeline` takes the cached quads and only maps their ticks.
- **Unit test:** the controller tells the host each song it prepares, the next one before it's current.

### 2. The open pixel case

Named here, and in the PR description when it's opened.

- **The case:** `@full-pixels` Canon, Study, square heads + ridges + outline, Off quality.
- **Evidence:**
  - fails in about half the runs, with identical numbers each time (5 px at level 25);
  - needs Rolling's plan in, the cages shown, and the black ridges on;
  - GPU only;
  - at the far end of the highway.
- **Possibly** depth fighting between cage slices and ridges.
- **Roadmap:** added under "Other ideas" as a follow-up of 11.5 (`b357306`).

### 3. The view tests wait for the cages

- `cc88e07`: the `@full-pixels` and `@full-exact` view cases open Canon and wait for the look's own cage style, Rolling's plan included, as the per-style cases do.
- **Checked:** "as it is" in Study and Classic, on GPU and software, passed 4 of 4.

### 4. Accepted

"Other" overlap of 2.5 key-beats, and the dense chords classic flake.

### Checks (on `b357306`)

- **`npm run check`:** pass, 1,170 unit tests in 172 files. The 4 lint warnings predate the branch.
- **E2e affected** (chromium + polish): 212 of 213 passed.
  - **The failure:** `@player what rest leaves on screen is what a later frame would show` (chromium).
  - **A flake:** it passed 5 of 5 on rerun. It doesn't play a playlist, so this round's code doesn't run in it.
- **The scoped validation** (standard suite on both tiers) is not run yet: it waits for your answer below.
- **The long pixel cases** last ran on `6a3d3ac` (round 10).

### Question

**The rebuild frame at a crossfade** is milestone 11's, as the table shows. Options:

1. **Fix it in this PR:** trace that 45–57 ms frame and spread or pre-build what it does. That needs the full validation again, since it changes the notes' path.
2. **Accept it as known and add it to the roadmap.** The acceptance for this PR becomes "Rolling adds no long task at the seam": the worker task back within main's range, and the frame unchanged. Then the scoped validation runs on the exact commit.

## Round 12, 2026-12-10: scoped validation on `7c322a8`

Your round-11 verdict: option 2.

- **Acceptance for this PR:** Rolling adds no long task at the playlist seam. Its cages are built when the next song is queued (`6813b63`).
- **Roadmap:** the playlist seam frame is added as a performance follow-up (`7c322a8`), next to the open pixel case (`b357306`). Both go in the PR description as known issues.
- **The `@player` rest flake:** accepted.

### Scoped validation (your exception; round 10's full validation covers the rest)

- **Build:** `npm run build` on a clean tree at **`7c322a8`** (577 files). The affected e2e set's own build produced the same files, every SHA-256 identical.
- **Later commits are docs only:** this report. `docs/` is not part of the build.
- **The long pixel cases** last ran on `6a3d3ac` (round 10): 31 of 33, with the two named there. Since then the code changes are:
  - the cages made ahead (listening mode only);
  - the view cases' wait for the cages (test only);
  - the bar-1 carve (`anticipateFirstNotes`), which was already in `6a3d3ac`.

| Check                                   | Result                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------- |
| `npm run check`                         | pass: 1,170 unit tests in 172 files; lint 0 errors, the 4 warnings that predate the branch   |
| `test:e2e:affected` (chromium + polish) | 213 of 213 passed (4.0 min)                                                                  |
| Standard suite, strong (120 Hz)         | 80 of 84 cells without a dropped frame; engine CPU median 0.41 ms (round 10: 80 of 84, 0.42) |
| Standard suite, weak-cpu (120 Hz)       | 76 of 84; engine CPU median 1.93 ms (round 10: 78 of 84, 1.91)                               |

**The drops, cell by cell:**

| Tier     | Cell                                                               | Dropped    | Longest                    | Long tasks                                                    |
| -------- | ------------------------------------------------------------------ | ---------- | -------------------------- | ------------------------------------------------------------- |
| strong   | Study crossfade, Off / Low / Medium / High                         | 0.1 % each | 33.3 / 50 / 33.3 / 41.7 ms | the seam frame only (47–50 ms, in 2 of 4); **no worker task** |
| weak-cpu | Study crossfade, Off / Low / Medium / High                         | 0.1–0.2 %  | 58.3 / 91.6 / 75 / 74.9 ms | the seam frame 41–57 ms + `Worker.onmessage` 22–24 ms         |
| weak-cpu | Study medium dense (twice), Inferno high dense, Crystal off normal | 0.2–0.3 %  | 33–67 ms                   | none                                                          |

**The acceptance, against the numbers:**

- **On strong,** Rolling adds no long task at the seam: only milestone 11's seam frame remains.
- **On weak-cpu,** the worker task before the seam frame is 22–24 ms:
  - round 10: 24–36 ms;
  - this round's three-run measurement: 20–28 ms;
  - main: 16–21 ms.
- What's left over main's range (1–3 ms) is placing the prepared cages on the timeline. That's mapping their ticks and uploading them, and it can't be done before the timeline exists. **Please confirm that this meets the acceptance.**

**The other four weak-cpu drops** (dense and normal cells, one or two frames, no long task) are the kind of single-frame noise milestone 11 recorded too (82 of 84 there).

### Known issues for the PR description

1. **GPU pixel case:** `@full-pixels` Canon, Study, square heads + ridges + outline, Off quality.
   - 5 px at level 25 at the far end of the highway, in about half the runs.
   - Needs Rolling's plan, the cages and the black ridges together. GPU only; software WebGL is exact.
   - Possibly depth fighting between cage slices and ridges.
   - In the roadmap as a follow-up.
2. **Playlist seam frame,** milestone 11's.
   - The timeline rebuild's first draw when the next song is placed: 45–57 ms, about one frame in 1,000.
   - In the roadmap as a performance follow-up.
3. **Accepted flakes:**
   - dense chords, classic, Rolling (GPU pixels, a noisy run);
   - `@player what rest leaves on screen…` (passed 5 of 5 on rerun).

### Next, after your approval

Push `feat/m11-5-rolling-cages`, open the PR with the known issues above, then read CI with `gh pr checks`.
