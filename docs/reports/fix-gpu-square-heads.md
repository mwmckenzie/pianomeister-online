# Report: `fix/gpu-square-heads` (roadmap: "GPU pixel case: Canon, Study and Classic, square heads + ridges + outline, Off quality")

## Round 1, 2026-12-10: traced within the half-day time box; no fix yet

**Status: stopped at the time box, as agreed.** Both cases reproduce, and each difference is located on the frame and narrowed to a mechanism. The Classic case is a different cause from the Study case, as you suspected. Neither is pinned down enough to fix by draw order or depth settings, so nothing in `src/` changed. The fixme marks stay; the branch holds only this report and its images. Not pushed.

Branch `fix/gpu-square-heads` from `main` at `8a76890` (11.6 merged, #48).

### 1. Reproduced (RTX 4090, ANGLE D3D11, the `pixels` project, 640 × 360)

How I ran them: a temporary, uncommitted instrumentation of `e2e/culling.spec.ts` lifted the fixme marks when `DIAG` was set. For every shot where a culled frame differed, it saved the whole-song frame, the culled frame, a diff image and the differing pixels.

| Case        | Shot                                        | Difference                                                              | Where                                                                                                                            | Layer                                                      |
| ----------- | ------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Study**   | step 0, bar 4 + 0.2 s (also step 7, bar 22) | 5 px at level 25. The same after a refill and on a plain culled redraw. | One column, x 346, y 43–47: the **right edge of the red C♯ sustain's raised black ridge**, just under its label, at the far end. | The black-key ridge (`HeadLayer` with `RIDGE`, order 3.04) |
| **Classic** | step 6, bar 20 + 0.1 s (after a refill)     | 51 px at level 1                                                        | A horizontal line, y 76–79, x 252–299, at the far end                                                                            | Tied to the cages: hiding them removes it (below)          |

**What the Study case looks like:**

- **Images:**
  - `fix-gpu-square-heads/study-where.png`: the frame and the diff, ×2;
  - `fix-gpu-square-heads/study-zoom.png`: whole-song frame, culled frame and diff, ×8, the green box on (346, 45).
- **The pixels**, whole song against culled:
  - y 43: 48,34,44 against 43,32,43;
  - y 45: 76,37,40 against 51,30,36;
  - y 47: 99,19,22 against 83,20,25.
  - The column next to it (x 344–345) is identical solid red, and x 347 is identical highway.
  - So in the whole-song frame the ridge's edge pixel takes more of the ridge's red, as if its translucent top were blended once more.

**The Classic case:** `fix-gpu-square-heads/classic-where.png`, the frame and the diff, ×2: a level-1 line across the far end.

### 2. What the experiments show

Each experiment is one temporary change, run once on a fresh build, Study unless stated:

| Change                                                                                                                                            | Study                                                                                     | Classic                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| None (as on `main`)                                                                                                                               | 5 px, level 25 (bar 4)                                                                    | 51 px, level 1 (bar 20, after a refill)                  |
| No note masks at all (the stencil pass that keeps cage fill off notes)                                                                            | **bar-4 difference gone**; a new one, 22 px level 9 at bar 40                             | –                                                        |
| Only the **ridges'** mask off                                                                                                                     | **gone**: 18 px at level 1, within the limits (passes)                                    | –                                                        |
| The ridges' mask drawn last and in colour, so its coverage can be compared                                                                        | its coverage is **identical** in both frames                                              | –                                                        |
| Stencil shown in green after the cages                                                                                                            | stencil = 1 under the ridge in **both** frames; the difference remains in the ridge's red | –                                                        |
| A draw of the ridges' geometry before their mask, writing a stencil bit the cages ignore (tests "the first draw after a refill reads stale data") | unchanged                                                                                 | –                                                        |
| Ridges write no depth                                                                                                                             | smaller: 3 px, level 12                                                                   | –                                                        |
| Heads and ridges use `Less` instead of `LessEqual`                                                                                                | unchanged                                                                                 | worse: z-fighting, level 26 even in plain redraws        |
| Hand and pedal cages hidden                                                                                                                       | (can't run: Study waits for Rolling's plan)                                               | **bar-20 line gone**; a new one, 18 px level 8 at bar 40 |

### 3. Where it stands

**Study: the cause is not found.**

- **What the experiments show:**
  - the ridges' stencil mask (`NoteMask`, order 0.5) is necessary for the difference, but its coverage is the same in both frames;
  - what differs is the ridge's own colour at its edge column;
  - depth plays a part.
- **My reading, not proven:** the edge pixel is where the ridge's translucent top meets its opaque side. Both faces write depth and pass `LessEqual`, so whether that pixel gets one blend or two is a depth tie. On this GPU the tie seems to resolve differently depending on the depth-stencil buffer's state, which the stencil-writing mask pass before it changes. The whole-song and culled frames run the mask over different instance sets, discards included. Software WebGL draws the view exactly.
- **Ruled out:**
  - invisible far notes: the head and ridge shaders already discard past the haze;
  - the mask's coverage;
  - stale data on the first draw after a refill;
  - a strict depth test.

**Classic: a different cause, also not found.**

- **Tied to the cages,** not to the ridge edge: hiding the hand and pedal cages removes the bar-20 line.
- **Level 1 along a horizontal line at the far end** looks like blending rounding at a cage border or bar line after the cage window's refill. That's the family of milestone 11's documented refill effect, here just over the pixel cap.

**Both cases share one pattern.** Taking away the stencil pass, as no masks or no cages do, moves the difference to bar 40 (levels 8–9) rather than removing it. On this GPU, depth ties between note faces at the far end resolve with the state of the depth-stencil buffer, which the two frames build differently. A real fix probably has to remove the ties themselves, for example:

- the ridge's top and sides not writing depth at the same pixels: the top translucent without depth write, drawn after the opaque sides;
- or a small polygon offset between top and sides, so there is never an equal-depth second fragment.

Both are rendering changes to note blocks, so each needs the full pixel review.

### 4. Proposed next steps (your call)

1. **Another time box** (half a day) for the Study case, trying the two tie-removing changes above on the ridge only, with full validation if one works.
2. **Classic:**
   - **Its own look:** a frame dump of the cage border at bar 20 with and without culling, layer by layer, starting with the pedal cage, then the left and right hands.
   - **Or a fixed cap:** accept it as part of the refill effect, with a cap that has room for 51 px.
   - Not done, since you said not to raise the cap.
3. **Or keep both as known issues** (fixme, roadmap) until the tuning pass touches note blocks anyway.

### Checks

- **No code changed.** The experiments were reverted, and the working tree is clean apart from this report and its images.
- `npm run check` wasn't needed for a report-only commit. The fast loop and the validation weren't run: there's no fix to validate.
- **Not pushed.**

### Review checklist

- [ ] The images in `docs/reports/fix-gpu-square-heads/`.
- [ ] The experiment table, and the reading in §3.
- [ ] Next steps 1–3.
