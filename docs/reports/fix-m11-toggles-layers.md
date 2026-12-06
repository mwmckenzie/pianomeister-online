# Fix report: right-column toggles, cage borders, layer order

## Round 1: toggles and borders built; layer order planned (2026-12-06)

**Status:** items 1 and 2 are built and tested; item 3 is planned with before/after screenshots, waiting for approval. Nothing pushed. Phase 1e isn't started.

### 1. The right column's icons always toggle

- **The bug:** reproduced as described. After a reload nothing was remembered, so Loop and Tempo opened the panel. That was Phase 1d's "nothing chosen → open the panel at its section" fallback, now removed. No icon opens the panel any more.
- **Tempo:**
  - It brings back the song's last practice tempo, remembered per profile and per song across reloads (`songMemoryStore`, localStorage `pianomeister.songMemory`; read defensively by `parseSongMemories`, with unit tests).
  - With none, it uses the new setting **Default practice tempo**: Practice tab, Tempo section, 75 %, 5–200 % in steps of 1 %, with reset.
- **Loop:** it brings back, in order:
  1. the song's last loop range, remembered across reloads; a range chosen in the panel with the loop off counts, as before;
  2. else the loaded bookmark's range;
  3. else the playhead's bar and the next three.
- **Pre-roll:** as before (the last beats this visit). **Decision not in the instructions:** with nothing remembered it used to open the panel, which the new rule forbids, so it now turns on **one bar's worth of beats** (3 in 3/4).
- **Metronome:** unchanged.
- **Tests:**
  - **New:** e2e "on a fresh profile after a reload, every right-column icon toggles; none opens the panel" (tempo 75 %, loop bars 1–4, pre-roll 3 beats, metronome).
  - **New:** e2e "the tempo and loop icons bring back the song's own tempo and loop after a reload" (85 %, bars 5–8).
  - **New:** e2e "the Default practice tempo is what the tempo icon turns on for a new song".
  - **Updated:** two older tests that expected the panel to open.
- **Results:** related e2e passed 63 of 65 and then 53 of 55. The other two each failed once on loading under parallel load (the song not loaded within 10 s), then passed 6 of 6 alone.

### 2. Cage borders centred on the outline

- **Hand and pedal cages:** the border is centred on the outline, half outside and half inside, so a thicker border grows both ways. The quad reaches half the border width beyond every closed edge. The fill stops at the outline; the shape stops at the border's outer edge, rounded corners included.
- **Seen in** `docs/milestones/m11-layers/before-thick-bar3.png` against `after-thick-bar3.png` (Classic, borders 0.4, bar 3). The long green note along the left cage's edge used to cover the whole border; now the outer half shows.
- **Tests:** cage e2e 4 of 4; fast loop passes (2.0 min).

### 3. Playfield layer order: plan

- **`docs/milestones/m11-layers-plan.md`:** every current layer mapped onto the 16 requested layers, with before/after sheets in `docs/milestones/m11-layers/` (Study and Classic, thick borders, a loop with Next repeat).
- **Three changes:**
  - the lane, boundary, bar/beat and loop lines go under the cages;
  - the right hand cage goes over the left;
  - every sustain tail draws before any head.
- **Five things that don't fit, each with a proposal:** the loop tint (applied by each layer), the glow (the bloom composite), the key labels (drawn with the keys), the playlist seam and the debug guides.
- **The order change** was prototyped for the after sheet, then reverted; it waits for approval.

**Review**

- [ ] The toggles on a fresh profile after a reload, and the Default practice tempo setting.
- [ ] Pre-roll with nothing remembered: one bar's worth of beats.
- [ ] The centred borders (`after-thick-bar3.png`).
- [ ] The layer plan: the mapping and the five "doesn't fit" proposals.

## Round 2, 2026-12-06: the layer order built, full validation, PR

Approved: all five "doesn't fit" proposals, and one bar's worth of count-in as pre-roll's default.

### What changed

- **`src/engine/PLAYFIELD_ORDER.ts` (new):** the whole layer order in one place, as `renderOrder`. Engine, Highway, Keyboard, the hit line, particles and the held glow read it; no literal draw orders remain in the engine.
  - **The three changes from the plan:**
    - the lane, boundary, bar/beat and loop lines go under the cages (0.6–0.8);
    - the right hand cage goes over the left (1.15 over 1.1);
    - every sustain tail draws before any head (black tails 3.02, ridges 3.04).
  - **Its spec** writes decision 132 as "every layer draws after the ones under it". **Can it fail?** With main's loop lines (2.5) and black tails (3.6) put back, it fails, naming `pedalCages` and `whiteHeads`; restored, it passes.
- **The brief:**
  - new **decision 132** (the 16 layers, with the five notes);
  - **decision 60** now says the toggles always toggle, and what each one turns on.
- **CLAUDE.md:** design rule 2 points to decision 132 and to `PLAYFIELD_ORDER`.
- **A fix found by the affected e2e:** a loop nudge still waiting when the loop icon turned it off used to be dropped. Its range is now what the icon turns on next, and it's remembered for the song (`listKeys` "a loop nudge key with the loop off…", 3 of 3).

### Decisions not in the instructions

- **Note names (layer 15) are drawn after the screen effects (16).** The overlay pass runs over the finished frame, after bloom and the vignette. Decision 132 records it as is ("so the vignette never dims them"). Moving names before the vignette would change their look, so I didn't do it here.
- **The debug guides and the stencil note masks** are listed in `PLAYFIELD_ORDER` and in the decision as outside the order.
- **The Floor preset (asked during validation):** `npm run bench:render -- --preset=floor` is the Floor: no GPU, CPU 4×, 1280 × 720, no core limit. It refuses a clashing option and says itself in the output and the run's notes. `--preset=floor-2core` keeps the 2-core variant, marked as not for comparisons. `docs/performance.md` updated; it had called the 2-core run "the Floor", which is how today's first runs drifted.

### Results

| Check                                            | Result                                                                                                                                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                  | 141 files, 1038 tests pass; lint 0 errors, the 4 warnings already on main (`e2e/culling.spec.ts`)                                                                                |
| `test:e2e:affected`                              | 178 of 181 passed (4.0 min); the 3 failures below                                                                                                                                |
| Long pixel cases (`PERF_FULL=1`, pixels + exact) | 24 of 24 (6.3 min); every software-WebGL case 0 px noise, 0 px difference                                                                                                        |
| Floor (`--preset=floor`, median ms, two runs)    | idle 58.4, 58.3; normal 66.7, 66.6; dense 241.6, 233.4 (Phase 1d: 58, 58; 58, 58; 233, 225)                                                                                      |
| Floor sanity check, main (`--preset=floor`)      | idle 66.7, normal 66.7, dense 250                                                                                                                                                |
| Standard suite, strong (120 Hz)                  | 84 of 84 cells at the screen's rate; engine CPU median 0.50 ms (Phase 1d's run: 0.40)                                                                                            |
| Standard suite, weak-cpu (120 Hz)                | 83 of 84 at the screen's rate; engine CPU median 2.20 ms. **Main, run the same session: 2.50 ms**, so the rise against Phase 1d's 1.80 is this session's machine, not the branch |

- **The weak-cpu cell off the screen's rate:** Study, medium, crossfade. Median 8.3 ms, p95 16.6 ms, 0.1 % dropped frames (one frame).
- **Strong wasn't re-run on main.** Its 0.40 → 0.50 ms rise fits the drift weak-cpu showed.

**The affected e2e failures**

- **`listKeys` "a loop nudge key with the loop off…":** a real regression from round 1, fixed (above). 3 of 3 after the fix.
- **`visualPolish` "a seek places note labels at once":** `ERR_NETWORK_CHANGED` during loading; passed on re-run.
- **`visualPolish` "note names on and off":** an existing flake, not from this branch. It failed 3 of 8 on the branch and 3 of 8 with main's engine. Cause: its "settled" frame wait allows up to 50 pixels of flicker, but it then compares frames exactly. Suggested fix, for later: compare with `changedPixels` < 50.

**The first validation run hung:** the 2-core Floor ran for 18 minutes with no output, on main's build too, about 300 ms a frame. I stopped it. That's what led to the preset; see above.

**Review**

- [ ] The order on the cages demo: lines under the cage fill; the right hand cage over the left.
- [ ] Decision 132 in the brief and design rule 2 in CLAUDE.md.
- [ ] Note names drawn after the vignette, recorded as is.
- [ ] `--preset=floor` and the `docs/performance.md` notes.
