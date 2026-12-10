# Report: `feat/m11-phase3-quality` (milestone 11, Phase 3)

## Round 0, 2026-12-10: spec, mockup and plan (no code)

- **Branch** `feat/m11-phase3-quality` from `main` at `f9609e3`.
- **Committed as given** (`85c5671`): the spec, `docs/milestones/m11-phase3.md`, and the mockup, `docs/design/m11-phase3/source/QGQuality.dc.html`.
- **Plan:** `docs/milestones/m11-phase3-plan.md`.
  - **§1** checks "Today" against the code. It holds, with these corrections:
    - the preset sets only bloom, particles and shader detail, not resolution;
    - there are 10 fills, used by notes and all three cages;
    - Reduce motion has three options;
    - the performance brief's "shadows, reflections, camera motion" don't exist in the playfield.
    - It also has today's measured cost per preset (standard suite and the Floor on `7b53376`).
  - **§2:** proposed values per level, and the migration.
  - **§3:** the fill fallback list.
  - **§10:** questions.
- **Checks:** none yet; nothing in `src/` changed.
- **Not pushed.**

### Review checklist

- [ ] Plan §2: the level table and the migration.
- [ ] Plan §3: the fallbacks.
- [ ] Plan §10: questions 1–9.

## Round 1, 2026-12-10: 3a built (steps 1–10), stopped for the sheet and fallback review

The plan was approved with answers 1–9 and the tablet addition (plan §11). Steps 1–10 are built in small local commits (`10510fe` … `488f01b`). As asked, this round stops **before 3a's full validation**, for your review of the level sheets and the fill fallbacks. Not pushed.

### What was done

| Step   | Commit               | What                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1      | `10510fe`, `665a292` | **Levels and settings v14.** `QUALITY_LEVELS` (Ultra … Minimal): each level's DETAIL and RESOLUTION values, and what it draws (fills, heads, cages, glow, frame rate). v14 maps a stored preset one step up the names (High → Ultra, Medium → High, Low → Balanced, Off → Lite); resolution untouched. Defaults: High on a desktop, Balanced on a tablet. The benchmark, the bench scripts and the e2e specs use level names. |
| 2      | `c1e862b`            | **The frame cap.** `render.frameRate` (Auto / 60 / 30, a device key; Auto = the level's). `frameDue` skips a display frame that isn't due, with slack for jitter; every drawn frame still reads the audio clock.                                                                                                                                                                                                              |
| 3      | `d6ef12d`            | **Fill fallbacks.** `fallbackFill(fill, level)` (plan §3) for notes and all three cages; five new one-pass shader branches.                                                                                                                                                                                                                                                                                                   |
| 4      | `4596abd`            | **Heads.** 1 bevel segment at Lite (108 triangles); at Minimal a 12-triangle box whose normal bends toward its edges in the shader.                                                                                                                                                                                                                                                                                           |
| 5      | `26566ec`            | **The depth tie.** The ridge draws its opaque sides (depth write), then its translucent top (no depth write) as a child mesh. Study's GPU case passes; Classic's narrowed (below).                                                                                                                                                                                                                                            |
| 6      | `c13f53a`            | **Cages at Minimal:** plain quads, no stencil test, no note-mask pass.                                                                                                                                                                                                                                                                                                                                                        |
| 7      | `a962844`            | **Lite's fake glow:** `FakeGlow` follows each head layer's window and draws a soft additive quad per head (edge glow, Neon, sounding, pulse) in one call per layer, at the new playfield order 3.8.                                                                                                                                                                                                                           |
| 8      | `36ae112`            | **The Device tab:** the Quality select with a hint per option, the line under it, Frame rate, "Motion settings…" (opens Settings → Appearance → Motion).                                                                                                                                                                                                                                                                      |
| 9      | `aebbead`            | **Cold-start compile:** `compileAhead` compiles the visible scenes with `compileAsync` on every song or settings change; the next frame waits (at most 4 s). `pm-first-frame` mark, `npm run perf:first-frame`.                                                                                                                                                                                                               |
| 10     | `701c4d0`            | **Benchmark:** a capped level's frames are judged at its cap (33.3 ms).                                                                                                                                                                                                                                                                                                                                                       |
| sheets | `2eb5df8`            | Level, fallback and head sheets in `docs/design/m11-phase3/`.                                                                                                                                                                                                                                                                                                                                                                 |
| docs   | `9282c59`            | Brief 110 rewritten, 136 new, 121 and 132 updated; `docs/performance.md`; `CLAUDE.md` (the new command); roadmap (look preview, the GPU case).                                                                                                                                                                                                                                                                                |

### For your review

**Level sheets** (Long demo, bar 4, paused, hand cages on): `docs/design/m11-phase3/levels-classic.jpg`, `levels-study.jpg`, `levels-crystal.jpg`.

**Fill fallbacks:**

- `docs/design/m11-phase3/fallbacks.jpg`: every fill at High, Balanced, Lite and Minimal.
- `fallbacks-close.jpg`: the five changed fills close up, High against Lite.
- `heads.jpg`: 2 segments, 1 segment and the box.

What I see in them:

- **Smoke and Bubbles** fallbacks read as their fills; Bubbles has fewer, still bubbles.
- **Crystal's** fallback is triangle-grid facets with softer seams (round 1 of tuning: the first version read as a wire lattice).
- **Liquid's** is one wavering highlight band (the first version read as barber stripes).
- **Neon at Lite** has its halo from the fake glow but is dimmer than High, where bloom spreads along the whole tube.
- **Minimal** is plain (Solid / Gradient) and softer (render scale 0.75).
- **At Lite the keys lose their bloom halo** (Crystal shows it most): the fake glow covers heads only, as the spec says. Question 2.

### The Device tab next to the mockup

`docs/design/m11-phase3/device-tab-vs-mockup.png` and `device-menu-vs-mockup.png`: the mockup cut at 420 px from `QGQuality.dc.html` (web fonts blocked, so system fonts), the build at 380 px, same height. The state is Balanced, because Auto arrives in 3b. Every difference I see:

1. **The Quality select** sits beside its label at the row's usual size; the mockup has it full width under "Quality". 3b's "Auto · Balanced on this device" needs the width, so I'd make it full width then (question 3).
2. **Auto, "Lower quality automatically…" and "Run the check again"** aren't there yet (3b).
3. **The open list** is the app's standard glass select (translucent, as wide as its content); the mockup's is near-opaque and full width.
4. **DETAIL and RESOLUTION** keep all their rows (shader detail, auto scale, anti-aliasing) and the render readout; the mockup shows two rows. As in 11.6.
5. **Accent:** the app's blue against the mockup's purple (as in 11.6).
6. **The line under Quality** has the same text; "Motion settings…" is where the mockup puts it, alone on its row until 3b's "Run the check again".

### Measurements

**Cold-start shader compile** (`npm run perf:first-frame`: Chrome with the RTX 4090, CPU 4×, production build, the player opening its song; medians of 3 runs):

|                                               | Cold first frame (from navigation) | after the song | Warm first frame | after the song |
| --------------------------------------------- | ---------------------------------- | -------------- | ---------------- | -------------- |
| Before (the mark only, no background compile) | 4832 ms                            | 3218 ms        | 1987 ms          | 181 ms         |
| After                                         | 2359 ms                            | 782 ms         | 1933 ms          | 180 ms         |

The cold wait is longer than Phase 1c's 1.6 s because the default is now High (bloom on). Home is a child route of the player, so a song opened under Home compiles while Home shows.

**Benchmark, Floor and tablet:** not yet. They come with 3a's validation, after this review, because the levels may change with it.

### The GPU pixel case

- **Study is fixed.** With the ridge drawn as sides then top, the case passes (2 px, level 1); with the fix taken out it fails again exactly as before (5 px, level 25, bar 4). Its `fixme` is gone.
- **Classic's layer-by-layer look:** still 52 px at level 1 at bar 20 after the refill.
  - Hiding the pedal cage, the right-hand cage or the cage border changes nothing.
  - Hiding the **left-hand cage** or setting its **fill** opacity to 0 makes it pass.
  - So it's the left-hand cage's translucent fill on the first draw after its refill: the documented refill effect, just over its 48 px. Why that first draw rounds differently isn't found.
  - Its `fixme` stays and the cap stays; the roadmap item says so.
- The view is now named "square heads, ridges, outline, Lite" (it runs at Lite, the old Off).

### Decisions not in the instructions (please confirm)

1. **Crystal's fallback** is a procedural triangle grid, not "a small tiled texture": one cell lookup, no Voronoi loop, and no texture to pass to every note, sustain and cage material.
2. **The fake glow is two draws** (white heads, black heads), one per head layer, not one; and it shows only with 3D heads.
3. **Frame rate isn't part of "· modified"**: it's the device's own choice, like the level.
4. **The functional e2e tests now run at Lite** (their stored Off migrates), so they run with the 30 fps cap and the fake glow.
5. **`bench:render`'s smoke suite defaults to Lite** (was Off); `perf:fast` measures High (the old Medium's values).
6. **The standard suite's length bound** in the unit test is 17 min (five levels; it was 13 for four presets).
7. **The bloom hint** reads "Needs bloom (quality Balanced or higher)".
8. **A frame waits at most 4 s** for background compiling, then draws anyway.

### Checks

- `npm run check`: passes, 1234 unit tests; 0 lint errors (the 4 warnings in `culling.spec.ts` were there before).
- `npm run build`: passes.
- **e2e:** the new `quality.spec.ts` tests pass. The frame-cap test fails as it should with the cap off (59.9 fps against at most 31.5).
- `npm run test:e2e:affected` (chromium + polish; tags `@smoke @cages @welcome @settings @player @looks @bench @colours @stages @loop`): **160 passed, 4 failed** in 7.6 min. All four reproduced alone and were the tests' assumptions meeting the levels, fixed in `357757d`:
  - `@bench a run gives a file…` expected the smoke cell "study | off"; it's "study | lite" now.
  - `@cages notes over the pedal cage and both hand cages keep their colour` (123 against at most 4) runs at Lite, where a glowing head's halo is light added over whatever lies under it, the cage included, and the test counts halo pixels as the note's. It passes at High and Balanced, and at Lite with the fake glow off, so the stencil holds; the test now turns the glow sources off.
  - `@player playing on after a rest draws at once…` wanted more than 5 frames in 20 display frames; at Lite's 30 fps cap at most every other one draws (it drew 4–5). Now more than 2; 3 of 3 passed. It passed with the cap off, so it was the cap and not the background compile.
  - `@looks every control in "render"…` read option labels from their text, which now includes the hint; it reads the label alone.
  - Each then passed alone. The whole affected set wasn't run again (the rule: re-run only the failures).
- **GPU pixel case:** Study passes on the GPU (`pixels`); the software `exact` case and the rest of the pixel review run in full validation.

### Questions

1. **"· modified" after the upgrade.** v14 leaves resolution alone (plan §2), so an upgraded desktop keeps max pixel ratio 2 against High's 1.5 and reads "High · modified"; a tablet, 2 against Balanced's 1.25. Keep that, or have v14 set the level's max pixel ratio where the stored value is still the old default 2? That would lower the resolution on screens with a pixel ratio above 1.5.
2. **Keys at Lite:** extend the fake glow to pressed keys (a soft quad per lit key), or leave keys without a halo at Lite?
3. **The Quality select full width** under its label as in the mockup: now, or with 3b's Auto text?
4. **The fallbacks and levels as they stand:** any to change before validation (Neon at Lite in particular)?

### The tablet session (Galaxy Tab S4, Chrome)

The build is ready, but I suggest running it **after this review**: a change to the levels would mean running it again. When you do (`docs/performance.md`, "Another device"):

1. On the PC, on this branch: `npm run build`, then `npm run preview -- --host`.
2. Tablet: USB debugging on, plugged in. On the PC open `chrome://inspect/#devices` → Port forwarding → `4173` to `localhost:4173` → Enable.
3. On the tablet open `http://localhost:4173/pianomeister-online/#/bench`, pick **Standard**, run it (about 17 minutes: every level × Study, Classic, Inferno and Crystal), screen on, on the charger, nothing else open.
4. **Download** the result JSON and put it in `test-results/bench/` (or send it to me); I'll add the per-level table to the report.

### Review checklist

- [ ] Level sheets: `levels-classic.jpg`, `levels-study.jpg`, `levels-crystal.jpg`.
- [ ] Fallbacks: `fallbacks.jpg`, `fallbacks-close.jpg`; heads: `heads.jpg`.
- [ ] The Device tab against the mockup (two PNGs) and its six differences.
- [ ] The cold-start numbers.
- [ ] The GPU case: Study fixed; Classic narrowed and kept.
- [ ] Decisions 1–8; questions 1–4.

## Round 2, 2026-12-10: your round-1 answers; Neon and Liquid; the build for the tablet

Approved in round 1: the levels, the heads, and the Smoke, Bubbles and Crystal fallbacks; decisions 1–8 with three qualifiers. Built (`e95b4af` … `afeeeab`); not pushed.

### What changed

| Commit    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e95b4af` | **Migration (answer 1):** v14 gives a max pixel ratio still at the old default 2 the level's value (4 / 1.5 / 1.25 / 1); any other stored value stays. An untouched desktop now reads "High", not "High · modified" (unit test).                                                                                                                                                                                                                                                                                                                                                                        |
| `f23be9b` | **Qualifier to decision 4:** functional e2e runs at Lite with frame rate 60. The idle test is back to its own bar; the frame-cap test sets Auto itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `6e795e1` | **Neon at Lite (change 4a, the fill):** a saturated body and tube, a core only lightly whitened, and a fairly solid alpha however see-through the sustain is, so it no longer goes grey-white. **Liquid (change 4b):** wide, soft, low-contrast swells moving slowly, in place of the zig-zag.                                                                                                                                                                                                                                                                                                          |
| `877a4a2` | **The fake glow along whole notes (change 4a, the halo; qualifier to decision 2):** `FakeGlow` now follows the sustain layers. One quad per note, with a halo around its head (edge glow, Neon, sounding, pulse) and along its tail for a Neon sustain, so 3D and flat heads alike glow. **Keys (answer 2):** a soft halo in each pressed key's lit colour, one instanced draw per key colour (order 6.45, under the key labels). **Compiling (qualifier to decision 8):** stopped, a frame waits (at most 4 s); while playing it never waits, and what isn't built yet is left out of that frame only. |
| `c0454b2` | **Quality select at full width (answer 3):** under its label, as in the mockup (`SettingRow` gains `wide`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `afeeeab` | Brief (110, 132, 136) and the refreshed images.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### For your look

- **`docs/design/m11-phase3/fallbacks-close.jpg`**, High against Lite:
  - **Neon** now reads saturated yellow, red and green, with a halo along the whole sustain.
  - **Liquid** is soft, slow swells.
  - The other three are unchanged, apart from Lite's halo around sounding heads.
- **`levels-crystal.jpg`:** the pressed keys at Lite carry their colour with a soft halo, where they were flat white. The halo spreads less than Ultra's bloom, which also whitens the key itself. I raised it once to 1.5× the look's bloom strength.
- **`device-tab-vs-mockup.png`:** the Quality select now spans the panel like the mockup's. Of round 1's six differences, 2–6 remain.

### Checks

- `npm run check`: passes, 1235 unit tests; 0 lint errors (the 4 warnings in `culling.spec.ts` were there before).
- `npm run test:e2e:affected` (chromium + polish): **164 passed, 0 failed**, 3.7 min (7.6 min in round 1, when the tests ran capped).

### The tablet session: the build is ready

The commit is `afeeeab`. In `docs/performance.md`, "Another device":

1. On the PC, on this branch at `afeeeab`: `npm run build`, then `npm run preview -- --host`.
2. Tablet (Galaxy Tab S4): USB debugging on, plugged in. On the PC, `chrome://inspect/#devices` → Port forwarding → `4173` to `localhost:4173` → Enable.
3. On the tablet, in Chrome, open `http://localhost:4173/pianomeister-online/#/bench`, pick **Standard** and run it:
   - about 17 minutes: every level × Study, Classic, Inferno and Crystal;
   - on the charger, screen on, nothing else open.
4. **Download** the result and put it in `test-results/bench/` (or send it). I'll add the per-level table, which level meets the tablet's target, to the report.

### Next, after your look and the tablet run

3a's full validation once, on a clean build of the exact commit (recorded):

- the long pixel cases on the GPU and in software, every level included;
- the Floor, twice;
- the standard suite on strong and weak-cpu;
- the cold-start numbers again.

Then I stop for your approval before pushing.

### Review checklist

- [ ] `fallbacks-close.jpg`: Neon and Liquid at Lite.
- [ ] `levels-crystal.jpg`: the keys at Lite.
- [ ] `device-tab-vs-mockup.png`: the full-width select.
- [ ] The tablet run at `afeeeab`.

## Round 3, 2026-12-10: the tablet run, Lite on tablets, driftMs, full validation

You looked at round 2 and ran the tablet. The device is a **Samsung Galaxy Tab S4** (Adreno 540, Android 10, Chrome 157), not an S7; every "Tab S7" in the docs now says Tab S4 (`d997a61`: this report, `m11-plan.md`, the Phase 3 plan). `performance.md`, the Phase 3 spec and the roadmap named no model.

### What changed

| Commit    | What                                                                                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `226dda6` | **Lite is the tablet default** until Auto (change 1). The tablet's level values follow it: bloom off, 512 particles, shader detail Minimal, max pixel ratio 1. Unit tests updated (`applyQualityLevel.spec`, `loadSettings.spec`). Brief 110 and the Phase 3 spec say so. |
| `d997a61` | Tab S7 → Tab S4.                                                                                                                                                                                                                                                          |
| `ca317a8` | Roadmap: two-pass sample loading raised (milestone 12), the seam frame's 960 ms on the tablet, and main-thread long tasks on tablets.                                                                                                                                     |

### The tablet, per level

`test-results/bench/bench-tablet-2026-12-10-1938.json`: Standard suite, built from `5195982` (code as `afeeeab`), 105 cells, no flags.

- **The device:**
  - viewport 1138 × 543 CSS px at device pixel ratio 2.25;
  - GPU class weak (Adreno 3xx–5xx);
  - no GPU timer, so GPU time is inferred: CPU time a frame against frame time.
- **fps:** frames a second over the cell. A range covers the four looks and both rounds.
- **Frame:** the median frame interval in ms. 16.6 is the display's 60 Hz and 33.1 is the 30 fps cap; p95 is the median of the cells' p95s.

| Level    | Drawn at (px)       | normal fps  | dense fps   | light / loop / crossfade / pause-resume | idle | Frame median, p95 | Engine CPU median (ms) | Late notes | Longest frame |
| -------- | ------------------- | ----------- | ----------- | --------------------------------------- | ---- | ----------------- | ---------------------- | ---------- | ------------- |
| Ultra    | 2560 × 1221 (×2.25) | 13.9 – 20.5 | 7.6 – 15.9  | 20.7 / 19.2 / 15.8 / 20.4               | 23.5 | 49.7 – 116, 99    | 4.9 – 11.6             | 5          | 497 ms        |
| High     | 1707 × 814 (×1.5)   | 24.4 – 34.3 | 15.0 – 25.8 | 35.9 / 30.2 / 27.3 / 36.3               | 45.8 | 33.1 – 66, 66     | 4.2 – 11.0             | 0          | 414 ms        |
| Balanced | 1422 × 678 (×1.25)  | 31.9 – 43.7 | 20.3 – 23.8 | 32.6 / 35.1 / 30.6 / 41.7               | 51.0 | 16.6 – 50, 50     | 3.8 – 8.6              | 2          | 961 ms (seam) |
| Lite     | 1138 × 543 (×1)     | 26.1 – 30.1 | 23.5 – 28.8 | 27.6 / 29.9 / 27.9 / 29.8               | 30.1 | 33.1, 50          | 3.1 – 5.3              | 12         | 298 ms        |
| Minimal  | 853 × 407 (×0.75)   | 26.2 – 30.1 | 27.1 – 29.6 | 29.4 / 29.9 / 27.7 / 29.1               | 30.1 | 33.1, 50          | 2.7 – 5.4              | 0          | 282 ms        |

Dense, by look (round 1, round 2):

| Level    | Study      | Classic    | Inferno    | Crystal    |
| -------- | ---------- | ---------- | ---------- | ---------- |
| Ultra    | 12.4, 13.8 | 15.5, 15.9 | 11.1, 10.6 | 8.3, 7.6   |
| High     | 20.6, 18.0 | 23.9, 25.8 | 19.8, 17.8 | 15.0, 16.6 |
| Balanced | 20.9, 21.2 | 23.8, 23.1 | 22.5, 21.3 | 20.9, 20.3 |
| Lite     | 24.7, 23.9 | 28.6, 28.8 | 27.8, 26.6 | 23.5, 27.4 |
| Minimal  | 27.1, 27.3 | 28.2, 29.0 | 27.5, 29.5 | 27.8, 29.6 |

**Your reading, checked:**

- **GPU-bound:** yes. The engine's CPU time is 2.7–11.6 ms a frame (median of cells, playing), while frames take 33–116 ms. fps also rises with fewer pixels at every level.
- **Ultra:** yes. It draws 2560 × 1221 at pixel ratio 2.25 (its cap of 4 lets the full 2.25 through) and gets 7.6–20.7 fps playing (23.5 idle). Crystal dense is the low end.
- **High and Balanced:** yes, both are fine in light passages (30–44 fps) and drop to about 20 in dense ones:
  - **Balanced:** 20.3–23.8 in every look.
  - **High:** lower in Crystal (15.0–16.6) and up to 25.8 in Classic.
- **Lite and Minimal hold 30, nearly.** The median frame is 33.1 ms (the cap) in every cell. The average is 26–30 fps, though, because the p95 is one frame late (50 ms):
  - **Minimal** is the steadier: 26–30 everywhere, dense 27–30.
  - **Lite dense** is 23.5–28.8. Study is the low end (about 24), and Crystal round 1 has a 280 ms stall with 10 late notes (below).
  - So "steady 30" fits Minimal; Lite is about 24–30 in dense passages.
- **The tablet's target:** only Lite and Minimal come near 30 everywhere. Lite becomes the default (`226dda6`).

Startup in this run: the song opened at 5.2 s and the first frame came at 11.1 s; the samples loaded at **23.4 s**. Those numbers went to the roadmap with the other two follow-ups.

### driftMs: what it means here (change 2: reported, nothing changed)

**What it measures:** `CellRecorder` reads `AudioContext.currentTime` and `performance.now()` at the start and end of a cell. `driftMs` is (audio seconds elapsed − wall seconds elapsed) × 1000, so −1000 over a 5 s cell means the audio clock advanced only 4 s while 5 s passed. On the PC it stays within ±12 ms (`bench-strong-fv-7b53376`, `bench-weak-cpu-fv-7b53376`).

**On the tablet it is real: the song plays slower than real time.** The transport follows the audio clock (`AudioContextClock.now()` is `context.currentTime`), so the evidence is in how much of the song each cell covered:

- Each cell plays a fixed 5 s of wall time from the same point of the same song. On the PC, a dense cell hands **440 notes** to the sampler.
- On the tablet, it hands 190–410. In every cell, notes ÷ 440 ≈ 1 + driftMs ÷ 5000:

  | Cell                  | driftMs | Notes ÷ 440      | 1 + drift ÷ 5000 |
  | --------------------- | ------- | ---------------- | ---------------- |
  | Study, Minimal, dense | −2804   | 190 ÷ 440 = 0.43 | 0.44             |
  | Study, Ultra, dense   | −2388   | 0.52             | 0.52             |
  | Classic, Ultra, dense | −377    | 0.93             | 0.92             |

- So in the worst cell the song advanced 2.2 s in 5 s.
- `expected` (computed from the song position) equals `handed` in every dense cell, so nothing was dropped; the whole timeline ran slow.

**It is not audio/visual drift.** The picture follows the same clock, so picture and sound stay together:

- the notes' scheduling margins stay positive;
- late notes are near 0, apart from the stalls named above.

What runs slow is the audio clock against the wall clock.

**The likely cause** (not yet proven): Android's audio output misses its render deadlines (underruns). Chrome's `currentTime` counts rendered audio, so each missed buffer stops the clock and is heard as a gap or crackle.

- **Against the graphics:** it isn't driven by the graphics level. Minimal drifts as much as Ultra (−2.8 s in Study dense), and an idle cell, paused, still loses 5–9 %.
- **It comes and goes over time:** from the second crossfade cell through the second pause-resume cell it was about 0 (−63.5 to +0.9 ms), then it rose again (−158, −705, −632, then −530 to −910 in idle).

**What would tell us:**

1. **Your ear** on the tablet: does a dense passage sound slowed, gapped or crackly? If drift is underruns, it should be audible.
2. **A run with sound off** (master volume 0 is still rendered; muting the output device isn't), to see if the voice count matters.
3. **A per-second log** of `currentTime` against `performance.now()` with `context.baseLatency` and `outputLatency`, to see whether the clock stops in steps (underruns) or runs evenly slow.

I would put the measurement on the roadmap as a tablet item for milestone 12 rather than this PR; your call.

**One consequence for the numbers above:** the tablet's dense cells covered less of the song than the PC's (190–410 notes, not 440). So **the dense fps above are flattering**: at real speed a dense passage puts more notes on screen at once.

### Full validation, on a clean build of `ca317a8`

- **The build:** `npm run build` on a clean tree at **`ca317a8`**: 579 files, and the SHA-256 of the sorted file hashes is `497601343de6…44e58`.
  - The code is as at `226dda6`. The later commits are docs only (`d997a61`, `ca317a8`, and this report), and `docs/` isn't part of the build.
  - Every run below used that `dist/`.

| Run                                                   | Result                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Long pixel cases (`PERF_FULL=1`, pixels + exact)      | **32 passed, 1 skipped** (8.2 min). The skipped one is the known Classic GPU case (square heads, ridges, outline, Lite; `fixme`). Every software-WebGL case was 0 px, Lite's square-heads cases included. Study's GPU case passes (fixed in round 1).                                                                |
| Floor (`--preset=floor`, Lite, median ms, two runs)   | idle 58.3, 58.3; normal 66.6, 58.4; dense **183.4, 183.3**. At `7b53376` (Off) it was 58.3 / 58.4 / 233–250: dense is about 50–65 ms a frame cheaper at Lite.                                                                                                                                                        |
| Standard suite, strong (120 Hz)                       | **103 of 105** cells without a dropped frame, both one frame each: Classic Minimal normal (58 ms, a 64 ms long task) and Study Ultra crossfade (the known seam frame). Lite and Minimal draw at their 30 fps cap (median frame 33.3 ms).                                                                             |
| Standard suite, weak-cpu (CPU 4×, 120 Hz)             | **92 of 105**. The 13, each 0.2–2.4 % of frames:<br>• Study's crossfade at every level (the seam frame, 58–92 ms);<br>• Lite dense ×4 (one 50–58 ms frame each, a 54–59 ms long task);<br>• Classic High dense, Inferno High normal and Study Ultra light (25–34 ms, no long task);<br>• Study Minimal idle (75 ms). |
| Cold start (`perf:first-frame`, CPU 4×, medians of 3) | Cold first frame **2399 ms** (848 ms after the song); warm 1649 ms (122 ms after). Round 1: 2359 / 782 and 1933 / 180.                                                                                                                                                                                               |

**Engine CPU looked higher than at `7b53376`, and it is this machine today, not the branch.**

- **What the runs showed:**
  - On strong, 0.7 ms against 0.4 at the same content: High (old Medium) has the same draw calls and triangles in every cell.
  - On weak-cpu it was 3.0–3.6 against 2.0.
- **The check:** a smoke A/B on strong, run now, alternating main (`f9609e3`, Medium) and this branch (High), twice each, on their own clean builds.
- **The result:** main measured normal 0.63 / 0.66 ms, dense 0.65 / 0.63, idle 0.59 / 0.59. This branch measured normal 0.61 / 0.63, dense 0.73 / 0.65, idle 0.58 / 0.61. GPU time was 5.5–7.6 ms for both.
- **Conclusion:** both are equally higher than this afternoon, so the baseline moved, not the code. Weak-cpu rose by the same ratio; I didn't A/B it separately.

### Checks

- `npm run check`: passes, 1235 unit tests.
- `npm run test:e2e:affected` (chromium + polish): **164 passed, 0 failed**, 3.9 min, at `ca317a8`.

### Questions

1. **driftMs:** put the audio-clock measurement (the three steps above) on the roadmap for milestone 12, or look at it before 3b? And did the tablet's dense passages sound slowed or gapped?
2. **Lite at 24–30 in dense passages** on the Tab S4: enough for the tablet default, or should 3b's Auto be allowed to step down to Minimal there?

### Review checklist

- [ ] The per-level table and my check of your reading.
- [ ] The driftMs explanation and question 1.
- [ ] Lite as the tablet default (`226dda6`).
- [ ] The three roadmap items (`ca317a8`).
- [ ] Full validation on `ca317a8`, then approval to push.
