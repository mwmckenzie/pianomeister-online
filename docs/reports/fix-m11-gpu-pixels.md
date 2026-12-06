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
