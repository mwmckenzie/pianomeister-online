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
- **First fix, replaced:** no upper limit. Matt asked for it back: counting the output latency twice moves every press by the same 40–50 ms, and only a limit on the offset shows that.
- **Fix:** each fake press carries its own timestamp, 30 ms after its note was at the speakers. The test works that moment out by itself, from the click's audio time and the browser's output timestamp. When the press is really sent no longer matters, and the retry for uneven presses is gone.
- **The limit:** the offset must be 30 ms **within ±5 ms**. The mapping needs no more: every logged run read exactly 30, with a spread of 0, at CPU 4× and 8× too. ±15 ms would also catch a double count of this PC's 40 ms, but not one of 15 ms or less.
- **Shown to fail:** with the latency subtracted a second time in the app, the offset read −10 ms and the test failed.

## Checks

In CI mode, with `--retries=0` and two workers:

| Test                       | Runs    | Passed |
| -------------------------- | ------- | ------ |
| The top band, all 16 cases | 20 each | 320    |
| Calibration                | 20      | 20     |
| Calibration at CPU 4×      | 30      | 30     |
| Calibration at CPU 8×      | 6       | 6      |

- `npm run check`: passed, 1,742 unit tests.
- `test:e2e:affected`: 120 of 120.

## Two other flaky tests, seen in this PR's first CI run

Both passed on their retry. This PR doesn't touch them, and neither has been looked into yet:

- `cages.spec.ts:112`, "Rolling: its cages fade in when the plan arrives": no frame was caught part of the way through the fade.
- `starterLibrary.spec.ts:106`, "a bookmark on a replaced song with other bars says so until checked": after a reload, the bookmark still asked to be checked.
