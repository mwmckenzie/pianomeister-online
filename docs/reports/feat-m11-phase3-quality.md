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

### The tablet session (Galaxy Tab S7, Chrome)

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
