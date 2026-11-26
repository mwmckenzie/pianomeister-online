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
