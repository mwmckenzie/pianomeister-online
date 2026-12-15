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
