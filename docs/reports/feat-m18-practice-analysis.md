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
