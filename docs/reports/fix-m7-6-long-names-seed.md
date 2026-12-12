# Report: `fix/m7-6-long-names-seed` (fix(m7.6): a seeded last opened entry replaced by the player's own write)

From main at `e040e8e`. Test-only.

## Round 1 (2026-12-12)

### The failure

`e2e/longNames.spec.ts:112` ("HUD line (sidebar open)… at 1280×720", milestone 7.6) failed on #55, and on its retry too:

- after `seedPractice` reloaded the page, `hud-bookmark` never appeared;
- the page showed the default song (Minuet in G, "Full song", profile "Me") instead of the seeded Canon bookmark.

### The cause, from the CI trace and a local reproduction

- **The player stores what it opened without waiting:** `PlayerView.vue`, `void library.setLastOpened(songId, bookmarkId)`, right after the song is on the highway.
- **The test seeds as soon as the HUD shows the song.** Locally the app's write comes about 300 ms after the HUD (2.4 s → 2.7 s in one run).
- **On the runner, the app's write landed after the seed** and replaced the seeded `lastOpened:default` (`{canon, long}`) with `{minuet, null}`.
  - Caught locally in one diagnostic run: right after the reload, the row read `{"songId": minuet, "bookmarkId": null}`.
  - The CI trace shows why the runner leaves room for it: its reload took 2 s to start (the first page's unload on a slow main thread), so the first page's pending write still landed.
- **A first idea, ruled out:** I suspected the seeded second profile ("anna") at first. "Me" is created only when the profiles table is empty, so a seed landing first could leave it out. But the CI page showed "Profile: Me", so that wasn't this failure, and I dropped that change.

### The fix (test-only, `e2e/support.ts`)

- **What:** `seedPractice` waits, before writing, until the app's own `lastOpened:` row exists, whenever the seed contains a `lastOpened:` row. That's the first of your two options, "wait for the app's write before seeding".
- **Why not "seed before the first load":** the database only exists at its current version once the app has opened it, so a seed can't come first.
- **Where:** in the shared helper, so all ten tests that seed a last opened entry get it, not just `longNames`. They're in `longNames`, `loopEditor`, `loopJump`, `nowPlaying`, `profiles`, `welcome`, `practiceHistory.ts` (used by `stats`) and `visual-review`.

### Shown failing before the fix and passing after

**The unchanged test, `CI=1 PW_CPU_THROTTLE=8`, 3 runs each:**

- without the fix: **passes 3 of 3**;
- with it: passes 3 of 3.

The throttle doesn't reproduce the runner's order. The test's seed runs in the same page and slows down with it, and the reload starts at once locally, so the app's write never lands in between.

**So the runner's order was made certain** with a stand-in test (not committed):

- an init script holds the app's first `lastOpened` write: its transaction writes a harmless row instead;
- the held write is put right after the seed's own row, in the seed's transaction (the runner's end state), or after 5 s if no seed comes first;
- the test seeds once the app has tried its write.

| Stand-in, `CI=1 PW_CPU_THROTTLE=8` | Result                                              |
| ---------------------------------- | --------------------------------------------------- |
| without the fix                    | **fails 3 of 3** ("element(s) not found", as on CI) |
| with the fix                       | passes 3 of 3                                       |

### Checks

- The 7 specs that seed a last opened entry or use `practiceHistory` (`longNames`, `loopEditor`, `loopJump`, `nowPlaying`, `profiles`, `welcome`, `stats`), `CI=1`: **44 passed**.
- `npm run check`: passes, 1326 unit tests; lint has the 4 old warnings.
- The PR's checks (#57, `16efe96`): counters, bench, E2E shards 1–4 (4.4–6.0 min) and report pass. **check fails** on the governor test timeout (5.2 s against 5 s): the bug #56 fixes, not on this branch yet. It clears once #56 is merged and this branch rebased.
- After merging `origin/main` (with #56) into the branch (`6f8f2fe`): **all checks pass**. check 2 min 15 s, counters, bench, E2E shards 1–4 (4.7–5.7 min), report. The history table keeps #56's row (2026-12-12), then this PR's.

### Docs

- The roadmap's history gets this PR's row.
