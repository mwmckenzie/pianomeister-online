# Milestone 11 Phase 1d plan: the protected zone, finer slider steps

Branch `feat/m11-ui-zone`. Two roadmap items: "Protected-zone fixes" (design rule 1, brief decision 131) and "Finer slider steps". Screenshots are in `m11-phase1d/`: `before/` is `main`; `after/` is a throwaway prototype (reverted) of the full-page layout and the top toast, all at 1440 × 900.

## What the screenshots show

| Shot                           | Before (`main`)                                          | After (prototype)                                                           |
| ------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------- |
| `toast.png`                    | the Undo toast on the keyboard                           | top centre, over the far end of the highway                                 |
| `settings.png`                 | a 980 × 620 window over the playfield and the panel      | a full page: the scene frozen and blurred underneath, as in the loop editor |
| `picker.png`                   | a 1180 × 640 window over the playfield                   | the same full page                                                          |
| `before/canon-1024.png`        | Canon (4/4) at 1024 × 768, default look-ahead (10 beats) | —                                                                           |
| `before/loop-popover-1024.png` | the loop popover (320 × 342) over the highway's middle   | —                                                                           |

**Finding, from the Canon shot:** in 4/4 at the default look-ahead, two bars are 8 of the highway's 10 beats. At 1024 × 768 the zone then reaches **y ≈ 100–167** (bar start to mid-bar), and the highway is about 480 px wide there. Above the zone, the top band holds a toast (24–74 px), but nothing taller: not the loop popover (342 px), not a dialog. At 1440 × 900 it is similar (Minuet 3/4: zone top about y 270; Canon higher). The plan below follows from this. Question 1 asks you to confirm it.

## 1. Protected-zone fixes

### The zone, measured

- **Engine:** a new `engine.protectedZone()` returns the zone in CSS pixels, from the camera:
  - the highway from the hit line up to **two bars ahead of the playhead** (or the look-ahead's end, if that is nearer), across the keyboard's width;
  - plus the keyboard's screen box.
- **The highway part is a trapezoid.** The keyboard's width, carried up the highway in perspective, narrows towards the top. A rectangle around it would also cover the side gutters and the HUD columns, which the rule allows for UI (question 2).
- **Seam:** exposed as `pianomeisterZone()` under `?stats=1`, and as a reactive value in the player, so tooltips can check it (below).

### Fixes

| Violation                                                              | Fix                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Toasts** (`ToastHost`): bottom centre                                | Top centre, 24 px below the top, under the timeline. Swipe to dismiss turns upward.                                                                                                                                                                                                                                                                                                                             |
| **Settings window**, **song picker**                                   | Full pages, as in the after shots: `AppDialog` gets a `page` layout. Settings is wrapped in the same full page (decision 50 superseded; the brief updated). It keeps its focus trap, Esc, focus return and Undo toasts, so its tests stay as they are. While a page is open the scene is frozen and blurred, and the HUD hidden, exactly as under the loop editor. Playback goes on underneath, as it does now. |
| **Colour-set editor**, profile dialogs, export, anything from Settings | Inside the Settings page (the colour-set editor already replaces the Appearance tab), so off the playfield.                                                                                                                                                                                                                                                                                                     |
| **Keyboard shortcuts sheet**                                           | The same full page, on every route.                                                                                                                                                                                                                                                                                                                                                                             |
| **Small dialogs** (look names, delete, profile collision)              | `showTitle` dialogs are anchored at the top (24 px), centred, everywhere. The look dialogs open from the playfield panel; where a dialog over the playfield still reaches the zone at the test sizes (likely, see the finding), it opens **inside the panel**, at its top (question 3).                                                                                                                         |
| **Tempo, loop, profile popovers**                                      | Too tall for the top band at 1024 × 768 (the loop popover by far). Proposed: they **dock at the right edge as a side panel**, and the playfield reflows as for the playfield panel. Opening one closes the others; same content, same keys. The alternative is a popover in the top band, tested at both sizes (question 3).                                                                                    |
| **Tooltips** (HUD, transport, reset buttons)                           | Side: left column to the right, right column to the left, top-row buttons below. They are **suppressed while practising** (player route, playing or paused) when their box would cross the zone: measured when they open, against `protectedZone()`.                                                                                                                                                            |
| **Playfield panel menus** (look menu and others)                       | `collisionBoundary` set to the panel, so they flip or shift inside it, never over the highway.                                                                                                                                                                                                                                                                                                                  |
| **Perf overlay**                                                       | Top-right corner.                                                                                                                                                                                                                                                                                                                                                                                               |
| **HUD columns and overview strip** on narrow and portrait screens      | Stay under milestone 12 (no change).                                                                                                                                                                                                                                                                                                                                                                            |

### The e2e check (`e2e/protectedZone.spec.ts`, `@player`)

- **Sizes:** 1440 × 900 and 1024 × 768.
- **Songs:** Canon (4/4, the tight case) and Minuet (3/4).
- **States:** playing and paused.
- **What opens:**
  - a toast (Undo from a reset, and an info toast);
  - the look-name and delete-look dialogs;
  - the profile collision dialog;
  - the tempo, loop and profile UI;
  - a hover over every HUD and transport button that has a tooltip;
  - the look menu;
  - the perf overlay.
- **The check:** each visible box (`[data-testid="toast"]`, `[role="dialog"]`, popper content, tooltips) must not intersect the zone from `pianomeisterZone()`.
- **Full pages** (Settings, picker, shortcuts) are checked separately: they cover the whole viewport, and the scene underneath is frozen.
- **Can-fail:** the toast moved back to `bottom` fails the check at both sizes. The report will show the failure output.
- **Unit tests:** the zone's geometry and the rectangle-versus-trapezoid check.

## 2. Finer slider steps

**Rules (from the roadmap):**

- **Steps:** each step becomes at least 5× finer, rounded to a clean 1-2-5 value. Clean means clean **as shown**: the mm sliders get 0.2 mm, not 0.235 mm. Their grid runs on whole multiples of the step, so values read 4.8, 5.0, not 4.7, 4.9.
- **Display:** shown values get the decimals the step needs, with no float noise.
- **Keys:** arrows move one new step; **Shift+arrow** moves the old step (handled in `SliderField` before Reka, which otherwise moves 10 steps).
- **Log sliders:**
  - they snap to the new step;
  - positions go from 200 to 1000, so the finer grid can be reached;
  - their first stop after the 0 stop stays at the old step, so the curve doesn't change;
  - Shift+arrow moves 5 positions.
- **Stored values:** unchanged on load. The one exception is a value below a new minimum, which is raised to it (only song sliders can get a new minimum).
- **"Modified" on looks:** `sameSettingValue` compares within half of the new step, so it becomes stricter. Looks saved before still match their defaults, because the old values are on the new grid.

### Outside the registry

- **Tempo slider** (tempo popover, bookmark editor): its step **is** the Practice tab's "Tempo step" (decision 81: "how far each step of the tempo slider and its arrow keys moves the tempo"), so it isn't changed. It runs 25–200 %, anchored at 100 % (decision 60).
- **Loop bars and bookmark bar range:** whole bars; unchanged.
- **Bookmark editor pre-roll:** 0–16 beats in whole beats, like the setting; unchanged.
- **Overview strip scroll** and **Review hands' split parameters** (a tuning page): not settings; unchanged.

### Song sliders, for you to confirm

The rule: a slider that acts on the song's timing or playback gets a minimum of exactly one step.

| Slider                                                            | Now                                  | Literal rule                       | Recommendation                                                                                            |
| ----------------------------------------------------------------- | ------------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Tempo (popover, bookmark editor)                                  | 25–200 %, step = Tempo step (1–10 %) | minimum one step, e.g. 5 %         | **Keep 25 %** (decision 60). It never reaches 0, and one step would go far below 25 %.                    |
| Tempo step (`practice.tempoStep`)                                 | 1–10 %, step 1                       | already one step                   | Keep whole percent, so tempo stays whole.                                                                 |
| Pre-roll (`practice.preRollBeats`, loop popover, bookmark editor) | 0–16 beats, step 1                   | minimum 1 beat: **no more "None"** | **Keep 0.** 0 means no count-in, not a speed. If you want the rule here, stored 0 becomes 1 beat on load. |
| Crossfade between songs (`audio.crossfade`)                       | 0–8 s, step 0.5 → 0.1                | minimum 0.1 s: no hard cut         | Keep 0 (a hard cut), or 0.1 s if you prefer.                                                              |
| Absolute bpm                                                      | no such slider                       | —                                  | —                                                                                                         |
| Volumes (master, hands, metronome, quiet pre-roll)                | 0–100 %, step 1 % → 0.2 %            | —                                  | Not song sliders (0 is mute); keep minimum 0.                                                             |

As read, the rule changes no slider's minimum except Pre-roll and Crossfade, and for both 0 is a meaningful "off". Question 4.

### Whole-only values (step kept)

- Pre-roll beats.
- Tempo step.
- Particle budget (pool sizes of 256).
- Note-name text size, height and key label size (px).

Question 5.

### Every slider, old and new step

The registry's 133 number settings.

**Playfield panel · camera**

| Setting                            | Range     | Old step | New step | Notes |
| ---------------------------------- | --------- | -------- | -------- | ----- |
| Tilt (`camera.tiltDeg`)            | 25° – 85° | 1°       | 0.2°     |       |
| Distance (`camera.distanceOffset`) | -0.6 – 1  | 0.05     | 0.01     |       |
| Pan (`camera.pan`)                 | -26 – 26  | 0.5      | 0.1      |       |

**Playfield panel · keyboard**

| Setting                                                      | Range               | Old step  | New step | Notes |
| ------------------------------------------------------------ | ------------------- | --------- | -------- | ----- |
| Key thickness (`keyboard.thickness`)                         | 4.7 mm – 28.2 mm    | 1.175 mm  | 0.2 mm   |       |
| Gap between keys (`keyboard.gap`)                            | 0 mm – 4.7 mm       | 0.235 mm  | 0.02 mm  |       |
| Black key length (`keyboard.blackLengthRatio`)               | 50 % – 80 %         | 1 %       | 0.2 %    |       |
| Black key height (`keyboard.blackHeight`)                    | 0 mm – 28.2 mm      | 1.175 mm  | 0.2 mm   |       |
| Edge size (`keyboard.edgeSize`)                              | 0.1175 mm – 2.82 mm | 0.1175 mm | 0.02 mm  | log   |
| White key depth (`keyboard.pressDepthWhite`)                 | 0 mm – 28.2 mm      | 1.175 mm  | 0.2 mm   |       |
| Black key depth (`keyboard.pressDepthBlack`)                 | 0 mm – 26.32 mm     | 1.175 mm  | 0.2 mm   |       |
| White key pivot behind the key (`keyboard.pivotOffsetWhite`) | 0 mm – 188 mm       | 11.75 mm  | 2 mm     |       |
| Black key pivot behind the key (`keyboard.pivotOffsetBlack`) | 0 mm – 188 mm       | 11.75 mm  | 2 mm     |       |

**Playfield panel · highway**

| Setting                                           | Range              | Old step | New step  | Notes |
| ------------------------------------------------- | ------------------ | -------- | --------- | ----- |
| Look-ahead (`highway.lookAheadBeats`)             | 2 beats – 32 beats | 1 beats  | 0.2 beats | log   |
| Lane shading (`highway.blackLaneShadingStrength`) | 0 % – 100 %        | 5 %      | 1 %       |       |
| Vignette (`highway.vignette`)                     | 0 % – 100 %        | 5 %      | 1 %       |       |
| Lane line opacity (`opacity.lane`)                | 0 % – 100 %        | 5 %      | 1 %       |       |
| Bar line opacity (`opacity.bar`)                  | 0 % – 100 %        | 5 %      | 1 %       |       |
| Beat line opacity (`opacity.beat`)                | 0 % – 60 %         | 5 %      | 1 %       |       |

**Playfield panel · lines**

| Setting                           | Range              | Old step | New step | Notes |
| --------------------------------- | ------------------ | -------- | -------- | ----- |
| Width (`lines.nowWidth`)          | 0.47 mm – 7.05 mm  | 0.235 mm | 0.02 mm  | log   |
| Glow (`lines.nowGlow`)            | 0× – 3×            | 0.05×    | 0.01×    | log   |
| Width (`lines.bordersWidth`)      | 0.235 mm – 7.05 mm | 0.235 mm | 0.02 mm  | log   |
| Glow (`lines.bordersGlow`)        | 0× – 3×            | 0.05×    | 0.01×    | log   |
| Width (`lines.octavesWidth`)      | 0.235 mm – 7.05 mm | 0.235 mm | 0.02 mm  | log   |
| Glow (`lines.octavesGlow`)        | 0× – 3×            | 0.05×    | 0.01×    | log   |
| Bar line glow (`lines.barGlow`)   | 0× – 3×            | 0.05×    | 0.01×    | log   |
| Beat line glow (`lines.beatGlow`) | 0× – 2×            | 0.05×    | 0.01×    | log   |

**Playfield panel · loop**

| Setting                           | Range             | Old step | New step | Notes |
| --------------------------------- | ----------------- | -------- | -------- | ----- |
| Dim strength (`loop.dimStrength`) | 0 % – 95 %        | 5 %      | 1 %      |       |
| Width (`loop.linesWidth`)         | 0.47 mm – 7.05 mm | 0.235 mm | 0.02 mm  | log   |
| Glow (`loop.linesGlow`)           | 0× – 3×           | 0.05×    | 0.01×    | log   |

**Playfield panel · notes**

| Setting                                                          | Range              | Old step   | New step   | Notes |
| ---------------------------------------------------------------- | ------------------ | ---------- | ---------- | ----- |
| White note height (`notes.whiteHeadHeight`)                      | 2.35 mm – 18.8 mm  | 1.175 mm   | 0.2 mm     |       |
| Black note height (`notes.blackHeadHeight`)                      | 2.35 mm – 18.8 mm  | 1.175 mm   | 0.2 mm     |       |
| Black side shading (`notes.blackSideShading`)                    | 0 % – 100 %        | 5 %        | 1 %        |       |
| Ridge height (`notes.blackRidgeHeight`)                          | 0.47 mm – 8.225 mm | 0.235 mm   | 0.02 mm    |       |
| Outline strength (`notes.blackOutlineStrength`)                  | 0 % – 100 %        | 5 %        | 1 %        |       |
| Sustain transparency, centre (`notes.sustainCenterTransparency`) | 0 % – 85 %         | 5 %        | 1 %        |       |
| Sustain transparency, edges (`notes.sustainEdgeTransparency`)    | 0 % – 100 %        | 5 %        | 1 %        |       |
| Key fade-in (`keys.fadeBeats`)                                   | 0 beats – 4 beats  | 0.25 beats | 0.05 beats |       |
| Key colour before the note (`keys.maxApproachAlpha`)             | 10 % – 100 %       | 5 %        | 1 %        |       |

**Playfield panel · noteStyle**

| Setting                                              | Range              | Old step  | New step | Notes |
| ---------------------------------------------------- | ------------------ | --------- | -------- | ----- |
| Gradient end brightness (`noteStyle.gradientEnd`)    | 0 % – 80 %         | 5 %       | 1 %      |       |
| Stripe A opacity (`noteStyle.headStripeAOpacity`)    | 0 % – 100 %        | 5 %       | 1 %      |       |
| Stripe B opacity (`noteStyle.headStripeBOpacity`)    | 0 % – 100 %        | 5 %       | 1 %      |       |
| Stripe width (`noteStyle.headStripeWidth`)           | 1.175 mm – 23.5 mm | 1.175 mm  | 0.2 mm   | log   |
| Stripe balance (`noteStyle.headStripeBalance`)       | 20 % – 80 %        | 5 %       | 1 %      |       |
| Angle (`noteStyle.headStripeAngle`)                  | -75° – 75°         | 5°        | 1°       |       |
| Stripe A opacity (`noteStyle.sustainStripeAOpacity`) | 0 % – 100 %        | 5 %       | 1 %      |       |
| Stripe B opacity (`noteStyle.sustainStripeBOpacity`) | 0 % – 100 %        | 5 %       | 1 %      |       |
| Stripe width (`noteStyle.sustainStripeWidth`)        | 2.35 mm – 35.25 mm | 1.175 mm  | 0.2 mm   | log   |
| Stripe balance (`noteStyle.sustainStripeBalance`)    | 20 % – 80 %        | 5 %       | 1 %      |       |
| Angle (`noteStyle.sustainStripeAngle`)               | -75° – 75°         | 5°        | 1°       |       |
| Edge width (`noteStyle.edgeWidth`)                   | 0.47 mm – 4.7 mm   | 0.1175 mm | 0.02 mm  | log   |
| Edge intensity (`noteStyle.edgeIntensity`)           | 0.1× – 3×          | 0.05×     | 0.01×    | log   |

**Playfield panel · names**

| Setting                            | Range         | Old step | New step | Notes                 |
| ---------------------------------- | ------------- | -------- | -------- | --------------------- |
| Text size (`names.textSize`)       | 10 px – 18 px | 1 px     | 1 px     | **whole only: kept?** |
| Text shadow (`names.shadow`)       | 0 % – 100 %   | 10 %     | 2 %      |                       |
| Show within (`names.showWithin`)   | 10 % – 100 %  | 5 %      | 1 %      |                       |
| Fade length (`names.fadeLength`)   | 0 % – 30 %    | 2 %      | 0.2 %    |                       |
| Offset along note (`names.offset`) | -1 – 1        | 0.05     | 0.01     |                       |
| Height above note (`names.height`) | 0 px – 18 px  | 1 px     | 1 px     | **whole only: kept?** |
| Key label size (`names.keySize`)   | 9 px – 16 px  | 1 px     | 1 px     | **whole only: kept?** |

**Playfield panel · cages**

| Setting                                            | Range            | Old step | New step | Notes |
| -------------------------------------------------- | ---------------- | -------- | -------- | ----- |
| Fill opacity (`pedal.fillOpacity`)                 | 0 % – 80 %       | 5 %      | 1 %      |       |
| Border width (`pedal.borderWidth`)                 | 0.47 mm – 9.4 mm | 0.235 mm | 0.02 mm  | log   |
| Border glow (`pedal.borderGlow`)                   | 0× – 3×          | 0.05×    | 0.01×    | log   |
| Corner rounding (`pedal.cornerRadius`)             | 0 mm – 47 mm     | 1.175 mm | 0.2 mm   | log   |
| Stripe A opacity (`pedal.stripeAOpacity`)          | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe B opacity (`pedal.stripeBOpacity`)          | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe width (`pedal.stripeWidth`)                 | 9.4 mm – 70.5 mm | 1.175 mm | 0.2 mm   | log   |
| Stripe balance (`pedal.stripeBalance`)             | 20 % – 80 %      | 5 %      | 1 %      |       |
| Angle (`pedal.stripeAngle`)                        | -75° – 75°       | 5°       | 1°       |       |
| Fill opacity (`handCages.fillOpacity`)             | 0 % – 50 %       | 1 %      | 0.2 %    |       |
| Border width (`handCages.borderWidth`)             | 0.47 mm – 9.4 mm | 0.235 mm | 0.02 mm  | log   |
| Border glow (`handCages.borderGlow`)               | 0× – 3×          | 0.05×    | 0.01×    | log   |
| Corner rounding (`handCages.cornerRadius`)         | 0 mm – 47 mm     | 1.175 mm | 0.2 mm   | log   |
| Carried bars (`handCages.carried`)                 | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe A opacity (`handCages.rightStripeAOpacity`) | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe B opacity (`handCages.rightStripeBOpacity`) | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe width (`handCages.rightStripeWidth`)        | 9.4 mm – 70.5 mm | 1.175 mm | 0.2 mm   | log   |
| Stripe balance (`handCages.rightStripeBalance`)    | 20 % – 80 %      | 5 %      | 1 %      |       |
| Angle (`handCages.rightStripeAngle`)               | -75° – 75°       | 5°       | 1°       |       |
| Stripe A opacity (`handCages.leftStripeAOpacity`)  | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe B opacity (`handCages.leftStripeBOpacity`)  | 0 % – 100 %      | 5 %      | 1 %      |       |
| Stripe width (`handCages.leftStripeWidth`)         | 9.4 mm – 70.5 mm | 1.175 mm | 0.2 mm   | log   |
| Stripe balance (`handCages.leftStripeBalance`)     | 20 % – 80 %      | 5 %      | 1 %      |       |
| Angle (`handCages.leftStripeAngle`)                | -75° – 75°       | 5°       | 1°       |       |

**Playfield panel · effects**

| Setting                                      | Range            | Old step | New step | Notes |
| -------------------------------------------- | ---------------- | -------- | -------- | ----- |
| Size at softest (`effects.minScale`)         | 0.2× – 2×        | 0.05×    | 0.01×    | log   |
| Size at loudest (`effects.maxScale`)         | 0.5× – 3×        | 0.05×    | 0.01×    | log   |
| Size (`effects.sparksSize`)                  | 0.35× – 2.5×     | 0.05×    | 0.01×    | log   |
| Count (`effects.sparksCount`)                | 0.35× – 3×       | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.sparksLifetime`)          | 0.35× – 3×       | 0.05×    | 0.01×    | log   |
| Spread (`effects.sparksSpread`)              | 0× – 3×          | 0.05×    | 0.01×    |       |
| Size (`effects.scalingSparksSize`)           | 0.3× – 1.5×      | 0.05×    | 0.01×    | log   |
| Count (`effects.scalingSparksCount`)         | 0.2× – 2×        | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.scalingSparksLifetime`)   | 0.2× – 2×        | 0.05×    | 0.01×    | log   |
| Spread (`effects.scalingSparksSpread`)       | 0× – 3×          | 0.05×    | 0.01×    |       |
| Size (`effects.flameSize`)                   | 0.3× – 1.75×     | 0.05×    | 0.01×    | log   |
| Count (`effects.flameCount`)                 | 0.2× – 2×        | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.flameLifetime`)           | 0.2× – 2×        | 0.05×    | 0.01×    | log   |
| Spread (`effects.flameSpread`)               | 0× – 2×          | 0.05×    | 0.01×    |       |
| Size (`effects.explosionSize`)               | 0.4× – 3×        | 0.05×    | 0.01×    | log   |
| Count (`effects.explosionCount`)             | 0.3× – 2.5×      | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.explosionLifetime`)       | 0.25× – 3×       | 0.05×    | 0.01×    | log   |
| Spread (`effects.explosionSpread`)           | 0× – 3×          | 0.05×    | 0.01×    |       |
| Size (`effects.glitterSize`)                 | 0.5× – 3×        | 0.05×    | 0.01×    | log   |
| Count (`effects.glitterCount`)               | 0.35× – 2×       | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.glitterLifetime`)         | 0.4× – 2.5×      | 0.05×    | 0.01×    | log   |
| Spread (`effects.glitterSpread`)             | 0× – 3×          | 0.05×    | 0.01×    |       |
| Size (`effects.sustainSize`)                 | 0.35× – 1.5×     | 0.05×    | 0.01×    | log   |
| Count (`effects.sustainCount`)               | 0.35× – 3×       | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.sustainLifetime`)         | 0.35× – 2.5×     | 0.05×    | 0.01×    | log   |
| Spread (`effects.sustainSpread`)             | 0× – 3×          | 0.05×    | 0.01×    |       |
| Pulse amount (`effects.pulseAmount`)         | 0.15× – 1.5×     | 0.05×    | 0.01×    | log   |
| Pulse decay (`effects.pulseDecayMs`)         | 100 ms – 1000 ms | 10 ms    | 2 ms     | log   |
| Sounding glow (`effects.soundingGlowAmount`) | 0 % – 100 %      | 5 %      | 1 %      |       |
| Spill strength (`effects.keySpillStrength`)  | 0 % – 100 %      | 5 %      | 1 %      |       |
| Spill reach (`effects.keySpillSpread`)       | 0.75 – 4         | 0.25     | 0.05     | log   |
| Cone strength (`effects.keyConeStrength`)    | 0 % – 100 %      | 10 %     | 2 %      |       |
| Cone spread (`effects.keyConeSpread`)        | 0.25× – 3×       | 0.05×    | 0.01×    | log   |

**Playfield panel · render**

| Setting                                   | Range       | Old step | New step | Notes                 |
| ----------------------------------------- | ----------- | -------- | -------- | --------------------- |
| Particle budget (`render.particleBudget`) | 256 – 4096  | 256      | 256      | **whole only: kept?** |
| Bloom strength (`render.bloomStrength`)   | 0× – 3×     | 0.05×    | 0.01×    | log                   |
| Bloom radius (`render.bloomRadius`)       | 0 % – 100 % | 10 %     | 2 %      |                       |
| Bloom threshold (`render.bloomThreshold`) | 0 % – 40 %  | 2 %      | 0.2 %    |                       |
| Render scale (`render.scale`)             | 0.5× – 2×   | 0.05×    | 0.01×    |                       |
| Max pixel ratio (`render.maxPixelRatio`)  | 1× – 4×     | 0.25×    | 0.05×    |                       |

**Settings · audio**

| Setting                                     | Range       | Old step | New step | Notes           |
| ------------------------------------------- | ----------- | -------- | -------- | --------------- |
| Master (`audio.master`)                     | 0 % – 100 % | 1 %      | 0.2 %    |                 |
| Crossfade between songs (`audio.crossfade`) | 0 s – 8 s   | 0.5 s    | 0.1 s    | **song slider** |
| Right hand (`audio.rightVolume`)            | 0 % – 100 % | 1 %      | 0.2 %    |                 |
| Left hand (`audio.leftVolume`)              | 0 % – 100 % | 1 %      | 0.2 %    |                 |
| Quiet pre-roll level (`audio.quietLevel`)   | 0 % – 100 % | 1 %      | 0.2 %    |                 |
| Metronome volume (`audio.metronomeVolume`)  | 0 % – 100 % | 1 %      | 0.2 %    |                 |

**Settings · library**

| Setting                                      | Range       | Old step | New step | Notes |
| -------------------------------------------- | ----------- | -------- | -------- | ----- |
| Show "Check hands" below (`hands.hintBelow`) | 50 % – 90 % | 5 %      | 1 %      |       |

**Settings · practice**

| Setting                            | Range              | Old step | New step | Notes                                  |
| ---------------------------------- | ------------------ | -------- | -------- | -------------------------------------- |
| Tempo step (`practice.tempoStep`)  | 1 % – 10 %         | 1 %      | 1 %      | **whole only: kept?**; **song slider** |
| Pre-roll (`practice.preRollBeats`) | 0 beats – 16 beats | 1 beats  | 1 beats  | **whole only: kept?**; **song slider** |

**Settings · appearance**

| Setting                                   | Range        | Old step | New step | Notes |
| ----------------------------------------- | ------------ | -------- | -------- | ----- |
| Panel opacity (`appearance.panelOpacity`) | 30 % – 95 %  | 1 %      | 0.2 %    |       |
| Background blur (`appearance.blur`)       | 0 px – 40 px | 1 px     | 0.2 px   |       |
| After (`appearance.hideControlsAfter`)    | 0.5 s – 10 s | 0.5 s    | 0.1 s    |       |

## Order and testing

1. **First commit:** this plan and its shots. **After approval:** the brief (decision 50 marked superseded in full, 131 with the answers below).
2. **The zone measure** (engine method, seam, unit tests), then the e2e check, written first so it fails on `main` as it should.
3. **Fixes:** toasts, perf overlay, full pages (Settings, picker, shortcuts), dialogs, popovers or side panel, tooltips, panel menus.
4. **Finer steps:** `logSlider`, `SliderField` (Shift+arrow), the registry, `formatSettingValue`, load-time minimums. Unit tests for every rule above.
5. **Validation:**
   - **while building:** the fast loop and the related unit tests;
   - **once, before the PR:** `npm run check`, `npm run test:e2e:affected` (the area tags will include most of the suite), the long pixel cases, the Floor and the standard suite;
   - **visual check at 1440 × 900 and 1024 × 768:** screenshots of every fixed piece in the report.

## Questions

1. **The finding:** in 4/4 the top band above the zone is about 100 px at 1024 × 768. Is that the right reading of "two bars", and should everything taller than a toast leave the top band (side panel, panel-anchored dialogs)?
2. **The zone's shape:** the e2e test uses the trapezoid (the keyboard's width carried up the highway) plus the keyboard's box. A rectangle would also forbid the side gutters, where the HUD columns live. Is the trapezoid right?
3. **Tempo, loop and profile:** a side panel docked at the right edge, with the playfield reflowing (recommended)? Or popovers kept in the top band, accepting that the loop popover can't fit at 1024 × 768? And look dialogs inside the playfield panel?
4. **Song sliders:** keep the minimums as recommended (tempo 25 %, pre-roll 0, crossfade 0)? Or apply one step to pre-roll and/or crossfade?
5. **Whole-only values:** keep them whole?

## Answers (2026-12-06)

1. **The top band:** the reading is right. Everything taller than a toast leaves it.
2. **The zone's shape:** the trapezoid.
3. **Tempo, loop and profile:** they open in a panel docked at the right edge, and the playfield reflows. The look dialogs open inside the playfield panel.
4. **Tempo:**
   - The minimum is exactly one tempo step (2 % for a 2 % step). Decision 60's 25 % floor is superseded; the brief notes it.
   - Where the step doesn't divide 100, the grid stays anchored at 100 %. The bottom is then the lowest stop above one step: 3 % → 4 %, 6 % → 10 %, 7 % → 9 %, 8 % → 12 %, 9 % → 10 %.
   - Pre-roll and crossfade keep 0 (it means off).
5. **Whole-only values** stay whole.
6. **Addition: one shared full-page shell** (`AppPage`): layout, a header with back, title and tabs, panel styling, the frozen and blurred scene, and Esc and focus handling, designed for every page. In this branch only Settings, the picker and the shortcuts sheet use it. The other pages move in Phase 1e (roadmap).

The full-page Settings, the picker and the top toast were approved from the screenshots.

## Round 3 plan: the right column's controls (2026-12-06)

The prototype at 1440 × 900, static and reverted after the shot, is `m11-phase1d/after/playback-options.png`. Its two new icons are placeholders.

### The right column, top to bottom

| Icon                            | Beside it                        | Click                                     | Notes                                                                         |
| ------------------------------- | -------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------- |
| **Playback options** (new icon) | —                                | opens or closes the one docked panel      | lit while the panel is open                                                   |
| **Loop**                        | "bars 17–32" (secondary colour)  | on: loops the last range; off: plays on   | no range yet: opens the panel at its Loop section; the dropdown arrow is gone |
| **Tempo**                       | "85%" while not 100 %            | the chosen practice tempo ↔ 100 %         | no tempo chosen yet: opens the panel at Tempo; the keys (−, +, 0) stay        |
| **Pre-roll** (new icon)         | "4 beats" while on               | count-in on ↔ off, with the panel's beats | no beats chosen yet: opens the panel at Pre-roll                              |
| **Metronome**                   | "pre-roll" in pre-roll-only mode | as now (M)                                |                                                                               |
| **Save as bookmark**            | —                                | as now (B)                                |                                                                               |

### The panel, "Playback options"

- **Style:** as a page. A title and a round × at the top, a 1 px divider on its left edge, no tinted card. Settings-style section headings with a divider between sections; Settings' sliders and rows. 380 px wide, and the playfield reflows. Esc and × close it, per the Esc rule.
- **Tempo:** the slider (one tempo step to 200 %), "107 bpm now", "Reset to ⟨loaded⟩ %".
- **Loop:** the range slider; From/To with − and +; "Loop these bars" / "Looping"; "Clear"; "Back to full song".
- **Pre-roll:** beats (a slider counting back from the bar) and sound (Muted / Quiet).
- **Metronome:** the mode and the volume (the Audio settings' rows).
- **Gone:** the panel's "Save as bookmark" (the icon does it) and the loop dropdown arrow.

### What the toggles remember

- **Tempo:** the "chosen practice tempo" is the last tempo other than 100 %, set by the slider or the keys; with a bookmark loaded, its tempo. The toggle swaps between that and 100 %, as a practice change like any other: temporary with a bookmark loaded, "Back to …" undoes it.
- **Pre-roll:** on means the beats are above 0. Off sets 0 and remembers the beats, so on brings them back: the last beats used in this song, else the Practice setting's default if that's above 0, else the panel opens at Pre-roll. A bookmark saved with pre-roll off saves 0 beats, as now.
- **Loop:** "the last range" is the loop that was last on in this song (the loaded bookmark's included), as the loop icon does today.

### Tests

- **Updated:** the loop and tempo e2e tests open the panel by its icon; their test ids stay where the controls stay.
- **New e2e tests:**
  - each toggle (on, off, and opening the panel at its section when it has nothing to bring back);
  - Esc and × on the panel;
  - the zone check, with the panel open.

### Questions

1. **"Back to full song":** today the panel has "Back to ⟨loaded⟩". It undoes every practice change (loop, tempo, pre-roll, hands): "Back to Full song" with Full song loaded, "Back to ⟨bookmark⟩" with a bookmark. Is that what you mean? It would then go at the bottom of the panel, not in the Loop section, since it undoes more than the loop. Or do you mean a new button that only clears the loop back to the whole song (what "Clear" does now)?
2. **"Back to start"** (today's panel footer) does what Stop does. Drop it?
3. **The metronome mode in the panel:** the icon is on/off, so the panel offers only "Always" and "Pre-roll only" (what the icon turns on), plus the volume. Agreed? With Full song it edits the Audio setting; with a bookmark it's temporary (decision 61), as now.
4. **Tooltips in the panel:** a reset icon sits at the right edge of each row, so a tooltip above it covers the row above and one to its left covers the row's value. Proposed: in the panel only the × has a tooltip (to its left, in the header's empty space). The reset icons keep their accessible name and show no tooltip. Or would you prefer a different placement?
5. **A key for "Playback options"?** None proposed; the existing tempo, loop and metronome keys stay.
6. **The two new icons** (Playback options, Pre-roll): I'll draw them in the app's line style and show them in the build round. Any direction you want?
