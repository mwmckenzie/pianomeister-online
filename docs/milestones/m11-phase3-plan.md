# Milestone 11 Phase 3 plan: quality levels and Auto

Spec: `docs/milestones/m11-phase3.md`. Mockup: `docs/design/m11-phase3/source/QGQuality.dc.html`. Branch `feat/m11-phase3-quality` from `main` at `f9609e3`.

- **3a** (levels and their cuts) and **3b** (Auto: probe and governor) are separate pull requests, each with its own full validation.
- No code until this plan is approved. Questions are in §10.

## 1. Today, checked against the code

The spec's "Today" section is right. Corrections and additions:

- **The preset sets three cost keys:** `render.quality` (Off / Low / Medium / High) sets only bloom resolution, particle budget and shader detail (`QUALITY_PRESETS`):

  | Preset | Bloom   | Particles | Shader detail |
  | ------ | ------- | --------- | ------------- |
  | Off    | off     | 512       | minimal       |
  | Low    | quarter | 1,024     | low           |
  | Medium | half    | 2,048     | medium        |
  | High   | full    | 4,096     | high          |
  - **Defaults:** Medium on a desktop, Low on a tablet (`tabletDefault`).
  - **The resolution settings aren't set by the preset:** auto scale on, render scale 1, max pixel ratio 2, anti-aliasing MSAA, all set by hand.

- **Shader detail** sets the noise octaves (`uOctaves`, used by Smoke) and the key light: spill needs Low, cones need Medium (decision 110). Today's Off and Low already lose cones; Off loses spill too.
- **Fills:** 10 of them (`NoteFill`), used by note heads, sustains, the pedal cage and both hand cages:
  - **cheap:** Solid, Gradient, Hot core, Outline, Diagonal stripes;
  - **moderate:** Neon (several bands and a flicker);
  - **heavy:** Smoke (noise up to 3 octaves), Crystal and Bubbles (a 3×3 cell loop per pixel), Liquid (a three-ripple loop).
- **Heads:** 2 bevel segments at every level (`HEAD_ROUNDED_SEGMENTS = 2`, 300 triangles a head).
  - **Ridges** (raised black sustains) are always square.
  - **The triangle count** follows the heads: Off draws 99k triangles on a normal passage (463k dense) against about 160k (700k) at Low and above, from the standard suite on `7b53376`.
- **Reduce motion** is `appearance.motion`: Follow system / Full / Reduced (decision 54), not on/off.
- **Built into every level already:** the frame loop draws on demand; the hit line and particles follow the audio clock.
- **Not built:** a frame cap, fill fallbacks, cheaper heads, a probe or governor. All confirmed: nothing in `src/` for them.
- **The cold start** (about 1.6 s at CPU 4× before the first frame) is from the Phase 1c report.
- **The performance brief** (`m11-performance.md` Phase 3) lists three things this spec drops, and the code agrees:
  - "no shadows or reflections" at Lite: the playfield has neither (only key and label shading);
  - "reduced camera motion" at Minimal: the camera doesn't move; Reduce motion already covers the scene's motion;
  - a separate `perf.renderScale` setting: RESOLUTION stays as is.
- **The benchmark** runs the four presets (the standard suite: looks × Off / Low / Medium / High). Its cells and history use the preset names (§7).
- **Baseline cost** (standard suite and the Floor on `7b53376`):
  - **On the RTX 4090** every preset costs nearly the same GPU time: 4.4–4.9 ms (strong) and 6.2–6.8 ms (weak-cpu), always at the display's rate.
  - **The Floor** (no GPU, CPU 4×) at Off: Study normal 58 ms a frame, dense 233 ms. That's where the cuts matter (triangles and fill cost), so the Floor, not the GPU tiers, will show the levels apart.

## 2. The level table (proposed values)

Each level sets the device keys below. "Set" means what a level puts in place when chosen. A hand change afterwards shows "⟨Level⟩ · modified", as today.

|                   | **Ultra**        | **High**   | **Balanced**              | **Lite**                      | **Minimal**                          |
| ----------------- | ---------------- | ---------- | ------------------------- | ----------------------------- | ------------------------------------ |
| Bloom resolution  | full             | half       | quarter                   | off (fake glow)               | off (no glow)                        |
| Glow              | bloom            | bloom      | bloom                     | **fake glow**                 | none                                 |
| Particle budget   | 4,096            | 2,048      | 1,024                     | 512                           | 256                                  |
| Shader detail     | high             | medium     | low                       | minimal                       | minimal                              |
| Fills             | all              | all        | fallbacks for the 4 heavy | every fill's fallback         | Solid and Gradient only              |
| Heads             | 2 segments       | 2 segments | 2 segments                | **1 segment** (108 triangles) | **box** (12 triangles, shader bevel) |
| Cages             | stencil          | stencil    | stencil                   | stencil                       | **plain quads**, no stencil, no mask |
| Max pixel ratio   | 4 (the device's) | 1.5        | 1.25                      | 1.0                           | 1.0                                  |
| Render scale      | auto             | auto       | auto                      | auto                          | **0.75** (auto off)                  |
| Frame rate (Auto) | display          | display    | display                   | **30**                        | **30**                               |

- **Particles and shader detail** follow the spec's mapping from today: High → Ultra, Medium → High, Low → Balanced, Off → Lite. Minimal halves Lite's particles to the slider's minimum, 256 (question 2).
- **Max pixel ratio and render scale join the level.** The spec's render-scale column needs the level to set them, and the mockup shows Balanced at 1.25×. They stay hand-adjustable, as today (question 1).
- **Anti-aliasing isn't set by any level.** It stays the device's own (MSAA by default); Minimal could set Off (question 3).
- **Never more than the level above:** a unit test checks every column is non-increasing down the table.
- **Pinned after measuring:** the values are proposals. The report pins them with each level's numbers on strong, weak-cpu and the Floor.

### Migration (settings v14)

- **A stored preset maps:** High → Ultra, Medium → High, Low → Balanced, Off → Lite.
- **A hand-changed preset** ("· modified") keeps its hand-set details and maps the same way, so it shows "⟨Level⟩ · modified".
- **A device that never chose** gets the new default: **High** on a desktop, **Balanced** on a tablet, until 3b; then **Auto**. (Round 3: Lite on a tablet, after the Tab S4 run.)
- **Max pixel ratio and render scale aren't touched** by the migration, so nobody's resolution changes on upgrade. They take a level's values only when a level is picked.

## 3. Fill fallbacks

Every fallback keeps the fill's colours and reads as the same look in spirit:

| Fill             | Balanced                                                                | Lite                                                                    | Minimal  |
| ---------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------- |
| Solid            | Solid                                                                   | Solid                                                                   | Solid    |
| Gradient         | Gradient                                                                | Gradient                                                                | Gradient |
| Hot core         | Hot core                                                                | Hot core (already cheap)                                                | Gradient |
| Outline          | Outline                                                                 | Outline (already cheap)                                                 | Solid    |
| Diagonal stripes | Stripes                                                                 | Stripes (already cheap)                                                 | Solid    |
| Neon             | Neon                                                                    | **Neon, flat:** the tube and core without the flicker or the haze bands | Gradient |
| **Smoke**        | **Gradient with a soft edge**                                           | the same                                                                | Gradient |
| **Liquid**       | **Gradient with a moving highlight** (one band, no ripple loop)         | the same                                                                | Gradient |
| **Crystal**      | **Gradient with a facet texture** (a small tiled texture, no cell loop) | the same                                                                | Gradient |
| **Bubbles**      | **Gradient with a few static dots** (a fixed pattern, no cell loop)     | the same                                                                | Gradient |

- **How:** each fallback is a cheap branch of `NOTE_FILL_GLSL`. The level maps the look's fill to the drawn one before it reaches the shader (`noteStyle`), so looks never change.
- **The same mapping** applies to the pedal cage's and the hand cages' fills.
- **The report** shows each fill next to its fallback, at the same frame.

## 4. The other cuts

- **Fake glow (Lite):**
  - **What:** one instanced layer of soft additive quads, one per glowing head, in a single draw, with no bloom passes.
  - **A head glows** when it's sounding, has an edge glow, or has the Neon fill.
  - **Look:** each quad takes the note's colour and the look's bloom strength.
  - **Lines** (now line, borders, octaves) already draw their own glow in their shaders, so they're unchanged.
  - **Held glow and particles** stay as they are (with the level's particle budget).
  - It goes into the playfield order (decision 132) just above the heads (question 4).
- **Heads:**
  - **Lite:** 1 bevel segment, Phase 1b's candidate (108 triangles).
  - **Minimal:** a 12-triangle box with the bevel in the shader; the normal bends near the edges, so it reads rounded in the light.
  - **Ridges** stay square boxes at every level.
- **The depth tie, at every level** (`docs/reports/fix-gpu-square-heads.md`):
  - **The change:** the ridge's opaque sides draw first and write depth; its translucent top draws after them without writing depth, as a second draw of the same instances.
  - **If that doesn't remove it:** a polygon offset between top and sides.
  - **Then** remove the `test.fixme` for Study.
  - **Classic** gets its layer-by-layer look at the cage border (pedal, left hand, right hand). If its cause isn't found within that look, its mark stays and the report says so.
- **Cages at Minimal:** the slices drawn as plain translucent quads behind the notes, with no stencil pass and no note masks. A translucent note may then show a cage's tint through it, which is accepted at Minimal.
- **The frame cap:**
  - **How:** the engine's loop skips a requested frame when less than the cap's interval has passed since the last drawn one (with 1 ms tolerance).
  - **Every drawn frame** reads the position from the audio clock, as now, so a capped frame never delays a note.
  - **The setting:** `render.frameRate`, Auto / 60 / 30, a device key. Auto = the level's.
  - **The benchmark** measures against the cap's interval, so 33.3 ms at 30.

## 5. The Device tab (mockup QGQuality)

- **Quality:**
  - a select (`SelectField`), each option with its short line under it, as the mockup's menu: "full bloom, every effect", "half-resolution bloom", "quarter bloom, simpler heavy fills", "soft glow, simple fills, 30 fps", "no glow, plain fills, 30 fps";
  - Auto first from 3b;
  - `SelectField` gains an optional hint per option.
- **The line under it** says what the level does, for example "Balanced: quarter-resolution bloom, simpler Smoke, Liquid, Crystal and Bubbles."
  - **3b's Auto:** "Auto · Balanced on this device".
  - **After a step down:** "Auto · Lite for now" in warning colour, with its reason line.
- **Frame rate:** Auto / 60 / 30 (segmented).
- **Lower quality automatically when playback stutters:** a checkbox, on by default, shown only with Auto (3b).
- **"Motion settings…"** opens Settings → Appearance → Motion. **"Run the check again"** comes in 3b.
- **DETAIL and RESOLUTION** stay as they are.

## 6. Auto (3b)

- **Software renderers** (renderer string: SwiftShader, llvmpipe, Microsoft Basic Render) start at Minimal without probing.
- **Known weak integrated GPUs** start at Lite, then probe from there:
  - Intel HD / UHD (not Iris Xe or Arc);
  - Mali-G5x and older;
  - Adreno 5xx and older;
  - PowerVR.
- **The probe:**
  - **When:** while Home shows, on first start and when the GPU string changes.
  - **What:** about 2 s of the benchmark scene, rendered off screen, at each level from High down.
  - **Stops** at the first level whose p90 fits its budget with a 20 % margin.
  - **Stored** per device in localStorage, keyed by the GPU string, never in a backup.
  - **Ultra** is only chosen by hand.
- **The governor:** a pure function over frame times and playback events, unit-tested on recorded and synthetic series.
  - rolling p90 over 3 s;
  - steps down one level after 3 s over budget, at the next safe point (pause, loop restart, song change, crossfade seam);
  - steps up only after 30 s comfortably under budget (p90 under 70 % of the budget), and only while stopped;
  - never above the probed level, and off with a hand-picked level.
- **The note:** "Effects reduced for smooth playback", once per session in the top band (design rule 1). It fades after a few seconds, and clicking it opens the Device tab.

## 7. Cold start, benchmark, brief

- **Cold start (3a):**
  - while Home shows, `renderer.compileAsync` compiles the playfield scene for the current level and look, using `KHR_parallel_shader_compile` where it's available;
  - a level or look change compiles before it switches;
  - **measured:** time to first frame at CPU 4×, cold and warm, before and after.
- **Benchmark:**
  - the suites' quality cells become the five levels;
  - comparing with older runs maps the old names as the migration does (High → Ultra, …);
  - 3b adds "which level Auto lands on" per tier, and a governor scenario (one change per song at most).
- **Brief:** decision 110 rewritten; new decision 136; 121 updated (built-ins read at Minimal as they did at Off).

## 8. Tests

As the spec lists, plus:

- the level table non-increasing;
- the migration, hand-changed details included;
- `render.frameRate`, and the frame cap as a pure "draw this frame?" function;
- fallback mapping for every fill at every level, cages included;
- the ridge's two draws (sides then top);
- **3b:** software and weak-GPU detection from renderer strings, and the governor never flapping on noisy series.

**e2e:**

- the Device tab: select, its line, frame rate, Motion settings…;
- 3b: the probe's result, Run the check again, the note once per session;
- the cap holding 30 fps at Lite.

**Pixels:**

- every level on software WebGL exactly and on the GPU within noise;
- the Study GPU case passing with the fixme removed;
- a sheet per level for Classic, Study and Crystal at the same frame.

## 9. Order of work

**3a, in small commits:**

1. The level table, settings v14 and the migration (core, unit tests).
2. The frame cap and the `render.frameRate` setting.
3. Fill fallbacks (shader branches, mapping, a fill-and-fallback sheet).
4. Heads at 1 segment and the box.
5. The ridge's depth tie, then the Classic look.
6. Cages at Minimal.
7. The fake glow.
8. The Device tab.
9. Cold-start compile.
10. Benchmark cells.

Then: **stop for your review of the level sheets and the fallbacks**; then 3a's full validation and PR.

**3b:** the probe, the governor, the note, the Device tab's Auto states, the benchmark additions; full validation and PR.

## 10. Questions

1. **Max pixel ratio and render scale in the level:** should picking a level set max pixel ratio (4 / 1.5 / 1.25 / 1.0 / 1.0) and, at Minimal, render scale 0.75 with auto off? The spec's column suggests so, and the mockup shows 1.25× at Balanced. Both stay hand-adjustable, with "· modified".
2. **Particles:** Minimal at 256, half of Lite's 512? The spec maps Off to both Lite and Minimal (512).
3. **Anti-aliasing:** keep it out of the levels (the device's own, MSAA by default), or have Minimal set Off?
4. **Fake glow:** a head glows when it's sounding, has an edge glow, or has the Neon fill. Anything else, or less, such as sounding only?
5. **Neon at Lite:** "flat" Neon (the tube and core, no flicker or haze bands) rather than a jump to another fill? At Minimal it becomes Gradient.
6. **Minimal's fill rule:** "Solid and Gradient only" makes Hot core and Neon Gradient, and Outline and Stripes Solid. OK?
7. **The look preview** (performance brief: "a look editor preview shows the look at the current quality, with a note when the look's effects are reduced"): out of scope, since the spec doesn't name it?
8. **Ultra in Auto:** the probe starts at High and never picks Ultra, which stays a hand choice. Confirm?
9. **Benchmark history:** old JSON runs keep their preset names, mapped when compared (High → Ultra, …). OK, or start new baselines per level?

## 11. Answers (plan approved, 2026-12-10)

1. **A level sets max pixel ratio,** and render scale 0.75 (auto off) at Minimal. A hand change afterwards shows "· modified", like the other details.
2. **Particles at Minimal:** 256.
3. **Anti-aliasing:** off at Minimal only; the other levels set MSAA.
4. **Fake glow:** sounding, edge glow, or the Neon fill, confirmed.
5. **Neon at Lite:** drawn flat, keeping its colours.
6. **Minimal's fill mapping:** OK.
7. **The look preview** at the current quality is out of scope; it goes to the roadmap.
8. **Auto never picks Ultra:** confirmed.
9. **Benchmark history:** old runs keep their preset names, with no automatic mapping; new baselines per level (Lite isn't Off any more).

**Addition:**

- **A tablet measurement:** the 3a report includes the Galaxy Tab S4 (Chrome) per level, using "Another device" in `docs/performance.md`.
- **The reviewer runs the tablet session;** I say when the build is ready and what to run.

**Order** as in §9. Stop for review of the level sheets and the fallbacks before 3a's full validation.
