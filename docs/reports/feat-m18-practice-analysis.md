# Milestone 18: Practice analysis

## Round 1: the plan and mockups (2026-12-17)

**Done:** the plan, `docs/milestones/m18-plan.md`, with the formulas and thresholds, the answers to the five plan questions, and mockups in `docs/design/m18/`. **Seven decisions, A to G, are for Matt.** No app code has changed.

### What was measured

- **The data:** the second backup, which contains the first. Seven takes, one song, one afternoon and evening. 51 times through bars 1–4: 24 kept, 22 below the minimum, 5 without a match.
- **How:** scratch scripts that read the takes with the app's own code (song import, bar map, take format). Neither the backups nor the scripts are in the repo. The pictures do show figures from the takes.
- **The library:** the 45 bundled songs, for window sizes, loudness and pedal marks.

### My choices, beyond the spec

- **An offset of 50 ms for all takes,** where the app stored 0 or 104. It's the last and steadiest calibration.
- **Medians and the middle half** instead of averages, so that one wild note doesn't move a figure.
- **"Loudness", "Hands together" and "Chords"** as names on the page, for dynamics, hand sync and chord evenness.
- **The last 40 loops as dots.** With 199 loops they ran together into solid columns.
- **The other hand's presses** aren't counted as extra notes.

### What the mockups don't show

- **Real playing over weeks:** there is one day of it. Those views use simulated data, with a label in the picture.
- **A real full-song phrase:** none reached 50%.
- **Both hands practised on purpose:** Hands together and Chords use the left hand Matt played while You play was on Right.
- **In Stats with your practice,** the "kept loops only" rule (decision E) was applied by hand, by leaving out the 100% loops.
- **Details the build gets from shared parts:** "Show as table" on each chart, tooltips, reset buttons on the two new settings, the way into the page from the song's details, Library, Stats and the player's menu.
- **A tablet, and a phone held sideways.** They come with the build in round 4.

### Found along the way

- **Home after importing a backup in a new browser** says "Nothing played yet" next to "10 min this week". It comes from before this milestone: the backup doesn't hold the last opened song. Proposed for the roadmap.

### Checks

Only documents and pictures changed, so `npm run check`, the build and the e2e tests weren't run. The mockups were looked at one by one; the blue and orange pass the check for colour-blind readers.

### Left for the close-out

The roadmap: this milestone's history row, milestones 19 and 20, free play as its own item, and the Home finding above if Matt agrees.

### For Matt to review

- [ ] Decisions A to G at the top of the plan.
- [ ] Do the findings fit what you know: bars 3 and 4 least steady, slower at bar 3's ornament, the B in bar 1 held too long?
- [ ] The passage page: can you read the dots, and are the first three views the right ones?
- [ ] Release: hollow dots for "early, but the pedal held it".
- [ ] Home and Stats, today against new.
- [ ] The wording in the MIDI tab and the song info line.

## Round 1: approved (2026-12-17)

Decisions A to G are approved; F with a change: a bookmark's own name in brackets, shortened when long. The spec, the plan and brief decisions 75 and 142 say so. The Home finding is on the roadmap. Matt doesn't remember his playing well enough to confirm the findings, so round 6 on the Gram checks them.

## Round 2: what is recorded (2026-12-17)

**Done:** the two settings, calibration first, matching, and keeping or discarding each time through a loop. The analysis page comes in round 4, so most of this isn't visible yet.

### What changed

- **Settings → MIDI → Playing along:** "I'm practising" and "Silence the hands I play" replace You play. A stored You play carries over: Right becomes Right and silenced, None becomes Both and not silenced (settings v17).
- **Calibration first:** nothing is recorded until the picked keyboard is calibrated. The MIDI tab says so, with a Calibrate button, and so does the song info line.
- **Matching:** a quarter of the meter's beat either way, at least 100 ms, never reaching the next note of the same pitch. Notes of the other hand aren't extra notes.
- **Keeping:** each time through the loop, or each 4-bar phrase without one, is judged on its own. "Keep a loop from" sets the minimum, 50% by default.
- **The developer switch:** on the debug page (`#/debug`, Takes): "Keep every loop".
- **Backups** are format 1.9; older ones still import.

### Checked on your takes

The new code was run on the seven takes of the second backup, at 50 ms as in round 1:

- **The same result as round 1:** 24 loops kept, 22 only noted. In the three full-song takes, 7 phrases are only noted.
- **Trimming changes nothing:** in every kept loop the notes match exactly as they did in the whole take.
- **Size:** the three long takes go from 8.9 to 4.8 KB. Judging one takes up to 3 ms.

### The build against the mockup

![The MIDI tab](../design/m18/r2-midi-tab.jpg)

Compared by eye, in the same state. Differences:

- **"Keep a loop from"** has its slider on a line of its own, like every slider in the settings.
- **The Calibrate button** is at the right, like the other buttons there.
- **Reset buttons** on the new settings, which the mockup left out.
- **The hints** are worded a little differently.
- **The song info line,** with a hand silenced and no calibration, reads "Right hand silenced · calibrate to record". The longer version was cut off on an upright phone.

![Phone, tablet and desktop](../design/m18/r2-sizes.jpg)

![A phone on its side](../design/m18/r2-phone-sideways.jpg)

### Choices that weren't in the instructions

- **Calibration belongs to one keyboard.** Picking another one asks for its own. A calibration from milestone 17 counts for the keyboard picked now, **so the Gram won't ask again.** Calibrate once more there anyway, if the offset isn't 50 ms.
- **Resetting the input offset to 0** (also through "Reset all MIDI settings") means calibrating again. Otherwise recording would go on with a wrong offset.
- **Going back in the song starts a new time through;** skipping ahead doesn't.
- **6/4 counts as a compound meter** (Liebestraum No. 3), so its beat is the dotted half.
- **A song's details count only takes with playing in them,** not those with nothing but loops below the minimum.
- **The two optional effects** (right and wrong keys) keep their fixed ±200 ms, so in rare cases they can disagree with the analysis.

### Not done yet

- **The window has no setting of its own yet.** It comes in round 3 under "Advanced", together with the limits of the measures.

### Checks

- `npm run check`: passes, 1,795 unit tests. New ones cover windows by meter and tempo, the next note of the same pitch, the other hand's notes, each time through judged alone, a loop cut short, notes just before a wrap, phrases with a pickup, the pedal, the developer switch, and the settings migration.
- `npm run test:e2e:affected`: 351 of 351 (chromium and polish). Rewritten or new: the two settings with an unplug mid-song, nothing recorded before calibrating, and a loop below the minimum only noted.
- **Long stretches:** practice is saved at each loop wrap, also while the song plays. Judging the whole take each time took 93 ms after 30 minutes of a 1-bar loop in the Fantaisie-Impromptu on this PC, over the 50 ms budget. Now only what's new is judged: 2 ms, at most 5. A unit test checks that the result is the same as judging it all at the end.
- **Not checked:** a real keyboard, and frame times (nothing new runs per frame).

### For Matt to review

- [ ] The MIDI tab's wording, and the song info line.
- [ ] Calibration tied to one keyboard, and asked for again after a reset.
- [ ] Optional, on the Gram: practise a loop, then look at the song's details: "1 take recorded". With fewer than half the notes played it isn't counted.

## Round 2: approved (2026-12-17)

Approved, with the four choices: calibration per keyboard, a reset means calibrating again, going back starts a new time through, and the shorter song info line. One change, below: the key effects match as the analysis does. For round 6: the Gram's calibration belongs to the LAN preview's address, so the live site will ask for its own.

## Round 3: the measures (2026-12-17)

**Done:** the key effects' matching, and every measure, worked out in a worker and kept in a cache. They show as plain tables on the debug page only; the analysis page is round 4.

### The key effects match as the analysis does

- **The same code now works out the windows** for both: a quarter of the meter's beat, at least 100 ms, never reaching the next note of the same pitch. The other hand's notes are set aside.
- **It isn't costly:** a press takes 0.04 ms on the largest bundled song (3,050 notes), at most 1 ms.
- **Tested against each other:** 20 made-up practice stretches with loops, a tempo change and a jump back. With each note pressed once, the verdicts are exactly what the analysis finds.
- **One difference can't be avoided: the same note pressed twice.** The first press brightens, as the app can't know a second one is coming. The analysis then takes the press nearer to the note, which may be the second. The note counts as played either way. Making them agree would mean brightening only once the note's window has closed, up to a quarter beat too late to be of use.

### The measures

- **All seven,** per note, per bar and hand, per loop, and per session or period: attack, release, tempo, pedal, loudness, hands together, chords. The formulas are the plan's.
- **Too little playing gives no figure:** 3 presses for a note, 3 loops for a bar, session or period.
- **Passages** have one definition, ready for Home and Stats in round 5: song, bars and hands.
- **Settings → MIDI → Advanced,** closed by default: the matching window and the three limits for a release in time.

![Advanced](../design/m18/r3-advanced.jpg)

### Checked on your takes

The app's own code on the second backup's takes, at 50 ms, gives the round 1 figures:

| Bars 1–4, right hand | Round 1         | Now                 |
| -------------------- | --------------- | ------------------- |
| Attack spread, 60%   | ±63 ms          | ±62.7 ms            |
| Attack spread, 75%   | ±35 ms          | ±34.6 ms            |
| Bar 1                | 17 ms late, ±56 | 16.8 ms late, ±55.8 |
| Bar 2                | 9 ms early, ±52 | 9.2 ms early, ±52.0 |
| Bar 3                | 8 ms early, ±69 | 7.6 ms early, ±68.5 |
| Bar 4                | 45 ms late, ±72 | 45.4 ms late, ±72.1 |

![The debug view with your takes](../design/m18/r3-debug.jpg)

- **New, from the tempo measure:** at 60% your tempo drops by about 4% from the first half of a loop to the second; at 75% by less than 1%.
- **Every early release was with the pedal down** (171 of 171), so all of them will get the hollow dot.

### Choices that weren't in the instructions

- **The cache keeps raw offsets, not figures.** A changed release limit shows at once. A changed matching window works everything out again.
- **A changed matching window doesn't bring back loops.** Those below the minimum are gone; only with the developer switch can they be judged again.
- **The analysis uses the song's hands as they are now,** not as they were when you played. Correct a hand, and earlier takes follow.
- **A tempo needs at least two beats of playing.** Without that, a few quick notes of an ornament gave one loop a drift of −42%.
- **Practice without a keyboard, with one hand on solo,** counts as practising the other hand, since that one is silent. That follows your rule to the letter. If you use solo to play along with that same hand, it's the wrong way round: tell me if so.

### Checks

- `npm run check`: passes, 1,838 unit tests. The spec's list is covered with made-up players: steady but late, a gradual slowdown, releases in time, early and held over, a repeated note, hands together with its sign, chords, loudness, loops without a match or below the minimum, only the hands practised, passages, and the cache with a new version and a changed hand.
- `npm run test:e2e:affected`: 352 of 352 (chromium and polish), with a new one (`@analysis`) for the measures and the cache.
- **Time:** analysing your four loop takes takes 7 ms, in the worker.
- **For round 4:** turning 1,000 loops into figures takes about 200 ms on this PC. The debug page does that on the main thread; the analysis page has to do it in the worker too.
- **Not checked:** a real keyboard, and frame times (nothing new runs per frame).
- **CI:** green, with one test that needed a retry: "@hands methods, parameters, compare and reset" (`reviewHands.spec.ts`). After Enter on a note it still said "No flips". That page isn't touched by this branch, and nothing is saved there before Save, so nothing was lost: most likely the note button was drawn again while hands were being worked out, and the key press went nowhere. It's this test's first retry since the rule began (17 December), so it isn't in quarantine. Run 20 times locally at CPU 6×, it never failed that way.

### For Matt to review

- [ ] The solo question above.
- [ ] The Advanced settings' wording.
- [ ] Optional: `#/debug`, choose a song you've practised since round 2, then "Analyse this song's takes".
