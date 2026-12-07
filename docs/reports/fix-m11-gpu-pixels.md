# Report: `fix/m11-gpu-pixels` (the two GPU pixel tests failing on main)

## Round 1, 2026-12-07: diagnosis (no code changed)

### The tests and their numbers

`e2e/culling.spec.ts`, project `pixels` (the perf fast loop's set; real GPU, 640 × 360):

| Test                                     | Culled vs whole song                           | Noise (same frame redrawn 20×)              | Limit                                      |
| ---------------------------------------- | ---------------------------------------------- | ------------------------------------------- | ------------------------------------------ |
| `@pixels culling: dense chords, study`   | 10 px, level 3, at step 3 (`at` bar 9, 0.31 s) | 0 px, level 0 (other runs: 22 px, level 3)  | noise px + 24; level ≤ max(noise level, 1) |
| `@pixels culling: dense chords, classic` | 12 px, level 3, same step                      | 0 px, level 0 (other runs: 2–9 px, level 2) | the same                                   |

They fail on the level (3 against a limit of 1) whenever that run's redraw noise happens to be 0–2 levels; with a noisier run (22 px, level 3) the same difference passes. The difference itself is the same in every run.

### Chrome and the GPU driver: unchanged

|                                                    | Now                                  | When they last passed                                |
| -------------------------------------------------- | ------------------------------------ | ---------------------------------------------------- |
| Browser (Playwright's Chromium, Playwright 1.65.1) | 159.0.8154.6                         | the same: installed 2026-11-15, Playwright unchanged |
| GPU                                                | NVIDIA GeForce RTX 4090, ANGLE D3D11 | the same                                             |
| Driver                                             | 32.0.16.1692                         | the same: the driver package dates from 2026-09-16   |

So it isn't driver or browser noise.

### When they really last passed: a correction to #43's report

- **Last true pass:** the fix branch's fast loop at 14:14 on 2026-12-06 (dense study: culled 1 px, level 1; dense classic: culled 0 px). That was before the layer order change.
- **The "24 of 24" in #43's full validation was not measured on #43's code.** To check the note-names flake, I had built with main's engine files, put them back, and didn't rebuild, so that run used the old layer order. On #43's own code, these two cases have failed since the layer order (brief decision 132).

### What the difference is

Each step changes one thing and keeps the others as on main:

1. **The layer order:** with the black sustains and ridges back at their old levels (3.6, 3.65), culled matches: 0–1 px. The lines' and hand cages' new levels make no difference.
2. **Bloom off:** still differs (19 px, level 3, at a loop step), so it isn't the glow.
3. **Which notes are drawn:** a window covering every note, past and future, still differs. So it isn't notes left out by culling.
4. **Which layer:** hiding the black heads, or the black-key outline, removes it. Hiding either sustain layer, the ridges or the white heads doesn't.
5. **Where:** a few pixels at black-head edges (e.g. 364–367, 216–217), 1–3 levels apart.
6. **Which buffer:** drawing the whole song through a window's own buffer too gives 0 px. With the window buffers sized so they never grow (`FIRST_CAPACITY` 8192), main's unchanged test passes 4 of 4 at 0 px.
7. **Which frame:** only the first frame after a window's buffer is replaced by a bigger one (`InstanceWindow.geometryFor` builds a new slot, then releases the old). Drawn again from the new buffer, the same frame matches exactly (first 10 px at level 3, again 0 px).

**So it's a real difference, not noise:** for one frame after a black-head or outline window outgrows its buffer, those layers draw slightly differently, at most 3 levels, at black-head edges. The order from #43 (every tail under every head) exposes it; with the old order the black sustains drew over those edges and hid it. On screen it's one frame of a few pixels at 1% brightness, invisible, but the test is right to catch it.

**Not found yet:** why the first draw from a freshly built geometry differs, with the data byte for byte the same. Candidates:

- the old geometry is released in the same frame, while another mesh (the glow twin, the stencil mask, a loop repeat) may still draw it;
- the first upload of a new dynamic buffer;
- three.js setting up a new vertex array for that frame.

### Tried and reverted

- **A "buffer noise" measurement:** every note drawn through the window, with the limit widened to cover it. It passed, but only because that extra draw grows the buffers early, hiding exactly this difference. Reverted; no tolerance was changed.

### Proposal (not done; for your decision)

1. **Find the mechanism**, then fix it in `InstanceWindow`. Cheapest test first: release the old slot one frame later, or fill and swap so a mesh never draws a buffer in the frame it is built. Then size growth ahead of need.
2. **If no cause turns up quickly:** grow window buffers ahead of the frame that needs them (e.g. double when 75 % full). That makes the replacement happen on a frame where it isn't yet drawn.
3. **The test stays as it is.** Its limit is right; the difference is real.

### Checks run

- **Fast loop** (`npm run perf:fast`), with the reverted noise change: engine unit tests 147 of 147, pixels 7 of 7, exact 1 of 1, smoke on strong and weak-cpu, 2.1 min.
- **Main's unchanged test on main's build,** 2 repeats: dense study and dense classic both fail as above.

**Review**

- [ ] The correction to #43's "24 of 24".
- [ ] The proposal: find the mechanism first, or grow buffers ahead.

## Round 2, 2026-12-07: the mechanism, presizing (stopped before the PR)

Commit: `f22fcc4` (presizing), `b69305b` (CLAUDE.md). Not pushed.

### 1. The mechanism (time-boxed, then stopped)

| Try                                                   | Result (dense cases, unchanged test)                               |
| ----------------------------------------------------- | ------------------------------------------------------------------ |
| Release the old buffer one update later               | the same 10 / 12 px at bar 9: **not a use-after-release**          |
| Presize the buffers (no growth, see 2)                | bar 9 fixed; the loop step (bar 10) now differs, 16–19 px, level 3 |
| The loop step drawn twice in a row                    | first 16–19 px, then 0 px: only the first frame differs            |
| Draw every presized buffer once off-screen when built | no change: not the first draw of a buffer                          |
| Static instead of dynamic buffers                     | no change (22 px, level 3)                                         |
| No buffer grows during the test (logged)              | confirmed: the step-6 difference isn't growth                      |

**What it shows:**

- The frame drawn right after a window's buffer is refilled with new data (growth at bar 9 before presizing; a loop repeat's slot first filled at bar 10 after it) differs by up to 3 levels at black-head and outline edges. The same frame drawn again, without a refill, matches the whole song exactly.
- The culling logic itself is right: drawing every note through a window gives 0 px against the whole song.
- With the old layer order the black sustains drew over those edges and hid it.
- It looks like the GPU path (ANGLE on D3D11) treats a just-updated vertex buffer differently for one draw. I haven't proved that, and haven't found a way to avoid it from the app's side.

### 2. Presizing (done, as asked)

- **`NoteSpans.largestRange(before, after)`:** the most instances any playhead's window needs. Exact: the count only changes where a window edge meets a note's start or running end. Checked against a brute force over whole and half ticks in 40 random songs, both orders.
- **`InstanceWindow.presize(capacity, repeats)`:** builds the layer's slot and its loop repeats' slots now; a slot already big enough is kept. The capacity is the largest window × 1.25. Repeats: as many as the shortest bar fits into 1.5 look-aheads, plus one (at most 48).
- **`Engine.presizeWindows()`:** at the end of `placeCamera`, so at a song load, a settings change or a resize. It recomputes only when the look-ahead or the note names' reach changes, never per frame. The window's reach is shared with `ticksInView` (`viewReach`), so the two can't drift.
- **Unit tests:** a presized window builds no geometry while the playhead sweeps the song with two repeats (it fails when undersized: capacities 1 instead of 390); a slot already big enough is kept.

### 3. The test, unchanged: not passing yet

- **Dense chords, 10 runs each (with presizing):** 11 passed and 9 failed of the 20. Every run differed at the loop step (bar 10 or 11), 9–31 px at level 3 (one run 5 px, level 1), against redraw noise of 0–31 px. Each run passed or failed with how noisy that run's redraws happened to be.
- **The PR is not opened:** you asked for the dense cases to pass repeated at the current limits, and they don't.

### 4. CLAUDE.md

- **New line under Performance work:** full validation runs on a clean build of the exact commit being merged, and the report records that commit id; runs on any other build don't count.

### Checks

- `npm run check`: 1043 tests pass; lint has only the 4 warnings already on main.
- Engine unit tests: 150 of 150.
- Fast loop (2.1 min): counters and GPU pixels FAILED (only the two dense cases, at the loop step); exact 0 px; smoke on strong and weak-cpu ok.

### Options (your call)

1. **Refill one frame early:** fill a window's next buffer a frame before it's drawn, e.g. double-buffer each slot and swap, so no mesh draws a buffer in the frame it was refilled. This targets exactly what step 1 shows. It's more memory per slot (two buffers) and a little more code in `InstanceWindow`.
2. **Measure the refill effect as noise, in a documented way:** compare the culled frame drawn right after a refill with the same frame drawn again unchanged (the "again" draw above). That isolates the GPU's refill effect from culling; correctness is then "again vs the whole song at 0 px". It needs a change to the test, which you ruled out for this round.
3. **Accept that the black sustains could go back above the white heads in decision 132's layer 9** (the old order hid these edges). That reverses part of an approved design decision, so I don't recommend it.

## Round 3, 2026-12-07: the experiment, option 2

**Validated commit: `ea76b16`** (clean tree; `vite build` empties `dist/` first).

### The experiment

After any window refill, the engine drew one throwaway frame off-screen before the real one (temporary code, reverted).

- **Result:** dense chords, 10 runs each, 14 of 20 passed. The loop-step difference stayed, up to level 3, 16–52 px. It doesn't disappear, so, per your instructions, option 2.

### Option 2, as built (`e2e/culling.spec.ts`, `docs/performance.md`)

- **Culling itself:** every culled frame is drawn twice. The second draw, with the same windows and so no refill, must match the whole song at the existing limits (noise + 24 px; level at most max(noise level, 1)).
- **The first draw after a refill:** checked separately against `REFILL_CAP` = 3 levels, 48 px. Software WebGL must be 0.
- **Can it fail?** Capped at level 2, dense chords, study fails at its loop step (bar 10). The near and far broken windows still have to exceed five times the culling limit.

**One interpretation of mine, for your OK:** the refill cap sits **over the run's own redraw noise** (level ≤ max(noise level, 3); pixels ≤ noise pixels + 48), not as an absolute.

- **Why:** on some runs the GPU's redraw noise alone reaches level 9 at Canon classic's first step (bar 4). There the refill draw equals the noise exactly: 20 px, level 9, in both. An absolute cap failed on noise, not on a refill.
- **Effect:** when the noise is low, which is when a cap matters, this is the plain 3 levels and 48 px.
- **If you'd rather have the cap absolute:** it's one line, but the long Canon cases will then fail on noisy runs.

### Results on `ea76b16`

| Check                                              | Result                                                                                                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                    | 1043 tests pass                                                                                                                                      |
| Fast loop                                          | engine units, GPU pixels, exact (software, 0 px), smoke on strong and weak-cpu: all ok, 2.1 min                                                      |
| Pixels project with the long cases (`PERF_FULL=1`) | 15 of 15                                                                                                                                             |
| Dense chords, study and classic, 10 runs each      | 20 of 20. Drawn again: 0 px in 19 of 20 (one run 9 px at level 3, inside its noise limit). First after a refill: 14–19 px, level 3, at the loop step |

**Earlier runs of the same code, for the record:**

- **Full pixels project, 3 × 15, twice:** 44 of 45 (the failure a network error, `ERR_NETWORK_CHANGED`, not pixels), then 45 of 45.
- **One earlier round of 45, with the cap already over noise:** one refill-cap failure, at a "play" step of a case I didn't capture. Not seen again in 120 runs since. If it comes back, its numbers will be in the failure message.

### Kept from round 2

- **Presizing:** no window buffer grows while playing.
- **CLAUDE.md:** the clean-build validation rule.
