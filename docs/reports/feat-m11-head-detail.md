# Milestone 11 Phase 1b report: cheaper note heads

## Round 0: plan (2026-11-26)

**Status: plan written, with screenshots and Floor numbers. Nothing built.** Nothing pushed.

### Done

- First commit: the "Full validation: next round" note in `docs/performance.md`, and the reviewer's hand checks of Phase 1a (hidden-tab playlist in plain Chrome, pixel-ratio change while paused) in `docs/reports/feat-m11-perf-cull.md`. The note was first committed on a local `main`; I moved it to this branch and reset `main` to `origin/main` (it was never pushed).
- `docs/milestones/m11-phase1b-plan.md`, with 8 comparison sheets in `docs/milestones/m11-phase1b/`.
- How: a throwaway build switch in `HeadLayer` (segments, a shader bevel on a box, a near/far split, shared vertices, no down faces), a throwaway screenshot spec, and the Floor smoke per build. None of it is committed; the source is back as it was.

### Decisions not in the instructions

- Two ideas outside a, b and c were measured and dropped: shared vertices (pixel-identical, no faster) and leaving out the down-facing triangles (not invisible).
- A worst-case view was added to the screenshots you asked for: pixel ratio 2 and the closest camera, where the difference between options is largest.
- The "next round" validation change is noted, not applied: it is step 1 of the build.

### Results

- Floor, Canon (mean ms, same session): today 122 → (a) 2 segments 63–65, 1 segment 48–49, (c) 43–44. Dense: 502–505 → 230–234 / 130–137 / 81–97.
- (b) in every form is slower than (a) at 2 segments, or saves little.
- Visual: (a) 2 segments can't be told from today, even in the worst case; (c) shows square corners near the hit line there.
- Two sessions ran 7 % apart; the plan compares within sessions, and says where it doesn't.
- No tests were run beyond the engine unit tests on the prototype (133 passed) and `npm run check` before committing. Fast loop not run: nothing to ship yet.

### Recommendation

(a) at 2 segments. Floor target (33 ms) still missed: about 40 ms of a Canon frame isn't heads.

**Review**

- [ ] Look at the screenshots (near and far, Study and Classic, and the worst case).
- [ ] Answer the plan's three questions, or take the defaults.

## Round 1: heads at 2 segments, full validation (2026-11-26)

**Status: built; the fast loop and the full validation pass, apart from two flaky GPU frame-equality e2e tests (one of them shown to fail more often without this change).** Nothing pushed; no pull request.

### Done

- **Heads:** 2 bevel segments, 300 triangles a head instead of 972, at every quality level (`HeadLayer`). `buildBevelTemplate` takes the segment count; the keys keep 4. Ridges stay square.
- **Validation change** ("next round"): software WebGL measures its noise with 1 redraw (`SOFTWARE_REDRAWS`), its long cases are back to a 15-minute limit; the GPU keeps 20. `docs/performance.md` now records it as applied.
- **Roadmap:** 1 segment and the shader-bevel box are noted as candidates for Phase 3's Lite and Minimal levels; no settings.
- **Tests:** template sizes (972 / 300 / 108 / 12), one cached template per segment count, the 2-segment offsets on the quarter circle; a new `HeadLayer.spec.ts` (300 rounded, 12 square, back to 300; ridges square). Breaking it (heads back to 4) fails 2 of the 3 head tests.
- Plan defaults taken: one head shape at every level; the rest of the Floor gap waits for a later phase.

### Results

**Floor** (smoke, no GPU, 1280 × 720, CPU 4×), before and after interleaved, mean ms:

| Run       | Canon      | dense        | idle       | Canon triangles |
| --------- | ---------- | ------------ | ---------- | --------------- |
| Before    | 117, 116   | 500, 506     | 114, 114   | 278 k           |
| **After** | **63, 64** | **230, 227** | **58, 58** | 100 k           |

Canon 1.8× faster, dense 2.2×. The 33 ms target is still missed: about 40 ms of a frame isn't heads.

**Fast loop** (2.0 min): engine unit tests 139; pixels 7 of 7; exact case exact; smoke ran. Engine CPU median, ms: strong 0.6 / 0.6 / 0.4 (Canon / dense / idle), weak-cpu 3.1 / 3.0 / 1.9.

**Full validation:**

| Step                                            | Result                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                 | passes, 980 unit tests                                                                                        |
| `npm run test:e2e:affected` (chromium + polish) | 69 passed, 2 failed (below), 2.7 min                                                                          |
| Long pixel cases, GPU                           | 15 of 15, 1.5 min                                                                                             |
| Long pixel cases, software WebGL                | 9 of 9, every case 0 px; **6.1 min** (Phase 1a: 2.6 h). The redraw change works.                              |
| Floor                                           | the runs above, on the final code                                                                             |
| Standard suite, strong                          | 84 cells at the screen's rate (120 Hz this session), worst dropped 0.5 %, no long tasks; engine median 0.5 ms |
| Standard suite, weak-cpu                        | 84 cells at the screen's rate, worst dropped 5.3 % (crossfade cells); engine median 2.5 ms (max 3.1)          |

- **Weak-cpu against Phase 1a:** engine CPU 21 % higher (strong: 14 % lower), dropped frames up only in the crossfade cells (1.4–2.2 → 3.7–5.3 %). The two sessions ran at 105 and 120 Hz. **Same session, old heads against new, three interleaved weak-cpu smoke runs:** old 2.6–3.8 ms, new 2.5–2.9 ms. So it's the session, not the change.
- **E2e failures:** `@player what rest leaves on screen is what a later frame would show` (frame equality on the GPU) failed once and passed 13 times after. `@looks note names on and off` (`visualPolish`) fails now and then: 1 in 10 with the new heads, **6 in 20 with the old heads**. Both compare GPU frames for byte equality. They're existing flakes, not caused by this change, and not fixed here.

### Known issues

- The flaky `note names on and off` test (above); worth a look in its own change.
- The Floor target, about 40 ms not from heads.

**Review**

- [x] The heads at High, Off and on a tablet-sized screen. Checked by the reviewer: High, Off and 1280 × 800 at pixel ratio 2 look the same as before.
- [x] Whether to push and open the pull request: yes.

After round 1: the roadmap got the "Global playfield settings, Stages and Set for all Looks" item and the two flaky frame-equality tests under "E2e follow-ups".
