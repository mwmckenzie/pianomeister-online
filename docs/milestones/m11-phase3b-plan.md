# Milestone 11 Phase 3b plan: Auto (the probe, the governor, the note, the Device tab)

Spec: `docs/milestones/m11-phase3.md`, "Auto (3b)" and "Device tab". Mockup: `docs/design/m11-phase3/source/QGQuality.dc.html`, the Auto states. 3a (the levels) is merged (#50).

**Validation is on the PC tiers only:** strong, weak-cpu and the Floor. The tablet is the last roadmap item, "Tablet validation (Galaxy Tab S4)".

## 0. Today

- **Levels:** `render.quality` is one of the five levels. Picking one writes its DETAIL and RESOLUTION values (`applyQualityLevel`), and a later hand change shows "· modified" (`isQualityModified`).
- **Where the level is read:** the engine reads `render.quality` for what it draws (fills, heads, cages, glow, frame cap) and the cost keys for the rest.
- **Defaults:** High on a desktop, Lite on a tablet.
- **Settings are stored whole,** so nothing records whether a stored level was chosen or only the default.
- **`classifyGpu`** (`src/core/bench`) already sorts renderer strings into software, weak, mainstream, strong and unknown.
- **The benchmark** has the five levels, the clock trace, and real, inaudible audio on the PC.
- **The frame cap** (`frameDue`), shader compiling ahead (`compileAhead`, never waiting while playing), toasts with actions, and the sidebar requests (`settingsTabRequest`, `sidebarSection`) all exist.

## 1. Settings

- **`render.quality`** gains `'auto'` (a `QualityChoice` = `'auto' | QualityLevel`). `render.quality` stays a device key.
- **`render.autoStepDown`** (new device key, default on): "Lower quality automatically when playback stutters". Shown only with Auto.
- **Two levels under Auto, neither stored in settings:**
  - **The probed level:** what the probe picked, stored per device (below).
  - **The current level:** the probed level, or one step under it after the governor stepped down. Held for the session only.
- **Under Auto, the details stored are the probed level's.** When the probe's result arrives or Auto is chosen, `applyQualityLevel` writes them, as a level choice does today.
- **A governor step changes what the engine gets, not what is stored.**
  - The engine gets `stepRender(render, probed, current)`: every cost key still equal to the probed level's value takes the current level's; a hand-changed key stays.
  - So "Auto never touches a hand-changed detail" holds, and "· modified" compares against the probed level as it does against a chosen one.
- **The engine's level:** what today reads `render.quality` reads the current level instead (`effectiveLevel`), so the draw choices (fills, heads, glow, cages, frame cap) follow a step.
- **The probe's record:** `localStorage['pianomeister.qualityProbe']` = `{ gpu, level, at, measured }`. It lives outside the settings, so it's never in a look, stage or backup. A different GPU string means no result.
- **Defaults and migration (v15):**
  - **Desktop:** the default becomes Auto.
  - **A stored level equal to the device's default and unmodified** becomes Auto: High on a desktop, or Lite on a tablet if question 1 makes Auto the tablet default. Since 3a, settings are stored whole, so "never chose" can't be told from "chose the default"; this rule treats both alike.
  - **Any other stored level** stays as chosen.

## 2. The probe

- **Where to start** (pure, unit-tested, from the renderer string and `classifyGpu`):
  - **Software** (SwiftShader, llvmpipe, WARP): Minimal, without probing.
  - **Weak:** probe Lite, then Minimal. Covers Intel HD/UHD, Iris (older), Adreno 3xx–5xx, Mali 4xx/T/G3x/G5x, PowerVR and Apple A11-.
  - **Anything else, unknown included:** probe High, Balanced, Lite, then Minimal.
  - **Ultra is never probed;** it stays a hand choice (3a answer 8).
- **How it measures:**
  - The real engine draws the benchmark's dense moment of long-demo (as the bench's dense cell, frozen time) into an off-screen target at the canvas's size and pixel ratio for the level.
  - Each frame ends with a one-pixel read, so the time covers CPU and GPU.
  - Per level: compile first (`compileAhead`), drop 5 warm-up frames, then about 2 s of frames.
  - **The verdict** (pure, unit-tested): a level fits when its p90 is within 80 % of its budget.
  - **The budget:** 16.7 ms at the display's rate, or 33.3 ms at a 30 fps level (the Frame rate setting can override either).
  - **The result:** the first level that fits, from the start down. If none fits, the last one tried (Minimal).
- **When:**
  - on first start, and when the GPU string differs from the record;
  - while Home shows: the scene behind Home is blurred, and the probe draws off screen anyway;
  - when the player opens without Home (Home on new session off), at the first moment it's stopped and idle for 1 s (question 2);
  - **"Run the check again"** on the Device tab runs it on demand.
- **Constraints:**
  - It never runs while playing, and stops (result discarded) the moment playback starts.
  - **Until a result exists,** Auto uses the start level's first candidate (High, Lite or Minimal).
  - **Cost:** about 2–8 s of off-screen drawing, once per device.

## 3. The governor

A pure function in `src/core/quality/` over frame intervals and playback events, returning state and an action. It runs only with Auto and `autoStepDown` on.

- **The measure:** the rolling p90 of frame intervals over the last 3 s of playing, the measure the benchmark uses. Paused and stopped frames don't count.
- **Over budget:** p90 above 1.25 × the budget, so above 20.8 ms at 60 or 41.7 ms at 30.
  - A missed vsync shows as a doubled interval, so a p90 over 1.25× means more than 10 % of frames missed.
  - A p90 just over 16.7 (timer jitter) doesn't count (question 3).
- **Step down:**
  - **When:** after 3 s over budget, one level is due.
  - **Where:** it happens at the next safe point: a pause, a loop restart, a song change or a crossfade seam. Never mid-phrase.
  - **Limits:** one level at a time, and never below Minimal.
- **Step up:**
  - **Only while stopped,** after 30 s of playing comfortably under budget (p90 under 70 % of it), and never above the probed level.
  - **At a 30 fps level** the interval is the cap, so "comfortably under" can't be seen. There it means 30 s without a frame over 1.25 × the budget, and the step goes back toward a level the probe already passed.
- **No flapping:**
  - **Back-off:** a step up followed by a step down within the same song doubles the time needed for the next step up (30 → 60 → 120 s).
  - **Per song:** at most one change.
  - **Unit tests** on noisy, recorded and synthetic series show no flapping.
- **Off with a hand-picked level,** and off with the checkbox. Turning the checkbox off returns to the probed level at the next stop.

## 4. The note

- **The text:** "Effects reduced for smooth playback", a toast in the top band (design rule 1), at the first step down in a session only.
- **It fades** after the usual toast time. Its action, **Device settings**, opens the playfield sidebar on the Device tab with Quality in view (the existing sidebar requests).
- **Session only:** a step down in a later session shows it again.

## 5. The Device tab (mockup QGQuality)

- **The Quality select** gains **Auto** first, with its hint "picks the level for this device".
- **The line under it:**
  - **Auto:** "Auto · Balanced on this device", then the level's line ("Balanced: quarter-resolution bloom, …").
  - **After a step down:** "Auto · Lite for now", in warning colour. Its reason line: "Playback stuttered, so effects are reduced: soft glow instead of bloom, simple fills, 30 fps. Goes back up when stopped and smooth."
  - **While the probe runs:** "Auto · checking this device…"
  - **With a hand change:** "Auto · Balanced · modified".
- **"Lower quality automatically when playback stutters":** the checkbox row, under Frame rate, only with Auto.
- **"Run the check again":** a link next to "Motion settings…", as in the mockup. While it runs it reads "Checking…"; it's disabled while playing.
- **Reports:** the report shows the tab next to the mockup's three Auto states, at the same size and in the same state, with every difference called out.

## 6. The benchmark

- **A new `auto` suite**, per tier, about 3 minutes:
  1. **The probe,** as the app runs it: the level picked, each level's p90 and budget, and the time taken.
  2. **The governor scenario,** at Auto, from the probed level:
     - long-demo's dense stretch, Canon and a playlist crossfade, about 90 s of playing with a pause and a loop;
     - recorded: every level change with its time and reason, and the p50/p90 at each level against its budget.
- **The result** gains an optional `auto` section, so older files still read.
- **`bench:render --suite=auto`** runs it, and the text summary shows the probed level and the changes.
- **The exit, per tier:**
  - **strong and weak-cpu:** Auto lands on a level that meets the tier's target (strong: 60 fps, p99 < 20 ms; weak: steady 30 fps or better, p95 < 34 ms, < 1 % dropped), with at most one change per song;
  - **the Floor:** Auto picks Minimal without probing. The Floor's own target (a steady 30 fps at Minimal) isn't met today: Lite's dense frame was 183 ms in 3a. 3b doesn't change that, and the report says so.

## 7. Tests

- **Unit (core):**
  - the start rules from renderer strings;
  - the probe's verdict from measured times;
  - `stepRender`, with hand changes kept;
  - `effectiveLevel`;
  - the governor over synthetic and recorded series: it steps down only at safe points, one level at a time; it steps up only when stopped, after 30 s, never above the probed level; back-off; one change per song; no flapping on noise; capped levels;
  - migration v15;
  - the probe record (another GPU means none);
  - "· modified" and the line under Auto.
- **e2e:**
  - the Device tab with Auto: the select, the line, the checkbox shown only with Auto, Run the check again;
  - a forced step down: "Lite for now" and the note once per session;
  - the note's action opening the Device tab;
  - the frame-cap test kept.

  A test seam (`?quality-probe=<level>` and a governor nudge, test builds only) keeps these fast and deterministic.

- **Visual:** the Device tab's three Auto states against the mockup.
- **No new pixel cases:** Auto draws only the existing levels, and their pixel cases from 3a stand.

## 8. Order of work, and validation

1. The core: types, `stepRender`, `effectiveLevel`, start rules, probe verdict, governor, migration v15, with unit tests.
2. Engine and app wiring: the current level to the engine, the governor fed from frames and playback events.
3. The probe in the app: off-screen measurement, scheduling, the record.
4. The Device tab and the note, with the mockup comparison.
5. The `auto` benchmark suite.
6. e2e and the visual shots.
7. **Stop for your review** of the Device tab against the mockup, and of the governor on the PC tiers' traces.
8. **Full validation once,** on a clean build of the exact commit (recorded):
   - the long pixel cases;
   - the Floor twice;
   - the standard suite on strong and weak-cpu;
   - the `auto` suite on strong, weak-cpu and the Floor, twice each;
   - cold start;
   - all with the quiet audio default.

**The fast loop** (`perf:fast`) runs every iteration of steps 2–3.

- **Branch:** `feat/m11-phase3b-auto`, from main once #51 (the clock) is merged. Until then, from `feat/m11-phase4-clock`, rebased after.
- **Brief:**
  - **110:** Auto is the default; a device that kept its default moves to Auto.
  - **136:** the probe, the governor's numbers and the note.

## Questions

1. **The tablet's default:** Auto now (the weak start rule starts an Adreno 540 at Lite and lets it reach Minimal), or Lite until the tablet validation at the end of the roadmap? I'd keep **Lite on tablets until then**, since the probe and governor would ship there untested; desktops get Auto now.
2. **No Home on start:** probe at the first stopped, idle second (off screen, invisible), or only while Home shows and from the Device tab? I'd probe at the first idle second.
3. **"Over budget" at 1.25 × the budget's p90** (not 1.0×, which timer jitter at 60 Hz would trip): agreed?
4. **Migration:** treat an unmodified stored default (High on a desktop) as "never chose", and move it to Auto? A user who deliberately picked High, which is also the default, would move too.
5. **The probe's scene:** long-demo's dense moment, frozen, at the canvas size. Or Canon (the default song), which is lighter and so would pick higher?

## Answers (Matt, 2026-12-10)

1. Tablets keep Lite until the tablet validation; desktops default to Auto.
2. With Home not shown, the probe runs at the first idle second while stopped.
3. Over budget is 1.25 × the frame budget.
4. Moving a stored, unchanged High to Auto is acceptable.
5. The probe's scene is long-demo's dense moment, judged against the full budget (1.0×), not 80 %: the dense passage is already the margin, and the governor handles worse passages.
