# fix(m14): "Play before the samples are ready" waits only for what Play needs

## Round 1 (2026-12-18)

**What happened:** on #71's commit `8bad832`, "@player Play before the samples are ready waits for them, then plays from where it is" (`e2e/player.spec.ts`) failed on both tries in shard 2 of E2E run 50258127506, attempt 1.

**From the CI log, both tries were timeouts, not failed checks:**

- **First try:** `sample-status` reached `loaded` at about 30 s. The next check (`transport-state` is `playing`) then had no time left: "Test timeout of 30000ms exceeded", with no value received.
- **Retry:** the 30 s ran out while `sample-status` was waiting for `loaded`. The values it saw, `loading 28/29` then `Basic piano`, are the normal two-pass path (m14, brief decision 141). The first pass finished all 29 samples, and the full piano's ~230 were still loading.

**No sample went missing.** `Basic piano` means the first pass is complete and playable (`samplesReady`), not that something was lost. A sample that fails twice in either pass is already handled in `TwoPassPiano`: the neighbouring samples cover its keys.

**Why it was slow:** the wait-to-play starts on `playback.ready`, the first pass. The test also waited for `loaded`, the full piano, which no assertion needs. That wait came in with m11 Phase 1c (#39). It became the full piano's ~230 samples in m14 (#63), so this is `fix(m14)`. Recent CI times when it passed: 19.5, 21.7 and 26.0 s, against the 30 s limit.

**Change (test only):** after the samples are released, the test waits for `playing` (up to 20 s), then checks that `sample-status` has left `loading`. Everything else is unchanged: cancelling by pressing again, Esc and seek; playing by itself from bar 2. No `test.slow()`.

**Checks:**

- Locally, `CI=1 PW_CPU_THROTTLE=8`, `--repeat-each=5 --retries=0`: 5 of 5 passed, 6.9–8.6 s each (was 19.5–26 s on CI).
- Deliberately broken (the auto-play call in `PlayerView`'s ready handler removed): the test fails at the `playing` check, `Received: "stopped"`. Restored afterwards.
- `npm run check`: passes, 1,751 unit tests. Lint: 0 errors, 31 warnings, the same 31 as main.
- **CI time:** 3.3 s on this PR's E2E run 50320308363, first try (was 19.5–26 s passing, 30 s+ when it failed). The whole run is green.

**Review checklist:**

- [ ] The CI log reading above matches what you see in run 50258127506.
- [ ] The test's new time on this PR's E2E run is well under 30 s.
