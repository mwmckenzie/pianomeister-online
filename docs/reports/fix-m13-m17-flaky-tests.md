# Two flaky tests (2026-12-16)

Both fixes are in the tests; the app is unchanged.

## The top band on a phone held sideways (milestone 13)

`e2e/touch.spec.ts`, "the top band holds" and "the transport and the faded tools in the top band". In CI it had failed and passed on its retry at 640, 700 and 720 px wide.

- **Cause:** the 4/4 cases load Canon at a desktop size, then shrink the page to the phone's, and measured at once. Sometimes the player still had its desktop layout: Stop's bottom at y 230 instead of at most 76.
- **Reproduced** before the fix, in CI mode without retries: 10 of 40 runs of the 4/4 cases failed, all at y 230.
- **Fix:** `resizeTo` waits on two states: the player has the new form factor's layout, and the engine's protected zone is inside the new screen. Before the resize the zone is 1280 × 800, so the wait can't pass too early.

## Calibration's timing limit (milestone 17)

`e2e/takes.spec.ts`, "calibration runs on the highway and sets the input offset". It failed once in CI, then passed on its retry: 125 ms, where the test allowed up to 120.

- **Cause:** the test presses the key 30 ms after it sees a note land. A slow runner adds its own delay, so the offset measured the runner too.
- **Fix:** no upper limit. The test now checks that the offset is the middle of the presses the chart shows, without the one left out, and that every press counted came late, as the test makes them.
- **What it no longer catches:** an offset that is too large for every press alike. The unit tests of `heardAt` and `calibrate` cover the timing itself.

## Checks

In CI mode, with `--retries=0` and two workers:

| Test                       | Runs    | Passed |
| -------------------------- | ------- | ------ |
| The top band, all 16 cases | 20 each | 320    |
| Calibration                | 20      | 20     |
| Calibration at CPU 4×      | 6       | 6      |

- `npm run check`: passed, 1,742 unit tests.
- `test:e2e:affected`: 120 of 120.

## For Matt to review

- [ ] The calibration test without an upper limit.
