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
