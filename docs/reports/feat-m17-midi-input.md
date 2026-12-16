# Milestone 17: MIDI input

## Round 1: the plan (2026-12-15, approved)

**Done:** the plan, `docs/milestones/m17-plan.md`, with mockups in `docs/design/m17/` and answers to the plan questions. No app code has changed.

The first session crashed about a minute into this round. The only file at risk was the uncommitted spec, which is now committed. The research was redone.

### What changed

- `docs/milestones/m17.md`: Matt's keyboard (Kawai NV10S, local echo off by default), and round 4's steps on the LG Gram over the LAN preview.
- `docs/milestones/m17-plan.md`, `docs/design/m17/` and this report: new.

### Findings

- **Timing:** `getOutputTimestamp()` already includes the output latency. Subtracting it again would shift every note by about 40 ms.
- **The border:** bloom washes it out on lit keys on five looks. Drawn over the finished frame, it reads on all 14.
- **About shows only the version,** so round 4 couldn't tell which build the Gram runs. The plan adds the commit.

### Decisions not in the instructions

- "Done when" now says the checks run on the Gram, not on Matt's PC.
- The mockups were built in a scratch copy of the app, not on this branch.

### Checks

- `npm run check`, the build and the e2e tests weren't run on this branch: only documents and images changed. The scratch copy type-checked and built.
- The screenshots are from desktop Chromium; the phone and tablet ones are emulated.

### Not checked yet

- Anything with a real MIDI device, and Web MIDI on the Gram with the flag.
- The border on software WebGL, and its cost per frame.
- Timing figures on any machine but this PC.

### For Matt to review

- [ ] Decisions A to G at the top of the plan.
- [ ] The border on every look (`looks-cyan.jpg`) and on a phone.
- [ ] You play on desktop, tablet and phone.
- [ ] The MIDI tab's sections and wording.
- [ ] Round 4's steps in the spec.

## Round 2: plumbing and seeing (2026-12-15)

**Done:** a MIDI keyboard can be picked, tested and unplugged, and the keys pressed on it light and go down on the 3D keyboard. Everything here was tested with a fake port: **no real MIDI device has been used yet** (round 4).

### What changed

- **The adapter** (`src/io/midi/`): device list, hot-plug, the picked device remembered by manufacturer and name. Everything held is released on unplug.
- **Reading input** (`src/core/input/`, pure): the message parser, the input settings, the echo's pedal.
- **On the bus:** `inputNoteOn`, `inputNoteOff`, `inputPedal`, each with the message's own timestamp. The 3D keyboard and local echo listen.
- **Permission:** asked for when the MIDI tab opens, never at start and never with sysex. At start the remembered device opens by itself only where the browser says it's already allowed.
- **The lit border** (`src/engine/InputBorders.ts`): in the overlay pass, after a depth-only pass of the keys. It shares the keys' matrices, so it goes down with the key.
- **Its colour:** a look setting, "Keys you press (MIDI)", under Look → Effects → Keys. Cyan on all 14 built-in looks.
- **Local echo:** the piano has one more instrument, with its own path to the master volume. Seeks, hand mutes and crossfades don't touch it.
- **Settings → MIDI:** the device, the test panel (in the border's colour), the sound question, echo, octave shift, softest note, channel.
- **Settings → About:** the commit built.
- **The take's packed format** (`src/core/play/`): written and measured now, used in round 3.

### The take's size, measured

|                                                      | Target      | Measured    |
| ---------------------------------------------------- | ----------- | ----------- |
| Per note                                             | about 7 B   | **5.93 B**  |
| Per pedal change                                     | about 4 B   | **3.00 B**  |
| A dense 5 minutes (3,600 notes, 1,200 pedal changes) | about 30 KB | **24.9 KB** |

- **Synthetic data:** 12 notes/s, held 0.1 to 0.7 s. The NV10S may send more pedal changes than that if its pedal reports half positions; round 4 shows it.
- **Lossless:** times are in units of 0.1 ms. Chrome's timestamps fall exactly on that grid, checked on this PC. A test packs and unpacks the dense take and compares every value.
- This is the raw input only. The context adds a little per take.

### Two icons for You play

![Two icons](../design/m17/you-play-icons.png)

The app's set has no hand, so both are drawn in its style. **A, the open hand, is my pick:** it reads at 20 px, and B needs a second look.

### Against the mockups

- **The border:** [the same sheets](../design/m17/looks-cyan.jpg) drawn again by the build, on the GPU. On the 14 looks no pixel differs by more than 23 of 255; on the quality levels 6 of 1.5 million differ by up to 26. That is JPEG noise.
- **Software WebGL:** reads at all five levels on Classic and Crystal.
- **The MIDI tab:**

![The MIDI tab](../design/m17/r2-midi-tab.jpg)

Differences from the mockup:

- Pressed keys are in the border's colour, as you asked.
- Timing is missing until round 3, and so is "On the keyboard" (key effects, the two optional effects).
- The resets and the footer come from the shared components.
- The Sound note is worded for both answers. "Pedal down" is white, not blue.
- The echo label is now "Play my notes in the app". The mockup's label pushed the checkbox to a second line on a phone (the picture shows it before that change).

### Decisions not in the instructions

- **The sound question is in the MIDI tab,** under the device, not a pop-up.
- **A key pressed before any click on the page makes no sound** with echo on: browsers don't count a MIDI key as a gesture. The note is dropped, not played late. The Kawai isn't affected, since its echo is off.
- **The border's setting is hidden in browsers without Web MIDI.**
- **Colour of the phone's You play row (round 3):** "match Loop's on state exactly" means green icon and text, where the other rows are blue. I'll use green on the phone and on the desktop toggle unless you say otherwise.

### Checks

- `npm run check`: passed.
- **E2e, chromium and polish projects** (`test:e2e:affected`): 253 passed, 1 failed. The failure, "in the panel only the × has a tooltip" (`playbackOptions.spec.ts`), passed 8 of 8 on its own: a flake under parallel load.
- **MIDI e2e** (`@midi`, new): 9 of 9.
- **Counters** (`e2e/counters.json`): unchanged.
- **GPU pixels:** 14 of 15 in the fast loop, then 30 of 30 on the branch and 30 of 30 on main. The one failure didn't come back; I didn't record which case it was. The exact case on software WebGL: passed.
- **Smoke benchmark** against main (GPU, High, two runs each in turns, Study; median engine time per frame over the three cells):

|                            | Main       | Branch     |
| -------------------------- | ---------- | ---------- |
| Strong, engine ms          | 0.80, 0.90 | 0.85, 0.84 |
| CPU 4×, engine ms          | 3.79, 3.76 | 4.25, 3.80 |
| Dropped frames, worst cell | 0.2 %      | 0.2 %      |

The first CPU 4× run on the branch was slower (p95 16.5 and 16.6 ms in two of the three cells, against 8.4); the second wasn't. No note was late or lost in any run.

- **Ten keys held, or trilled on every frame** (the player, GPU, High): 49 draw calls against 45. CPU time per frame was 0.49 to 0.86 ms against 0.50 to 0.59 without keys, so up to about 0.3 ms more. At CPU 4× it was 3.55 to 5.70 ms against 4.25 to 5.12, too noisy to show a difference. The proper run, a dense passage played into the bench, is round 3's.

### Known issues

- A faint dotted line on pressed black keys, on software WebGL at Ultra. It was there before: it shows when only the song presses the key. On the roadmap.

### For Matt to review

- [ ] The icon for You play: A or B.
- [ ] The phone row's colour: green like Loop, or blue like the rest.
- [ ] The MIDI tab's wording, above all the sound question.
- [ ] Optional, before round 4: plug the Kawai into a computer and open Settings → MIDI. It would show early whether the device's name and pedal come through.

### After the first CI run

Three e2e tests failed on CI at `edc1c36`, each on its retry too:

- **Two new `@midi` tests** looked for the border's exact cyan. On software WebGL the app draws at a lower resolution, where the thin line blends with what's beside it and never reaches that colour. The border was there (checked in a screenshot); the test now accepts near-cyan pixels, with none allowed while no key is pressed. 9 of 9 in CI mode.
- **"Rolling: its cages fade in when the plan arrives"** (milestone 15) needs at least one frame part of the way through a 250 ms fade. At CPU 8× on software WebGL there is usually exactly one:

| In-between frames, 24 runs each | None (fails) | One | Two |
| ------------------------------- | ------------ | --- | --- |
| Main, first comparison          | 0            | 22  | 2   |
| Branch, as first pushed         | 2            | 19  | 3   |
| Main, second comparison         | 1            | 20  | 3   |
| Branch, after the change below  | 1            | 23  | 0   |

So the test is marginal on main too, and these counts are too small to prove the branch made it worse.

**Changed anyway:** the border's shaders and its depth clear cost something for players without a MIDI keyboard. They are now built and drawn only once a keyboard connects. The border looks the same: against the mockup, 2 of 3 million pixels differ by up to 25 of 255.

The benchmark above was run before this change, which only removes work when no keyboard is connected.

## Round 3, first step: the two optional effects (2026-12-16)

**For Matt's review before anything of them is built.** The mockups were drawn by the real renderer in a scratch copy; the branch has no code for them.

Settled from round 2: You play has the open-hand icon (A), and its "on" state is green everywhere, as Loop's.

### The two flaky touch tests

The top-band tests with the phone sideways, each run 20 times on the branch (`aae200d`) and on main (`0300fbf`), `--retries=0`, in CI mode with 2 workers:

| Failed of 20 | Branch | Main |
| ------------ | ------ | ---- |
| 640 × 340    | 3      | 3    |
| 700 × 340    | 6      | 5    |
| Both, CPU 8× | 0      | 0    |

The rates are the same within what 20 runs can show, with the same error every time: the Stop button's bottom edge at y 230 instead of at most 76. So they were flaky before this branch, and they're left alone. Likely cause, not checked: the buttons are measured before the phone layout has settled.

### Acknowledge right notes

|        | What it does                                                          | Verdict                                                         |
| ------ | --------------------------------------------------------------------- | --------------------------------------------------------------- |
| R1     | The line turns white                                                  | Clean on Study; on Crystal the border gets weaker, not brighter |
| R2     | A glow reaches inwards                                                | Muddies the note's colour and hides the dark line               |
| **R3** | **The line widens inwards with a white core, its edges staying cyan** | **Proposed:** reads on all six looks tried, and at Minimal      |

![R3](../design/m17/r3-right-r3.jpg)

[R1 and R2](../design/m17/r3-right-r1-r2.jpg). Full at the press, gone after 250 ms. Nothing is drawn outside the border.

### Mark wrong keys

|        | Tint on the key    | Verdict                                     |
| ------ | ------------------ | ------------------------------------------- |
| W1     | Warm red, faint    | Easy to miss                                |
| W2     | Warm red, stronger | Clear, but see below                        |
| **W3** | **Grey**           | **Proposed:** reads on all four looks tried |

![Wrong keys](../design/m17/r3-wrong.jpg)

**Why not red:** in the default colours C is red, and keys fade in their note's colour before it plays. A faintly red C looks like a note coming up, not a wrong key. Grey is no note's colour in the default set.

![A wrong C](../design/m17/r3-wrong-c.jpg)

The tint stays while the key is held, and the border is unchanged. The last picture has the grey a little lighter on white keys (32 % against 40 %); I'd build the lighter one.

### Not shown by stills

How the 250 ms fade feels while playing. If it looks wrong on the Kawai in round 4, its length is one number.

### For Matt to review

- [ ] Right notes: R3, or another.
- [ ] Wrong keys: grey (W3), or red (W2).

## Round 3: timing, You play and takes (2026-12-16)

**Built:** everything in round 3 of the spec, with the two effects as chosen (R3 and W3 grey) and the two fixes to the MIDI tab. Nothing has been played on a real keyboard yet: every test uses a fake port.

### The two fixes

- **The checkbox's row.** On a phone, a label that didn't fit beside its checkbox pushed the checkbox to the next line. The fix is in the shared setting row, so every checkbox in the settings now stays on its label's row and a long label wraps its words. The description is under it, then the section's reset. The label is the mockup's again ("Play my notes through the app's piano").
- **The question** says "Does your NV10S make its own sound?".

### What was built

- **Timing:** a note's own timestamp goes through `getOutputTimestamp()` to the moment you heard, with a comment there that the latency is never subtracted again (`src/core/input/heardAt.ts`). A stamp more than a second off, as just after the sound wakes up, isn't believed.
- **Calibration:** Settings → MIDI → Timing. 8 clicks at 90 BPM, the first 2 ignored, the median of the rest. It uses the same mapping as your notes, so what the mapping leaves over ends up in the offset. It pauses the song first.
- **You play:** in the right column, Playback options and the phone's tools, only with a keyboard picked. Open hand, green when on.
- **Takes:** one per play record, under its id, in a new table (database v12), written with it every 30 s and at the end. A song's details say how many there are.
- **Backup 1.8:** takes' bytes are in `takes.bin`. "Include takes" is beside both Export buttons, on by default, once there are any takes.
- **Matching:** worked out from a raw take, never stored. Nothing in the app shows it yet.
- **Key effects from** Song, My playing or Both. With My playing, effects also run while the song is paused.

### Found while testing

**A rounding error in matching.** Takes keep times to 0.1 ms, and a loop's end rounded up brought the first note after the loop into every pass, as an extra expected note. The browser test caught it. A unit test now has the exact figures, and fails without the fix.

### Decisions that weren't in the instructions

1. **No take without a note.** A stretch where you played nothing would only raise the count.
2. **The two effects work only while You play is on,** since they need a played hand. The setting says so.
3. **The other hand's notes aren't wrong.** With You play Right, pressing a left-hand note gets no mark. Nor does anything during a count-in.
4. **Playing one song note twice marks the second press wrong,** as matching is one to one.
5. **The spread is the furthest tap from the middle one,** so one bad tap of six asks for a retry. It's the strictest reading of "±40 ms", and round 4 may show it's too strict.
6. **You play counts as None in playlists,** and so does "Key effects from": Song there.
7. **A note goes by its time, not its arrival.** What you hear is about 50 ms behind the clock, so a note can arrive just after a pause and still belong before it. It then goes into the take that just ended.

### The effects against the mockups

| Mockup                                                     | Build                                             |
| ---------------------------------------------------------- | ------------------------------------------------- |
| ![Right, mockup](../design/m17/r3-right-r3.jpg)            | ![Right, build](../design/m17/r3-build-right.jpg) |
| ![Wrong, mockup: the last row](../design/m17/r3-wrong.jpg) | ![Wrong, build](../design/m17/r3-build-wrong.jpg) |

Compared by eye. The one difference: the grey is 32 % on white keys instead of that picture's 40 %, as proposed with it.

### You play and the MIDI tab against the mockups

![Desktop](../design/m17/r3-build-desktop.jpg)

![Phone](../design/m17/r3-build-phone.jpg)

Differences, all from your notes or the shared components:

- You play has the open hand and green, where the mockup had the keyboard icon and blue.
- Each setting has its reset, and each section too. On a phone, the first checkbox's label therefore wraps to two lines.
- The test panel's keys are in the border's colour.
- The scene behind is drawn at a lower quality level in these pictures of the build, so its glow is weaker.

### Performance

**Playing in costs nothing measurable.** `bench:render -- --midi` plays a fake keyboard all along, silently: four-note chords six times a second with pedal, and all three effects on (about 1,600 messages a run). Two runs each, Study at High, the median engine time per frame:

|        | Without input | With input   |
| ------ | ------------- | ------------ |
| Strong | 0.91–1.12 ms  | 0.97–1.19 ms |
| CPU 4× | 5.2–6.3 ms    | 5.7–6.3 ms   |

No late or lost notes in any run. The bench doesn't record takes, so I measured a message by itself: with You play, take recording and every effect on, a press takes 0.1 ms (median), 0.2 ms at CPU 4×, where the longest of 400 was 10 ms.

**Against main, without a keyboard:** no difference beyond the noise. Three alternating runs each, normal and dense cells:

|        | Main                    | Branch                  |
| ------ | ----------------------- | ----------------------- |
| Strong | 0.86–1.22 ms, mean 1.01 | 0.87–1.22 ms, mean 1.09 |
| CPU 4× | 4.5–8.8 ms, mean 6.2    | 3.8–8.0 ms, mean 6.0    |

The PC was noisier than in round 2: main's own runs differ by up to 2×, so a small difference wouldn't show here.

### A take's stored size

A dense 5 minutes (3,600 notes, 1,200 pedal changes, synthetic): **26.5 KB** (25.2 KB of notes and pedal, 0.9 KB of hands, 0.4 KB of context), and 22.7 KB in a backup. Packing it takes 0.6 ms. The target was about 30 KB. Each note's hand is kept with the take, as you may change the hands later.

### Test results

- **`npm run check`:** types and lint clean; 1,737 of 1,738 unit tests passed. The one failure, "stores the pick of a new look only once the database has it", is in a file this branch doesn't touch. It then passed 9 of 9 (6 alone, 3 in full runs), and main passed 3 full runs. I take it for a timing flake: it checks one tick after a database write. Left alone.
- **`test:e2e:affected`** (chromium and polish): 335 of 335.
- **New browser tests** (`e2e/takes.spec.ts`, 6): also 18 of 18 in CI mode at CPU 4×, without retries.
- **Counters** unchanged, **GPU pixels** 15 of 15, **exact** 2 of 2.

### "Done when", so far

| Item                                                                  | State                                        |
| --------------------------------------------------------------------- | -------------------------------------------- |
| Everything on the Gram with the NV10S                                 | Round 4                                      |
| Fake-port e2e: take, loop passes, toasts, effects only when on        | Done                                         |
| Unit tests: mapping, matching across a wrap and a seek, takes, muting | Done                                         |
| No frame-time regression with input arriving                          | Done on this PC, within a noisy run's limits |
| `npm run check`                                                       | Passes but for the flake above               |

### Known limits

- **The fade, the calibration and the timing haven't met a person yet.** The fake taps are 30 ms late by design; real ones vary.
- **The visual clock and your notes differ by about 9 ms** (round 1). Calibration absorbs it for matching, not for the picture.
- **A change of the input offset while playing** counts from the next take on.

### For Matt to review

- [ ] The MIDI tab on a phone: the checkbox row, and the question with "your".
- [ ] You play in the right column, Playback options and the phone's tools.
- [ ] The seven decisions above, mainly 3 and 4 (what gets no mark, and what does).
- [ ] If all is well: start round 4 on the Gram.

## Round 4: Matt's keyboard (2026-12-16)

### Before the checks

- **Calibration:** the worst of the six taps no longer counts. The rest must be within ±40 ms of their median, and that median is the offset. A click without a tap still asks for another try.
- **Section resets:** a section with one setting has none, on every tab (Sound and Timing in MIDI, Sound source, Motion, Listening). Note colours keeps its reset: it has no setting of the usual kind, but the reset puts the built-in colour sets back. The change is in the shared section.
- **The dot beside "Appearance"** in round 3's pictures is the marker for changed settings, but not for the border colour: that's a look setting, in the playfield panel. The pictures were taken with "Open Home when a new session starts" turned off, so Home wouldn't cover the page. On a fresh install there is no dot (checked).
- **The effect rules** stay as built. To judge on the Kawai: whether marking a second press of one note is too strict.
- **The top-band touch test** has now flaked at 640, 700 and 720 wide, on main too. It gets its own `fix(m13)` PR off main after this round.

`npm run check`: passed, 1,738 unit tests. `test:e2e:affected`: 336 of 336.

### The checks on the Gram

Over the LAN preview, in Chrome, with the NV10S and speakers, at `efb8a76`. CI was green at that commit.

| Check                                                                  | Result                                                                            |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The commit in About matches the build                                  | Yes                                                                               |
| The test panel                                                         | Good: soft and loud, pedal                                                        |
| The piano is picked once, and reconnects after a replug and a restart  | Yes                                                                               |
| Pressed keys light on top of song notes                                | Yes, with no noticeable delay                                                     |
| The pedal works with local echo on                                     | Skipped: Matt never uses echo with the Kawai. Covered by the fake-port tests only |
| Calibration: offset and spread (spread under ±25 ms)                   | **Failed:** clicks you only hear can't be timed. Redesigned in round 5            |
| You play Right mutes the right hand and records a take, with its notes | Yes; the notes are below                                                          |
| Nothing shows right or wrong with You play off                         | Yes                                                                               |
| Feel: the 250 ms fade, and the second press marked wrong               | Fine. The second-press rule wasn't noticed in play; both stay                     |

### The takes in the backup

Matt's backup (format 1.8, three takes of the Minuet at 60%) was read with the app's own code. It isn't in the repo.

| Take                                    | Passes                 | Notes | Expected, right hand | Matched within ±200 ms | Pedal presses |
| --------------------------------------- | ---------------------- | ----- | -------------------- | ---------------------- | ------------- |
| Bars 1–4, You play right (the main one) | 17 and part of an 18th | 487   | 313                  | 115                    | 18            |
| Bars 1–4, You play right                | 9 and part of a 10th   | 249   | 178                  | 128                    | 15            |
| From bar 53 to the end, You play both   | –                      | 57    | 73 (both hands)      | 19                     | 1             |

- **The recording is sound.** No note overlaps itself, ends before it starts or falls outside its take. Soft and loud presses come through (velocity 12 to 108), and the pedal in fine steps, not only on and off.
- **The clock is right.** In passes 4 to 9 of the second take, 16 to 18 of the 18 notes match, with a middle offset under 0.1 s in each. The low counts elsewhere come from the playing: the main take has figures repeated and passes that drift from the song.
- **Most of the unmatched presses aren't wrong notes.** Matt played the left hand too, and the matching lists those as extra. The Practice analysis page has to tell them apart.
- **The timing itself isn't judged:** the input offset was 0.
- **The pedal is down about 93% of the time in the main take.** On average 7 released keys are still sounding, and up to 13.

## Round 5, first step: mockups (2026-12-16)

**For Matt's review before anything is built.** The keys and the highway were drawn by the real renderer in a scratch copy; the settings and the text were drawn over the real pages. The branch has no code for them.

### Calibration

![On the highway](../design/m17/r5-calibrate-highway.jpg)
![The result, and the sweeping bar](../design/m17/r5-calibrate-panels.jpg)

- **On the highway (recommended):** it's what the player times against when they practise, and it goes through the same clock as matching. The text stays in the left gutter, outside the protected zone.
- **The sweeping bar** shows each press at once, but it's a new thing to learn, and reading it isn't what practising asks for. These are still pictures: how either one feels in motion is judged only when it runs.
- **The result** is in Settings → MIDI, the same after a failed run, so the player sees what went wrong.
- **±40 ms may still be strict.** In the second take's best passes, only 6 of 61 runs of eight notes would pass it with the worst one dropped (middle spread: 79 ms). That's music and not a steady beat on one key, so calibration should do better. The rule stays as Matt asked.

### Attack, held, pedal

![Two ways to show a press](../design/m17/r5-attack.jpg)
![The states on six looks and at Minimal](../design/m17/r5-states.jpg)
![The busiest moment of Matt's main take](../design/m17/r5-pedal-real.jpg)

- **A1, a glow (recommended):** the glow outside the border flares and the line brightens, gone in 150 ms. "Acknowledge right notes" works inwards with a white core, so the two can be told apart when both show.
- **A2, the key flashes:** stronger, but it hides the song's colour just when the note is played.
- **P1, steady at half strength (recommended):** a thin line without glow until the pedal comes up. With 12 keys held it's still calm.
- **P2, fading:** quieter, but the oldest keys almost vanish while they're still held.
- **To clean up in the build:** A1's left edge looks slightly dashed on white keys, where the wider glow meets the next key.

### You play, takes and the effects

![Desktop](../design/m17/r5-youplay-desktop.jpg)
![Phone](../design/m17/r5-youplay-phone.jpg)
![Phone on its side](../design/m17/r5-youplay-phone-land.jpg)

A new section in Settings → MIDI, "Playing along", has You play and "Record what I play".

### The take format

**No change to what's stored.** A take already has every note's press and release, its velocity and every pedal change, and the pedal's position at the start if it's already down. Attack, held and pedalled time can be worked out from that for takes already made.

Recording with You play at None does need the take's context to allow None, which the backup's reader now rejects. Format 1.8 hasn't shipped, so it keeps its number.

### Documents

- The spec and the brief have Matt's three decisions (takes as a baseline feature, You play in Settings → MIDI only, the effects without You play). Calibration and the key states go into the brief once their mockups are approved.
- The roadmap has "Distinguish attack and sustain in tracking and comparison" under Practice analysis page, and recording while the song is stopped under Other ideas.

### Checks

Only documents and pictures changed, so `npm run check`, the build and the e2e tests weren't run.

### For Matt to review

- [ ] Calibration: the highway or the sweeping bar, and the result's chart.
- [ ] A press: A1 or A2.
- [ ] The pedal: P1 or P2.
- [ ] "Playing along" in the MIDI tab, and the line under the bookmark line.
- [ ] **With the piano unplugged,** should You play still silence the hand? Proposed: no. It applies, and its line shows, only while the keyboard is connected. Otherwise a remembered "right" leaves the song without its right hand whenever the piano is off.

## Round 5: the build (2026-12-16)

**Done:** calibration on the highway, a press and the pedal on the keys, takes for every practice stretch, and You play in Settings → MIDI only. The code is `f14e6a3`. **Ready for the second run on the Gram.**

Matt approved the mockups with these answers: calibration on the highway with ±40 ms (±50 ms is the fallback), A1 with a tighter glow, P1 at 50%, and You play only while a keyboard is connected.

### What changed

- **Calibration** (`src/ui/calibration/`, `calibrationStore.ts`, `CalibrationChart.vue`, `core/input/calibrate.ts`): the MIDI tab closes, the notes fall onto C4, and the tab comes back with each press against its note. The song's transport stays paused, so nothing of it counts as practice. Esc, the ×, unplugging the keyboard or hiding the tab cancel it.
- **The border** (`InputBorders.ts`): the press's glow, the steady border, and the pedal's thin one.
- **Takes** (`playLog.ts`, `takesFile.ts`): one for every practice stretch with a note in it. "Record what I play" off ends the take there; on again, the next stretch has one.
- **You play** (`youPlayStore.ts`, `PlayerView.vue`): gone from the right column, the phone's tools and Playback options. The line shows in the song info.
- **The effects** (`judgedHands.ts`, `LiveMatcher.ts`, `matchTake.ts`): with You play at None they go by both hands, and so does matching a take.
- **Phones:** Settings opened for a tab now shows that tab even if it was the last one open. Before, a phone showed the list of tabs, so a calibration's result was hidden.

### The build against the mockups

![Press, held, pedal](../design/m17/r5-build-states.jpg)
![Desktop](../design/m17/r5-build-desktop.jpg)
![Tablet](../design/m17/r5-build-tablet.jpg)
![Phone](../design/m17/r5-build-phone.jpg)
![Phone on its side](../design/m17/r5-build-phone-land.jpg)

Compared by eye, side by side. Differences from the mockups:

- **The glow is narrower,** as Matt asked: gone by half a white key's width outside the border. White keys beside a pressed one stay clear of it.
- **The dashed edge is gone.** It was a seam between the line and the glow, also there faintly in round 2's border, so a held key's edge is a little cleaner than before.
- **No hand cage while calibrating:** it jumped sideways at each bar line.
- **A phone on its side:** You play takes the composer's line. One more line pushed the bar counter further into the protected zone. Calibration's words run along the top band there for the same reason.
- **A phone held upright** has C4 in the middle while calibrating; at first it was at the left edge.
- **The calibration's ×** has no round background, like the player's other icon buttons.

### Decisions not in the instructions

- A note without a press still asks for another try, and the chart says which ("no press"). Any key counts as the press, not only C4.
- The practice notes need no press.
- The chart widens past ±120 ms only when a press was further off.

### Checks

- `npm run check`: passed, 1,742 unit tests, no lint errors.
- `test:e2e:affected`: 340 of 340. New or rewritten: You play with an unplug mid-song, takes with You play at None and with recording off, the border's states, calibration with a cancel and a missed note, and the protected zone on a 700 × 340 phone.
- **Benchmark** (`bench:render -- --midi`, Study at High, round 4's build against this one, alternating; the median engine time per frame, normal and dense cells):

|                | Round 4               | Round 5               |
| -------------- | --------------------- | --------------------- |
| Strong, 3 runs | 0.9–1.3 ms, mean 1.13 | 1.1–1.3 ms, mean 1.23 |
| CPU 4×, 5 runs | 5.2–7.3 ms, mean 6.45 | 5.5–7.5 ms, mean 6.57 |

About 0.1 ms more on the strong setting while keys are being pressed. No late or missing note in any run. One idle cell of the new build ran at exactly 1 frame a second, with normal engine time; it didn't come back in two repeats. Chrome does that to a covered window, which is the likely cause.

### Not checked yet

- Everything on the Gram with the NV10S: whether the highway can be timed, whether ±40 ms is right, and the pedal's border with Matt's pedalling.
- The flaky top-band test (`fix(m13)`) comes after this round, on its own branch.

### For Matt to check on the Gram

- [ ] Calibrate three times: the offset and spread each time (the goal is a spread under ±25 ms).
- [ ] The glow at each press, and the pedal's faint border: too strong, too weak, or right.
- [ ] You play right: the line in the song info, the silent hand, and the hand coming back when the piano is unplugged mid-song.
- [ ] A take with You play at None.
- [ ] A new backup with takes, to check the timing with a calibrated offset.

## Round 5, the second run on the Gram (2026-12-16)

With the NV10S and speakers, at `ca851e8`. CI was green at that commit: 370 browser tests, none flaky.

| Check                                    | Result                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| The commit in About                      | `ca851e8`. The service worker showed the old build first; the update line and Reload switched it, so milestone 16's update flow worked in a real case |
| Calibration on the highway               | Easy to time, "no comparison" with the old one                                                                                                        |
| You play right, bars 1–4                 | The line shows, the right hand is silent                                                                                                              |
| Unplugged mid-song, and plugged in again | The hand comes back and the line goes; both reverse                                                                                                   |
| The press's glow                         | Fine                                                                                                                                                  |
| The pedal's border                       | **Too weak at 50%.** Now 75%, below                                                                                                                   |
| The effects with You play at None        | Not checked by hand; covered by the tests                                                                                                             |

### Calibration

| Run               | Offset    | Spread    |
| ----------------- | --------- | --------- |
| 1, before playing | 104 ms    | not noted |
| 2                 | 67 ms     | ±29 ms    |
| 3                 | 68 ms     | ±26 ms    |
| 4                 | **50 ms** | **±7 ms** |

- **The last run meets the goal** (under ±25 ms). ±40 ms stays.
- **The first run on the highway is a learning run:** it came out 54 ms higher than the last one. Calibrating two or three times gives a better offset.

### The takes

Read with the app's own code from Matt's second backup (seven takes; it isn't in the repo). Run 2's three takes were recorded with an offset of **104 ms**, from the first calibration.

| Take                                     | Notes | Expected, right hand | Matched at 104 ms | Matched at 50 ms |
| ---------------------------------------- | ----- | -------------------- | ----------------- | ---------------- |
| 19:10:39, from bar 1 at 100%             | 5     | 36                   | 0                 | 0                |
| 19:10:50, bars 1–4 at 100%               | 6     | 25                   | 1                 | 0                |
| 19:10:59, bars 1–4 at 75%, 20 loop wraps | 509   | 368                  | 204               | 197              |

- **Only the long take says anything about timing.** In six of its passes, at least 14 of the 18 notes match at 104 ms: 99 presses.
- **At 104 ms** their middle press is 21 ms late. **At 50 ms** every press counts as 54 ms later, so the same presses are 75 ms late in the middle.
- **That doesn't say which offset is right.** The middle press moves by more than 130 ms from pass to pass, far more than 54 ms. Picking the passes that match best at 50 ms instead (four, 65 presses) gives 26 ms early at 104 ms and 28 ms late at 50 ms.
- **Nothing needs repairing.** A take keeps what was heard, with its offset beside it, so it can be matched again with another one.
- The pedal was down 97% of the long take, with 6.5 released keys still sounding on average.

### The pedal's border at 75%

![The busiest moment](../design/m17/r5-pedal-75.jpg)

The long take's busiest moment, drawn by the app: C6 held and 13 released keys under the pedal. Left is the 50% Matt played with, the middle is 75%, and the right is the fallback, 75% with a thicker line. 75% reads on all four looks and at Minimal, and the held key still stands out.

Playing while the song is stopped stays on the roadmap.

### For Matt to review

- [x] The pedal's border at 75%: approved, with the line as it is.

## Round 6: close-out (2026-12-16)

- **The roadmap:** milestone 17's history row, and its planned entry marked done.
- **The PR's** title and description cover the whole milestone.
- **The LAN preview** is stopped. On the Gram, `chrome://flags/#unsafely-treat-insecure-origin-as-secure` goes back to Default.

"Done when", from the spec:

| Check                                                           | Result                                                               |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| Picked once, reconnects after a replug and a restart            | Yes, on the Gram                                                     |
| Pressed keys light on top of song notes                         | Yes, on the Gram                                                     |
| The pedal works with local echo on                              | By the fake-port tests only: Matt doesn't use echo                   |
| You play right mutes the hand and records a take with its notes | Yes, on the Gram                                                     |
| A spread under ±25 ms after calibration                         | Yes, ±7 ms in the last run                                           |
| Nothing shows right or wrong with both effects off              | Yes, by hand and in the tests                                        |
| Fake-port browser tests, and unit tests                         | Yes                                                                  |
| No frame-time regression with input arriving                    | About 0.1 ms more per frame on this PC, nothing measurable at CPU 4× |

**Still open, outside this PR:** the flaky top-band touch test gets its own `fix(m13)` PR off main.
