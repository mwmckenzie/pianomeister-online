# fix(m18): late-count test waits for the song before setting the loop

## 2027-01-01

### What was wrong

`e2e/takes.spec.ts`, "what an earlier visit left uncounted waits while a song plays" (added in #85), set its loop right after opening the page. When the song came in later than that, no loop was set: the song played on, and the test waited for a second time through until its 30 s limit. It failed once, in milestone 20's full affected run (473 of 474).

### What changed

- The test waits until the player has the song's 64 bars before it sets the loop. That is the state the loop needs: until then the player counts 0 bars and allows bar 1 only.
- No app code. The app's side of it, loop bars set before the song has loaded aren't kept, is #86.
- The other tests in that file wait for the keyboard first, which connects only once the song is in.

### Checks

All on a production build of `main` with this change, in CI mode (`CI=1`, muted), without retries.

| Run                                                  | Passed   | Slowest |
| ---------------------------------------------------- | -------- | ------- |
| Song held back 4 s, the test as it was               | 0 of 1   |         |
| Song held back 4 s, the test now                     | 1 of 1   |         |
| 20 times                                             | 20 of 20 | 12.5 s  |
| 20 times, CPU slowed 8×                              | 4 of 20  | limit   |
| 20 times, CPU slowed 8×, limit 120 s instead of 30 s | 20 of 20 | 28.6 s  |

At 8× the 16 failures all ran into the test's 30 s limit, at different steps: it opens the app twice and plays three times through a bar. With a longer limit none failed.

### Decided by Matt

- **The 30 s limit stays.** The slowed runs check for timing races, and this one's is fixed: the held-back song shows it, and it passes 20 of 20 at normal speed with room to spare. At 8× it only runs long.
