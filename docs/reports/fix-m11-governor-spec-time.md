# Report: `fix/m11-governor-spec-time` (fix(m11): the governor's noisy-series test over Vitest's 5 s on a runner)

From main at `e040e8e`. Test-only.

## Round 1 (2026-12-12)

### The problem

`src/core/quality/governor.spec.ts`, "never flaps on noisy series: at most one change per song" (milestone 11 Phase 3b), took 5.6 s on a CI runner against Vitest's 5 s default, and failed `check` on #55.

- It runs 20 trials of 6 songs: about 230,000 frames, and each frame takes the p90 of a 3 s window (about 180 intervals).
- Locally it took 2.1 s; runners are about 2.7× slower.

### The fix: a smaller noisy series, checking the same thing

Measured with the same generator and seed (`mulberry32(7)`), locally:

| Trials      | Time       | Songs | Steps down | Steps up | Most changes in one song |
| ----------- | ---------- | ----- | ---------- | -------- | ------------------------ |
| 20 (before) | 2,098 ms   | 120   | 50         | 12       | 1                        |
| 10          | 1,016 ms   | 60    | 27         | 8        | 1                        |
| **5 (now)** | **490 ms** | 30    | 14         | 4        | 1                        |
| 4           | 385 ms     | 24    | 11         | 3        | 1                        |

- **5 trials** still make the governor step both ways many times (14 down, 4 up), with the same songs, phrases, stutters, pauses, loops and seams.
- About 1.3 s expected on a runner.
- A comment in the test says why it's 5.

**Can it still fail?**

- With the once-per-play guard removed from the governor (not committed: `due` without `state.downsThisPlay === 0`), the 5-trial test fails ("never flaps on noisy series"), and so does "steps down at most once per play".
- Restored, all 10 pass.

No set timeout was needed.

### Checks

- `npm run check`: passes, 1326 unit tests; lint has the 4 old warnings.
- The PR's checks (#56, `01c79a1`): all pass. check 1 min 44 s, counters, bench, E2E shards 1–4 (4.7–8.2 min), report.

### Docs

- The roadmap's history gets this PR's row.
