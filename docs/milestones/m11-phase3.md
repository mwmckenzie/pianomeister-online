# Milestone 11, Phase 3 — Quality levels and Auto

Added 2026-12-10. Branch: `feat/m11-phase3-quality`, from `main` (`f9609e3`). Two pull requests: **3a** levels and their cuts, **3b** Auto (probe and governor). Each has its own full validation.

Starting point: the Phase 3 section of `docs/milestones/m11-performance.md`, its two roadmap items (cheaper note heads, cold-start shader compile), and the GPU pixel case folded in by `fix/gpu-square-heads`. Where this spec differs from the brief, this spec wins.

Mockup: `docs/design/m11-phase3/source/QGQuality.dc.html` (design canvas, section 17): the Device tab with the levels, and the "Effects reduced" note in the top band.

## Goal

Make the app smooth on a tablet, a phone, and a PC with no GPU worth the name, without anyone having to understand bloom resolution.
- **One choice:** a Quality level from Ultra to Minimal, plus **Auto**, which picks the level from a short probe and steps down when playback stutters.
- **Looks are untouched.** A look keeps its values; a level only decides how much of it the device draws.

## Today (check and correct in the plan)

- **The preset:** `render.quality`, with Off, Low, Medium and High (`QUALITY_PRESETS`). It sets bloom resolution, particle budget and shader detail. The default is Medium on a desktop and Low on a tablet. It lives on the playfield sidebar's **Device** tab (milestone 11.6, decision 134) with DETAIL and RESOLUTION.
- **Built-in looks** read at Off; bloom only adds (decision 121).
- **Not built yet:**
  - no frame cap;
  - no cheap fill fallbacks;
  - no cheaper heads (2 bevel segments, 300 triangles, at every level since Phase 1b);
  - no level probe or governor;
  - the cold start waits about 1.6 s at CPU 4× for shaders (Phase 1c report).
- **Reduce motion** exists already (Settings → Appearance → Motion, "Follow system", decision 54).

## The levels

Each level adds to the cuts of the one above it. The table is the target; the plan proposes exact values after measuring, and the report pins them with the benchmark's numbers.

| Level | Bloom | Fills | Heads | Cages | Render scale | Frame rate |
|---|---|---|---|---|---|---|
| **Ultra** | full resolution | all | 2 segments | stencil | up to the device pixel ratio | display |
| **High** | half | all | 2 segments | stencil | ≤ 1.5 | display |
| **Balanced** | quarter | fallbacks for Smoke, Liquid, Crystal, Bubbles | 2 segments | stencil | ≤ 1.25 | display |
| **Lite** | fake glow (soft quad per note, no bloom pass) | every fill uses its fallback | 1 segment | stencil | 1.0 | 30 fps |
| **Minimal** | no glow | solid and gradient only | box (12 triangles) | plain quads behind the notes, no stencil | 0.75–1.0 | 30 fps |

- **Particles and shader detail** follow the levels in steps. The plan proposes the values: start from today's presets (High → Ultra, Medium → High, Low → Balanced, Off → Lite and Minimal).
- **Migration:** a stored High becomes Ultra, Medium High, Low Balanced, Off Lite. A device that never chose stays on its default, which becomes **Auto** (3b). Until 3b ships, the default is High on a desktop and Lite on a tablet (Balanced at first; changed after the Galaxy Tab S4 run, round 3 of the report).
- **"· modified"** stays as today: changing a DETAIL or RESOLUTION setting by hand shows "⟨Level⟩ · modified". Auto never touches a hand-changed detail.

### The cuts in detail

- **Fill fallbacks** (from the Phase 2 brief): Smoke → Gradient with a soft edge; Bubbles → Gradient with a few static dots; Liquid → Gradient with a moving highlight; Crystal → Gradient with a facet texture. The plan lists every fill and its fallback (Neon and Hot core too). Each fallback keeps the fill's colours and reads as the same look in spirit; the report shows each fill next to its fallback.
- **Fake glow at Lite:** a soft additive quad per glowing note (instanced, one draw), no bloom passes.
- **Heads:**
  - **Lite:** 1 bevel segment (108 triangles), Phase 1b's candidate.
  - **Minimal:** a 12-triangle box with the bevel in the shader (the normal bends near the edges).
  - **Remove the depth tie** (the GPU pixel case, `docs/reports/fix-gpu-square-heads.md`): the ridge's translucent top and its opaque sides must never write depth at the same pixels. Try the top without depth write, drawn after the sides, first; a polygon offset between them second. This applies at every level. Then remove the two `test.fixme` marks (`KNOWN_GPU_FAILURES`). The Classic case (tied to the cage layers at a refill) gets its layer-by-layer look; if its cause isn't found, keep its mark and say so.
- **Cages at Minimal:** plain translucent quads behind the notes; no stencil pass and no note mask.
- **Frame cap:** 30 fps at Lite and Minimal, with the visual position from the audio clock as now (a capped frame never delays a note). Also a setting (below).

## Device tab (mockup QGQuality)

- **Quality:** a select, not a segmented control (six options don't fit 380 px): Auto, Ultra, High, Balanced, Lite, Minimal. With Auto: "Auto · Balanced on this device" and, after a step down, "Auto · Lite for now (playback stuttered)".
- **The line under it** says what the level does, for example "Balanced: quarter-resolution bloom, simpler Smoke, Liquid, Crystal and Bubbles".
- **New rows:** **Frame rate** (Auto, 60, 30; Auto = the level's) and **Lower quality automatically when playback stutters** (on by default; only with Auto, 3b).
- **Reduce motion** isn't duplicated: a link "Motion settings…" to Settings → Appearance → Motion.
- DETAIL and RESOLUTION stay as they are.

## Auto (3b)

- **The probe:**
  - Runs on first start (and when the browser's GPU string changes) while Home shows: about 2 s of the benchmark scene rendered off screen, at each level from High down, stopping at the first that fits the budget.
  - A software renderer starts at Minimal without probing; a known weak integrated GPU starts at Lite.
  - The result is stored per device (local storage, never in a backup). The Device tab can **Run the check again**.
- **The governor:**
  - watches the rolling p90 frame time over 3 s of playback;
  - after p90 is over budget for 3 s, steps down one level at the next pause, loop restart, song change or crossfade seam, never in the middle of a phrase;
  - steps back up only after 30 s comfortably under budget, and only when stopped;
  - never more than one level at a time, and never above the probed level;
  - off when the player picks a level by hand.
- **The budget:** the frame rate's (16.7 ms at 60, 33.3 ms at 30), with the frame-time measure the benchmark uses.
- **The note** "Effects reduced for smooth playback": once per session, in the top band (design rule 1), fading after a few seconds; clicking it opens the Device tab.

## Cold-start shader compile (3a)

- Compile the playfield's programs in the background while Home shows (`compileAsync`, with `KHR_parallel_shader_compile` where available), for the current level and look, so the player's first frame finds them ready.
- When the level or look changes later, compile the new programs before switching, so a fill's first appearance doesn't stutter.
- **Measure:** time to first frame at CPU 4×, cold and warm, before and after (today about 1.6 s cold, 0.25 s warm).

## Brief

- **Decision 110** (quality presets) rewritten for the five levels and Auto.
- **New decision 136, Quality levels and Auto:** the table, the migration, the probe, the governor, the note.
- **Decision 121:** built-ins read at Minimal as they did at Off; the fake glow and fallbacks only simplify.

## Tests

- **Unit:**
  - the level table (each level's values; each level never more than the one above);
  - the migration from Off/Low/Medium/High;
  - "· modified" against a level;
  - the governor as a pure function over frame-time series: steps down only at a safe point, one level at a time, steps up only after 30 s and when stopped, never flaps on noisy series;
  - the probe's decision from measured times;
  - fill fallback selection.
- **e2e:** the Device tab (select, the line, frame rate, the probe's result shown, Run the check again); the note appears once per session; the frame cap holds 30 fps at Lite.
- **Pixels:**
  - every level renders, on software WebGL exactly and on the GPU within noise;
  - the GPU pixel case passes with the depth tie removed (the `fixme` marks gone);
  - a sheet per level for Classic, Study and one heavy-fill look (Crystal or Smoke) at the same frame, for my review.
- **Benchmark:**
  - per tier (strong, weak-cpu, the Floor): which level Auto lands on, and that level's p50/p90 against its budget;
  - the governor never changes more than once per song in the benchmark scenario.
- **Exit (from the brief):** on each reference tier, Auto lands on a level that meets the tier's target, and the governor never flaps.

## Process

- **Plan first** (`docs/milestones/m11-phase3-plan.md`), with questions at the end, then stop for my review.
- **3a, then 3b,** each with the fast loop while iterating and full validation once before its PR, on a clean build of the exact commit, with the commit id recorded.
- **Stop for my review** of the level sheets and the fallbacks before 3a's validation.
- Commits are fine; push only with my approval.
