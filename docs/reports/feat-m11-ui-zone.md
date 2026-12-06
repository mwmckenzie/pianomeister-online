# Milestone 11 Phase 1d report: the protected zone, finer slider steps

## Round 0: plan (2026-12-05)

**Status: plan written; no app code changed.** Nothing pushed.

### Done

- `docs/milestones/m11-phase1d-plan.md`: the fixes, the zone measure and its e2e check, and every slider with its old and new step. The song sliders are listed for confirmation.
- **Screenshots at 1440 × 900** in `docs/milestones/m11-phase1d/`: `before/` (`main`) and `after/` for Settings, the song picker and a toast.
  - The after shots come from a throwaway prototype (an `AppDialog` page layout, the toast at the top), reverted after the shots.
  - Two more before shots: Canon at 1024 × 768, and the loop popover at 1024 × 768.
- **Measured:** the tempo popover is 320 × 110 and the loop popover 320 × 342. Both open at y ≈ 250–600, over the highway's middle.

### Found

- **In 4/4 at the default look-ahead,** the zone (two bars ahead) reaches y ≈ 100–167 at 1024 × 768. Only a toast fits above it, so the plan moves the tempo, loop and profile UI to a side panel docked at the right edge (question 3).
- **The roadmap's song-slider rule, as read,** changes the minimum of only Pre-roll and Crossfade. For both, 0 means "off" (question 4).
- **Tempo:** already 25–200 % (decision 60). Its step is the user's Tempo step setting, so it isn't made finer.

### Decisions not in the instructions (proposed)

- The zone is a trapezoid (the keyboard's width carried up the highway) plus the keyboard's box, not a rectangle (question 2).
- The steps are clean in shown units (0.2 mm, not 0.235 mm).
- Log sliders get 1000 positions instead of 200.
- Shift+arrow moves the old step.
- Full pages keep the dialog mechanics: focus trap, Esc and focus return.

**Review**

- [ ] The before and after shots: are the full-page Settings and picker right?
- [ ] Questions 1–5 in the plan.
- [ ] The slider table.

## Round 1: built, full validation (2026-12-06)

**Status: both items built; the fast loop and the full validation pass (one e2e failure was a network blip; it passed on its re-run).** Nothing pushed; no pull request.

### Done

**The protected zone**

- **Measured:**
  - `engine.protectedZone()` gives the zone in CSS pixels:
    - the highway from the hit line to two bars ahead of the playhead, or the look-ahead's end if that is nearer, as the trapezoid the keyboard's width makes;
    - plus the keyboard's box, clipped to the canvas.
  - Pure parts with unit tests: `measureZone`, `twoBarsAheadTicks`, `boxMeetsZone` (a separating-axis test, trapezoid against box).
  - Seam: `pianomeisterZone()` under `?stats=1`.
- **Toasts:** top centre, 32 px down, under the timeline.
- **Perf overlay:** top-right corner.
- **HUD hints and tooltips** (the app menu's names, the toggles' hints, `IconButton` and `ResetButton` tooltips):
  - hidden while practising if their box would cross the zone (`v-zone-guard`);
  - a hint is checked on each hover or focus, a tooltip once the popper has placed it;
  - nothing is checked under a full page, Home, the editor or the benchmark, or while listening (the rule's exception).
- **Tempo, loop and profile:** a panel docked at the right edge (`DockedPanel`), and the playfield reflows beside it.
  - One at a time, never together with the playfield panel.
  - Focus moves in when it opens; Esc closes it from anywhere and focus returns to the trigger.
- **Full pages on one shared shell:**
  - `PageLayout`: a header with "‹ Back", the title and the page's own controls, then a glass panel. It's built for route pages too (Phase 1e).
  - `AppPage`: puts `PageLayout` over the whole window, with the scene frozen and blurred underneath, as under the loop editor. It keeps a dialog's manners: focus trap, Esc, focus return, Undo toasts.
  - Settings (Back is "‹ Player"), the song picker (its search in the header) and the keyboard shortcuts sheet ("Change shortcuts…" in the header) use it.
  - Playback goes on underneath, as before; only the scene is still.
- **Small dialogs** (`AppDialog` with a title): anchored at the top, centred, everywhere.
- **Look menu:** kept inside the playfield panel (`collisionBoundary`).
- **Look name and delete** were already inside the panel: an inline name form and an Undo toast. Nothing to move.

**Finer slider steps**

- **Steps:** every number setting's step is 5× finer, a clean 1-2-5 value (`withFineSteps`, applied to the registry). The old step stays as `coarseStep`.
- **Keys:**
  - arrows move the new step;
  - **Shift+arrow** moves the old step;
  - **PageUp/PageDown** move ten old steps, as far as before.
- **Log sliders:** 1000 positions instead of 200. The first stop after 0 stays at the old step, so the curve is unchanged. Shift+arrow moves 5 positions, a page key 50.
- **Display:** shown values get the decimals the step needs, with no trailing zeros ("60.2%", "35.6°", "14.1 mm", "1.41 mm").
- **Whole only, kept:** pre-roll beats, tempo step, particle budget, and the note-name text size, height and key label size.
- **Tempo:**
  - The slider goes down to one tempo step (2 % for a 2 % step; 4 % for 3 %, where the step doesn't divide 100 and 100 % stays on the grid).
  - The transport's floor is 1 %, and so is the floor when backups are read.
  - Brief decisions 60 and 81 are updated.
  - No stored value falls below a new minimum, because none rose. Pre-roll and crossfade keep 0.

**Docs:** the brief (decisions 50, 60, 81, 131) and the roadmap (Phase 1e: every page on the shared shell; Home aligned in style).

### Decisions not in the instructions

- **Slider steps are clean in the stored unit, not as shown (a change from the plan).** The plan proposed 0.2 mm steps. On that grid most mm defaults can't be reached again, 23.5 mm (one white key) for example, nor can anything stored before. So mm steps are 0.05 → 0.01 world units, which is 1.175 → 0.235 mm, shown with one decimal. Every old value and default stays on the grid; a unit test checks that for all 133 settings. The table below gives the steps as built.
- **"Same as default" (looks, reset icons)** allows half the new step, so it's stricter. Example: 0.5 for the black keys (11.75 mm against the default 12 mm) used to count as default and no longer does.
- **PageUp/PageDown** move ten old steps. Reka's own ten steps would now be ten fine steps.
- **A docked panel stays open on a click outside.** Closing it would reflow the playfield under the pointer, so a click on the timeline would land on the wrong bar.
- **Opening a docked panel closes the playfield panel, and the other way round.** Both use the right-hand column.
- **Pages freeze the scene but keep the playfield panel mounted underneath,** so focus returns to "All settings…" when Settings closes.
- **Native `title` tooltips** (the song title, the overview toggle) are drawn by the browser and can't be measured. They're left as they are.

### The e2e check

- **`e2e/protectedZone.spec.ts`:** Canon, playing and paused, at 1440 × 900 and 1024 × 768. Opened one at a time:
  - a toast;
  - a hover on every app-menu and playback button;
  - the tempo and loop panels;
  - the look menu and the look list;
  - the perf overlay.

  Every visible toast, dialog, popper, hint and the overlay is checked against `pianomeisterZone()`.

- **Full pages:** a separate test checks that Settings, the picker and the shortcuts sheet each cover the whole window.
- **On `main`'s behaviour** it found, at both sizes, the toast, the tempo and loop popovers and the perf overlay, and at 1024 × 768 three hints: "Playfield panel", "Keyboard shortcuts" and "Save as bookmark".
- **Can-fail:** with the toast put back at the bottom, all four runs fail:

  ```
  toast → toast: Saved “Bars 1–102 · 100% · both hands · … {"left":458,"top":824,"right":982,"bottom":876}   (1440 × 900)
  toast → toast: Saved “Bars 1–102 · 100% · both hands · … {"left":250,"top":692,"right":774,"bottom":744}   (1024 × 768)
  4 failed
  ```

- **Not covered:**
  - the profile panel (it needs two profiles; it's in the screenshots);
  - the profile collision dialog (it opens from a backup import in Library & data, a full page now).

### Screenshots

In `docs/reports/feat-m11-ui-zone/`, at `1440-…` and `1024-…`. Canon, paused at bar 2:

| Shot                                         | What it shows                                                                        |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| `toast`                                      | the top band, under the timeline                                                     |
| `hint-playfield-panel`                       | at 1440 the name shows in the gutter; at 1024 it is hidden (it would cross the zone) |
| `hint-save-bookmark`                         | the same for the right column                                                        |
| `tempo-panel`, `loop-panel`, `profile-panel` | docked at the right edge, the playfield narrowed                                     |
| `look-menu`                                  | inside the playfield panel                                                           |
| `perf-overlay`                               | top right                                                                            |
| `settings`, `picker`, `shortcuts`            | full pages on the shared shell                                                       |
| `small-dialog`                               | a profile's delete dialog, anchored at the top                                       |

### Every slider, old and new step (as built)

**Playfield panel · camera**

| Setting                            | Range        | Old step | New step | Notes |
| ---------------------------------- | ------------ | -------- | -------- | ----- |
| Tilt (`camera.tiltDeg`)            | 25° – 85°    | 1°       | 0.2°     |       |
| Distance (`camera.distanceOffset`) | -0.60 – 1.00 | 0.05     | 0.01     |       |
| Pan (`camera.pan`)                 | -26.0 – 26.0 | 0.5      | 0.1      |       |

**Playfield panel · keyboard**

| Setting                                                      | Range             | Old step  | New step  | Notes |
| ------------------------------------------------------------ | ----------------- | --------- | --------- | ----- |
| Key thickness (`keyboard.thickness`)                         | 4.7 mm – 28.2 mm  | 1.175 mm  | 0.235 mm  |       |
| Gap between keys (`keyboard.gap`)                            | 0 mm – 4.7 mm     | 0.235 mm  | 0.047 mm  |       |
| Black key length (`keyboard.blackLengthRatio`)               | 50% – 80%         | 1%        | 0.2%      |       |
| Black key height (`keyboard.blackHeight`)                    | 0 mm – 28.2 mm    | 1.175 mm  | 0.235 mm  |       |
| Edge size (`keyboard.edgeSize`)                              | 0.12 mm – 2.82 mm | 0.1175 mm | 0.0235 mm | log   |
| White key depth (`keyboard.pressDepthWhite`)                 | 0 mm – 28.2 mm    | 1.175 mm  | 0.235 mm  |       |
| Black key depth (`keyboard.pressDepthBlack`)                 | 0 mm – 26.3 mm    | 1.175 mm  | 0.235 mm  |       |
| White key pivot behind the key (`keyboard.pivotOffsetWhite`) | 0 mm – 188 mm     | 11.75 mm  | 2.35 mm   |       |
| Black key pivot behind the key (`keyboard.pivotOffsetBlack`) | 0 mm – 188 mm     | 11.75 mm  | 2.35 mm   |       |

**Playfield panel · highway**

| Setting                                           | Range              | Old step | New step  | Notes |
| ------------------------------------------------- | ------------------ | -------- | --------- | ----- |
| Look-ahead (`highway.lookAheadBeats`)             | 2 beats – 32 beats | 1 beats  | 0.2 beats | log   |
| Lane shading (`highway.blackLaneShadingStrength`) | 0% – 100%          | 5%       | 1%        |       |
| Vignette (`highway.vignette`)                     | 0% – 100%          | 5%       | 1%        |       |
| Lane line opacity (`opacity.lane`)                | 0% – 100%          | 5%       | 1%        |       |
| Bar line opacity (`opacity.bar`)                  | 0% – 100%          | 5%       | 1%        |       |
| Beat line opacity (`opacity.beat`)                | 0% – 60%           | 5%       | 1%        |       |

**Playfield panel · lines**

| Setting                           | Range             | Old step | New step | Notes |
| --------------------------------- | ----------------- | -------- | -------- | ----- |
| Width (`lines.nowWidth`)          | 0.47 mm – 7.05 mm | 0.235 mm | 0.047 mm | log   |
| Glow (`lines.nowGlow`)            | 0.00× – 3.00×     | 0.05×    | 0.01×    | log   |
| Width (`lines.bordersWidth`)      | 0.24 mm – 7.05 mm | 0.235 mm | 0.047 mm | log   |
| Glow (`lines.bordersGlow`)        | 0.00× – 3.00×     | 0.05×    | 0.01×    | log   |
| Width (`lines.octavesWidth`)      | 0.24 mm – 7.05 mm | 0.235 mm | 0.047 mm | log   |
| Glow (`lines.octavesGlow`)        | 0.00× – 3.00×     | 0.05×    | 0.01×    | log   |
| Bar line glow (`lines.barGlow`)   | 0.00× – 3.00×     | 0.05×    | 0.01×    | log   |
| Beat line glow (`lines.beatGlow`) | 0.00× – 2.00×     | 0.05×    | 0.01×    | log   |

**Playfield panel · loop**

| Setting                           | Range             | Old step | New step | Notes |
| --------------------------------- | ----------------- | -------- | -------- | ----- |
| Dim strength (`loop.dimStrength`) | 0% – 95%          | 5%       | 1%       |       |
| Width (`loop.linesWidth`)         | 0.47 mm – 7.05 mm | 0.235 mm | 0.047 mm | log   |
| Glow (`loop.linesGlow`)           | 0.00× – 3.00×     | 0.05×    | 0.01×    | log   |

**Playfield panel · notes**

| Setting                                                          | Range             | Old step   | New step   | Notes |
| ---------------------------------------------------------------- | ----------------- | ---------- | ---------- | ----- |
| White note height (`notes.whiteHeadHeight`)                      | 2.4 mm – 18.8 mm  | 1.175 mm   | 0.235 mm   |       |
| Black note height (`notes.blackHeadHeight`)                      | 2.4 mm – 18.8 mm  | 1.175 mm   | 0.235 mm   |       |
| Black side shading (`notes.blackSideShading`)                    | 0% – 100%         | 5%         | 1%         |       |
| Ridge height (`notes.blackRidgeHeight`)                          | 0.47 mm – 8.22 mm | 0.235 mm   | 0.047 mm   |       |
| Outline strength (`notes.blackOutlineStrength`)                  | 0% – 100%         | 5%         | 1%         |       |
| Sustain transparency, centre (`notes.sustainCenterTransparency`) | 0% – 85%          | 5%         | 1%         |       |
| Sustain transparency, edges (`notes.sustainEdgeTransparency`)    | 0% – 100%         | 5%         | 1%         |       |
| Key fade-in (`keys.fadeBeats`)                                   | 0 beats – 4 beats | 0.25 beats | 0.05 beats |       |
| Key colour before the note (`keys.maxApproachAlpha`)             | 10% – 100%        | 5%         | 1%         |       |

**Playfield panel · noteStyle**

| Setting                                              | Range            | Old step  | New step  | Notes |
| ---------------------------------------------------- | ---------------- | --------- | --------- | ----- |
| Gradient end brightness (`noteStyle.gradientEnd`)    | 0% – 80%         | 5%        | 1%        |       |
| Stripe A opacity (`noteStyle.headStripeAOpacity`)    | 0% – 100%        | 5%        | 1%        |       |
| Stripe B opacity (`noteStyle.headStripeBOpacity`)    | 0% – 100%        | 5%        | 1%        |       |
| Stripe width (`noteStyle.headStripeWidth`)           | 1.2 mm – 23.5 mm | 1.175 mm  | 0.235 mm  | log   |
| Stripe balance (`noteStyle.headStripeBalance`)       | 20% – 80%        | 5%        | 1%        |       |
| Angle (`noteStyle.headStripeAngle`)                  | -75° – 75°       | 5°        | 1°        |       |
| Stripe A opacity (`noteStyle.sustainStripeAOpacity`) | 0% – 100%        | 5%        | 1%        |       |
| Stripe B opacity (`noteStyle.sustainStripeBOpacity`) | 0% – 100%        | 5%        | 1%        |       |
| Stripe width (`noteStyle.sustainStripeWidth`)        | 2.4 mm – 35.3 mm | 1.175 mm  | 0.235 mm  | log   |
| Stripe balance (`noteStyle.sustainStripeBalance`)    | 20% – 80%        | 5%        | 1%        |       |
| Angle (`noteStyle.sustainStripeAngle`)               | -75° – 75°       | 5°        | 1°        |       |
| Edge width (`noteStyle.edgeWidth`)                   | 0.47 mm – 4.7 mm | 0.1175 mm | 0.0235 mm | log   |
| Edge intensity (`noteStyle.edgeIntensity`)           | 0.10× – 3.00×    | 0.05×     | 0.01×     | log   |

**Playfield panel · names**

| Setting                            | Range         | Old step | New step | Notes       |
| ---------------------------------- | ------------- | -------- | -------- | ----------- |
| Text size (`names.textSize`)       | 10 px – 18 px | 1 px     | 1 px     | whole: kept |
| Text shadow (`names.shadow`)       | 0% – 100%     | 10%      | 2%       |             |
| Show within (`names.showWithin`)   | 10% – 100%    | 5%       | 1%       |             |
| Fade length (`names.fadeLength`)   | 0% – 30%      | 2%       | 0.2%     |             |
| Offset along note (`names.offset`) | -1.00 – 1.00  | 0.05     | 0.01     |             |
| Height above note (`names.height`) | 0 px – 18 px  | 1 px     | 1 px     | whole: kept |
| Key label size (`names.keySize`)   | 9 px – 16 px  | 1 px     | 1 px     | whole: kept |

**Playfield panel · cages**

| Setting                                            | Range            | Old step | New step | Notes |
| -------------------------------------------------- | ---------------- | -------- | -------- | ----- |
| Fill opacity (`pedal.fillOpacity`)                 | 0% – 80%         | 5%       | 1%       |       |
| Border width (`pedal.borderWidth`)                 | 0.47 mm – 9.4 mm | 0.235 mm | 0.047 mm | log   |
| Border glow (`pedal.borderGlow`)                   | 0.00× – 3.00×    | 0.05×    | 0.01×    | log   |
| Corner rounding (`pedal.cornerRadius`)             | 0 mm – 47 mm     | 1.175 mm | 0.235 mm | log   |
| Stripe A opacity (`pedal.stripeAOpacity`)          | 0% – 100%        | 5%       | 1%       |       |
| Stripe B opacity (`pedal.stripeBOpacity`)          | 0% – 100%        | 5%       | 1%       |       |
| Stripe width (`pedal.stripeWidth`)                 | 9.4 mm – 70.5 mm | 1.175 mm | 0.235 mm | log   |
| Stripe balance (`pedal.stripeBalance`)             | 20% – 80%        | 5%       | 1%       |       |
| Angle (`pedal.stripeAngle`)                        | -75° – 75°       | 5°       | 1°       |       |
| Fill opacity (`handCages.fillOpacity`)             | 0% – 50%         | 1%       | 0.2%     |       |
| Border width (`handCages.borderWidth`)             | 0.47 mm – 9.4 mm | 0.235 mm | 0.047 mm | log   |
| Border glow (`handCages.borderGlow`)               | 0.00× – 3.00×    | 0.05×    | 0.01×    | log   |
| Corner rounding (`handCages.cornerRadius`)         | 0 mm – 47 mm     | 1.175 mm | 0.235 mm | log   |
| Carried bars (`handCages.carried`)                 | 0% – 100%        | 5%       | 1%       |       |
| Stripe A opacity (`handCages.rightStripeAOpacity`) | 0% – 100%        | 5%       | 1%       |       |
| Stripe B opacity (`handCages.rightStripeBOpacity`) | 0% – 100%        | 5%       | 1%       |       |
| Stripe width (`handCages.rightStripeWidth`)        | 9.4 mm – 70.5 mm | 1.175 mm | 0.235 mm | log   |
| Stripe balance (`handCages.rightStripeBalance`)    | 20% – 80%        | 5%       | 1%       |       |
| Angle (`handCages.rightStripeAngle`)               | -75° – 75°       | 5°       | 1°       |       |
| Stripe A opacity (`handCages.leftStripeAOpacity`)  | 0% – 100%        | 5%       | 1%       |       |
| Stripe B opacity (`handCages.leftStripeBOpacity`)  | 0% – 100%        | 5%       | 1%       |       |
| Stripe width (`handCages.leftStripeWidth`)         | 9.4 mm – 70.5 mm | 1.175 mm | 0.235 mm | log   |
| Stripe balance (`handCages.leftStripeBalance`)     | 20% – 80%        | 5%       | 1%       |       |
| Angle (`handCages.leftStripeAngle`)                | -75° – 75°       | 5°       | 1°       |       |

**Playfield panel · effects**

| Setting                                      | Range            | Old step | New step | Notes |
| -------------------------------------------- | ---------------- | -------- | -------- | ----- |
| Size at softest (`effects.minScale`)         | 0.20× – 2.00×    | 0.05×    | 0.01×    | log   |
| Size at loudest (`effects.maxScale`)         | 0.50× – 3.00×    | 0.05×    | 0.01×    | log   |
| Size (`effects.sparksSize`)                  | 0.35× – 2.50×    | 0.05×    | 0.01×    | log   |
| Count (`effects.sparksCount`)                | 0.35× – 3.00×    | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.sparksLifetime`)          | 0.35× – 3.00×    | 0.05×    | 0.01×    | log   |
| Spread (`effects.sparksSpread`)              | 0.00× – 3.00×    | 0.05×    | 0.01×    |       |
| Size (`effects.scalingSparksSize`)           | 0.30× – 1.50×    | 0.05×    | 0.01×    | log   |
| Count (`effects.scalingSparksCount`)         | 0.20× – 2.00×    | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.scalingSparksLifetime`)   | 0.20× – 2.00×    | 0.05×    | 0.01×    | log   |
| Spread (`effects.scalingSparksSpread`)       | 0.00× – 3.00×    | 0.05×    | 0.01×    |       |
| Size (`effects.flameSize`)                   | 0.30× – 1.75×    | 0.05×    | 0.01×    | log   |
| Count (`effects.flameCount`)                 | 0.20× – 2.00×    | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.flameLifetime`)           | 0.20× – 2.00×    | 0.05×    | 0.01×    | log   |
| Spread (`effects.flameSpread`)               | 0.00× – 2.00×    | 0.05×    | 0.01×    |       |
| Size (`effects.explosionSize`)               | 0.40× – 3.00×    | 0.05×    | 0.01×    | log   |
| Count (`effects.explosionCount`)             | 0.30× – 2.50×    | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.explosionLifetime`)       | 0.25× – 3.00×    | 0.05×    | 0.01×    | log   |
| Spread (`effects.explosionSpread`)           | 0.00× – 3.00×    | 0.05×    | 0.01×    |       |
| Size (`effects.glitterSize`)                 | 0.50× – 3.00×    | 0.05×    | 0.01×    | log   |
| Count (`effects.glitterCount`)               | 0.35× – 2.00×    | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.glitterLifetime`)         | 0.40× – 2.50×    | 0.05×    | 0.01×    | log   |
| Spread (`effects.glitterSpread`)             | 0.00× – 3.00×    | 0.05×    | 0.01×    |       |
| Size (`effects.sustainSize`)                 | 0.35× – 1.50×    | 0.05×    | 0.01×    | log   |
| Count (`effects.sustainCount`)               | 0.35× – 3.00×    | 0.05×    | 0.01×    | log   |
| Lifetime (`effects.sustainLifetime`)         | 0.35× – 2.50×    | 0.05×    | 0.01×    | log   |
| Spread (`effects.sustainSpread`)             | 0.00× – 3.00×    | 0.05×    | 0.01×    |       |
| Pulse amount (`effects.pulseAmount`)         | 0.15× – 1.50×    | 0.05×    | 0.01×    | log   |
| Pulse decay (`effects.pulseDecayMs`)         | 100 ms – 1000 ms | 10 ms    | 2 ms     | log   |
| Sounding glow (`effects.soundingGlowAmount`) | 0% – 100%        | 5%       | 1%       |       |
| Spill strength (`effects.keySpillStrength`)  | 0% – 100%        | 5%       | 1%       |       |
| Spill reach (`effects.keySpillSpread`)       | 0.75 – 4.00      | 0.25     | 0.05     | log   |
| Cone strength (`effects.keyConeStrength`)    | 0% – 100%        | 10%      | 2%       |       |
| Cone spread (`effects.keyConeSpread`)        | 0.25× – 3.00×    | 0.05×    | 0.01×    | log   |

**Playfield panel · render**

| Setting                                   | Range         | Old step | New step | Notes       |
| ----------------------------------------- | ------------- | -------- | -------- | ----------- |
| Particle budget (`render.particleBudget`) | 256 – 4096    | 256      | 256      | whole: kept |
| Bloom strength (`render.bloomStrength`)   | 0.00× – 3.00× | 0.05×    | 0.01×    | log         |
| Bloom radius (`render.bloomRadius`)       | 0% – 100%     | 10%      | 2%       |             |
| Bloom threshold (`render.bloomThreshold`) | 0% – 40%      | 2%       | 0.2%     |             |
| Render scale (`render.scale`)             | 0.50× – 2.00× | 0.05×    | 0.01×    |             |
| Max pixel ratio (`render.maxPixelRatio`)  | 1.00× – 4.00× | 0.25×    | 0.05×    |             |

**Settings · audio**

| Setting                                     | Range     | Old step | New step | Notes |
| ------------------------------------------- | --------- | -------- | -------- | ----- |
| Master (`audio.master`)                     | 0% – 100% | 1%       | 0.2%     |       |
| Crossfade between songs (`audio.crossfade`) | 0 s – 8 s | 0.5 s    | 0.1 s    |       |
| Right hand (`audio.rightVolume`)            | 0% – 100% | 1%       | 0.2%     |       |
| Left hand (`audio.leftVolume`)              | 0% – 100% | 1%       | 0.2%     |       |
| Quiet pre-roll level (`audio.quietLevel`)   | 0% – 100% | 1%       | 0.2%     |       |
| Metronome volume (`audio.metronomeVolume`)  | 0% – 100% | 1%       | 0.2%     |       |

**Settings · library**

| Setting                                      | Range     | Old step | New step | Notes |
| -------------------------------------------- | --------- | -------- | -------- | ----- |
| Show "Check hands" below (`hands.hintBelow`) | 50% – 90% | 5%       | 1%       |       |

**Settings · practice**

| Setting                            | Range              | Old step | New step | Notes       |
| ---------------------------------- | ------------------ | -------- | -------- | ----------- |
| Tempo step (`practice.tempoStep`)  | 1% – 10%           | 1%       | 1%       | whole: kept |
| Pre-roll (`practice.preRollBeats`) | 0 beats – 16 beats | 1 beats  | 1 beats  | whole: kept |

**Settings · appearance**

| Setting                                   | Range        | Old step | New step | Notes |
| ----------------------------------------- | ------------ | -------- | -------- | ----- |
| Panel opacity (`appearance.panelOpacity`) | 30% – 95%    | 1%       | 0.2%     |       |
| Background blur (`appearance.blur`)       | 0 px – 40 px | 1 px     | 0.2 px   |       |
| After (`appearance.hideControlsAfter`)    | 0.5 s – 10 s | 0.5 s    | 0.1 s    |       |

### Results

| Step                                            | Result                                                                                                                                                                                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fast loop                                       | passes, 2.0 min (smoke at the screen's rate: strong HUD 0.02–0.17 ms, weak-cpu 0.07–0.58 ms)                                                                                                                           |
| `npm run check`                                 | passes, 1033 unit tests; no lint errors (4 warnings, all in `e2e/culling.spec.ts`, from `main`)                                                                                                                        |
| `npm run test:e2e:affected` (chromium + polish) | 200 passed, 11 failed, 4.4 min. 10 were tests that counted old steps or read old text (updated, then 11 of 11 passed); 1 was `ERR_NETWORK_CHANGED` during `@player M toggles the metronome` (passed 3 of 3 on its own) |
| The zone check                                  | 5 of 5; with the toast at the bottom, 4 of 4 fail (above)                                                                                                                                                              |
| Long pixel cases, GPU                           | 15 of 15, 1.1 min                                                                                                                                                                                                      |
| Long pixel cases, software WebGL                | 9 of 9, every case 0 px, 6.6 min                                                                                                                                                                                       |
| Floor (mean ms, two runs)                       | Canon 58, 67; dense 233, 233; idle 58, 58 (Phase 1c: 62–64, 233–242, 58)                                                                                                                                               |
| Standard suite, strong (120 Hz)                 | all 52 cells at the screen's rate; engine median 0.51 ms (1c: 0.47)                                                                                                                                                    |
| Standard suite, weak-cpu                        | all 52 cells at the screen's rate; engine median 1.81 ms (1c: 1.99)                                                                                                                                                    |

- **The first standard-suite run doesn't count:** the screen went to 60 Hz partway through the strong run, and engine times doubled in both runs. The repeat is the one in the table. Nothing in this branch runs per frame: the zone is measured only when a hint is hovered or a tooltip opens.
- Phase 1c's report said 84 cells per suite; it was 52 there too. It was my miscount.

### Known issues

- **Esc in a small dialog over Settings closes Settings too.** For example, the profile delete dialog. It happens on `main` as well: 4 of 4 runs there. It isn't from this branch and isn't fixed here.
- **Native `title` tooltips** aren't guarded (above).
- **The `@hands` background-detection timeout** from Phase 1c is still on the roadmap.

**Review**

- [ ] The screenshots at both sizes, especially the docked tempo and loop panels and the full pages.
- [ ] Sliders: arrows, Shift+arrow and PageUp in a few sections; mm values read sensibly (0.235 mm steps, one decimal).
- [ ] Tempo below 25 %: Tempo step 2 %, then the slider's bottom is 2 %.
- [ ] Whether to push and open the pull request.

## Round 2: the full pages as the approved mockup (2026-12-06)

**Status: the shared page shell rebuilt to match the approved after shots; the fast loop and the related e2e pass.** Nothing pushed.

### Done

- **No container:** the page's content sits straight on the dimmed, blurred, frozen scene. The dim and blur are the mockup's: 80 % dark and a 12 px blur. The width is the mockup's (Settings 980 px, 1280 with the colour editor; the picker 1180; shortcuts 1100), with 32 px above and below.
  - `AppPage` is now the dialog chrome only: the backdrop, the frozen scene, Esc, the focus trap.
  - `PageLayout` is the layout: an optional side column, then a header (the title, the page's own controls, a round × at the top right), the body, and a footer under a 1 px divider.
- **Settings:** `TabbedWindow` now renders its tabs as `PageLayout`'s side column, with the divider beside it and the changed-tab dots kept. The header shows the active tab's title (2xl, as in the mockup).
  - The footer appears only on tabs that have one, as before.
  - The × is `close-settings`.
- **Picker:** the title, the search across the header and the ×; a divider under the header; the actions in the footer.
- **Shortcuts:** the title and × in the header; "Change shortcuts…" in the footer.
- **× and Esc** both close the page and return to where you came from; focus goes back to what opened it.
- **CLAUDE.md, Reports:** when building from an approved mockup or prototype, the report shows the build and the mockup side by side at the same size and calls out every difference.
- **Roadmap, Phase 1e:** the same shell, × included, for Library, Bookmarks, Playlists, Stats, Review hands, the benchmark page and About. The loop editor moves onto it too and drops its card and pills.

### Build beside the mockup, 1440 × 900

Same state for both: Minuet, played 3 s, paused, the page opened.

| Approved after shot                                               | Build                                                      |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| ![Settings, mockup](../milestones/m11-phase1d/after/settings.png) | ![Settings, build](feat-m11-ui-zone/round2/settings.png)   |
| ![Picker, mockup](../milestones/m11-phase1d/after/picker.png)     | ![Picker, build](feat-m11-ui-zone/round2/picker.png)       |
| (no mockup for the shortcuts page)                                | ![Shortcuts, build](feat-m11-ui-zone/round2/shortcuts.png) |

**Differences, measured by a pixel diff of each pair:**

| Page     | Pixels off by more than 8 levels | By more than 48 |
| -------- | -------------------------------- | --------------- |
| Settings | 10 830 (0.8 %)                   | 0               |
| Picker   | 779 (0.06 %)                     | 0               |

- Every remaining difference is in the blurred scene behind, which is a slightly different frame each run. Not one pixel of the page's own content differs visibly.
- **One fix to get there:** the first build placed Settings' content column 1 px to the right, because the divider sat outside the 220 px tab column. It is now drawn inside the column, as in the prototype.
- **Shortcuts page:** there was no mockup, so it follows the shell's rules: the title and × in the header, the two-column list, a divider, and "Change shortcuts…" on the right.

### Decisions not in the instructions

- **What gets focus when a page opens:** the first control that isn't the ×, so the ×'s tooltip doesn't show on open. Without this the shortcuts page opened on the × with "Close" showing. The picker still moves focus to its search.
- **With glass blur set to 0** (Appearance), the page's dim rises to 92 % with no blur, since there's no blur to soften the scene; `@settings glass blur 0` checks it. At the default it is the mockup's 80 % with a 12 px blur.
- **Test ids:** Settings' × keeps `close-settings`; the picker's is `picker-close`, the shortcuts page's `sheet-close`.

### Results

- **Fast loop:** passes, 2.0 min.
- **Unit tests** (`src/ui`, `src/core/settings`): 162 passed.
- **Related e2e** (chromium): settings, picker, shortcuts, shortcuts layout, the zone check, long names, colours, hands, profiles, backup, welcome. 64 passed, 1 failed: `@colours the piano roll follows an edited set` failed once under the parallel run, then passed 3 of 3 on its own.
- **Round 1's screenshots** of Settings, the picker and the shortcuts sheet (`1440-…`, `1024-…`) show the first shell. The ones above replace them.

**Review**

- [ ] The side-by-side shots above.
- [ ] × and Esc on each page: back to where you came from.
- [ ] Whether to push and open the pull request.

## Round 3: the Esc rule, roadmap; plan for the right column (2026-12-06)

**Status: the Esc rule is built and tested. The right-column controls are planned with a prototype screenshot, waiting for approval; nothing built.** Nothing pushed.

### Done

- **The Esc rule:** Esc closes only the topmost layer (tooltip, dialog, side panel, page), one per press.
  - **Reka** gives Esc to its newest open layer.
  - **Our own handlers defer to it** (a dialog's other close keys, the docked panel, the player's "cancel waiting for samples"). They act only when nothing else is open above them (`src/ui/input/layers.ts`).
  - **A dialog that closes on Esc marks the press as handled,** so a side panel or the player beneath doesn't take the same press.
  - **Reka alone isn't enough:** a tooltip that has closed stays mounted in Reka's layer stack, and a dialog under it would never count as topmost. So dialogs keep their own Esc, gated on being topmost.
  - **Fixes the bug from Round 1:** Esc in a dialog over Settings no longer closes Settings too (it does on `main`, 4 of 4).
- **Side panel:** it now focuses its first control, not its ×. Before, the ×'s tooltip opened with the panel and took the first Esc.
- **Tests:**
  - **New, `e2e/escape.spec.ts`:** a dialog over Settings, then a tooltip, then Settings; and a page over the side panel, then a tooltip, then the panel. One layer per press each time.
  - **`@settings … Esc`:** now expects the tooltip, then the page.
  - **`@shortcuts hints and tooltips…`:** closes Settings by its × and focuses Play instead of hovering it. The hover left "Next bar"'s tooltip showing 1 time in 8, with or without this round's changes; focusing passed 10 of 10.
- **Roadmap:**
  - Phase 1e lists every remaining page for the shell, × and Esc rule (Library with its Bookmarks and Playlists tabs, Stats, the loop editor without its Home button, card and pills, Review hands, the benchmark page, About).
  - `@colours the piano roll follows an edited set` is under E2e follow-ups as a flake (3 failures in about 6 parallel runs, every one alone passed).
- **Plan for the right-column controls:** `docs/milestones/m11-phase1d-plan.md`, "Round 3 plan", with the prototype `docs/milestones/m11-phase1d/after/playback-options.png` (1440 × 900).

### Results

- **E2e, 12 specs** (escape, settings, player, picker, shortcuts, profiles, colours, loopJump, loopBounds, protectedZone, backup, library):
  - 100 of 101 on the first run. The one failure, the side-panel Esc chain, failed once in parallel with no error captured, then passed 4 of 4 alone and 12 of 12 with 6 workers.
  - Then, over three runs of 6 of those specs: 2 colours flakes and 1 failure of the hints test; that test is fixed above.

**Review**

- [ ] The prototype screenshot and the Round 3 plan: the toggles' behaviour and questions 1–6.

## Round 4: the right column and Playback options (2026-12-06)

**Status: built as approved; the fast loop and the full validation pass (one e2e failure, the known colours flake).** Pushed; pull request opened.

### Done

- **The right column, top to bottom:**
  - **Playback options** (new icon: a play triangle over a slider bar, unlike the playfield panel's sliders), shortcut **C**;
  - **Loop**, with "bars 17–32" beside it: the last range, and with none chosen yet it opens the panel at Loop;
  - **Tempo**, with "85%": the chosen practice tempo ↔ 100 %, and with none chosen it opens the panel at Tempo;
  - **Pre-roll** (new icon: three count-in beats into a bar line), with "4 beats": count-in on ↔ off with the panel's beats, and with none chosen it opens the panel at Pre-roll;
  - **Metronome** and **Save as bookmark**, as before.
  - The toggles' memory is forgotten when another song or bookmark loads; a loaded bookmark's loop, tempo and beats count as chosen.
- **Playback options panel** (`PlaybackPanel`, in `DockedPanel` restyled to the page style: title and round ×, a 1 px divider on its left, no card, 380 px):
  - Tempo (`TempoSection`), Loop (`LoopSection`), Pre-roll (beats and sound), Metronome ("When on": Always / Pre-roll only, and the volume), then "Back to ⟨loaded⟩" at the bottom.
  - Gone: the loop dropdown arrow, the tempo popover, "Back to start" and the panel's "Save as bookmark".
  - Only the × has a tooltip, to its left. Reset icons keep their accessible names and show no tooltip (`resetTooltipsKey`).
  - Opened at a section, it scrolls there and focuses the section's first field or slider (not a reset icon).
- **Shortcut:** `togglePlaybackOptions`, default **C**. O is Change song; C clashes with nothing (`commands.spec`'s clash checks pass) and can be rebound in Settings → Shortcuts.
- **Brief:** decision 60's right column rewritten.

### Build beside the prototype, 1440 × 900

The same state for both: Minuet, loop 17–32 on, 85 %, 4 beats of pre-roll, paused at bar 17, the panel open.

| Approved prototype                                                 | Build                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------ |
| ![Prototype](../milestones/m11-phase1d/after/playback-options.png) | ![Build](feat-m11-ui-zone/round4/playback-options.png) |

**Differences** (a pixel diff of the panel, x ≥ 1060, finds them all here; everything else matches):

| Where          | Prototype                                 | Build                                                            | Why                                                                             |
| -------------- | ----------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Loop's buttons | "Looping", "Clear", "Back to full song"   | "Looping", "Clear"                                               | answer 1: "Back to ⟨loaded⟩" at the bottom of the panel                         |
| Bottom         | nothing                                   | "↺ Back to / Full song"                                          | answer 1                                                                        |
| Pre-roll value | "0 beats", thumb at the right             | "4 beats before bar 17", thumb 4 beats in                        | the prototype was static and read the stored setting; the build shows the state |
| Metronome      | "Metronome: Off / Pre-roll only / Always" | "When on: Always / Pre-roll only"                                | answer 3                                                                        |
| Icons          | placeholders                              | the approved designs (play-over-bar, three dots into a bar line) | answer 6                                                                        |

The rest has the same positions and spacing: the header, Tempo, Loop's slider and fields, the section dividers, and Pre-roll and Metronome after the rows above. To get there, the loop buttons' extra 4 px went, and the panel's bottom padding is 12 px, so "Back to" fits at 900 px tall without a scrollbar (a scrollbar narrowed the content by 10 px).

### Tests

- **New, `e2e/playbackOptions.spec.ts`:**
  - C, × and Esc; focus back to the icon;
  - the tempo, pre-roll and loop toggles, each opening the panel at its section when nothing is chosen;
  - the metronome's "When on";
  - only the × has a tooltip, and it sits to the ×'s left.
- **Updated:** every loop and tempo test opens the panel by its icon. "Back to start" became Stop. "Save as bookmark" is the icon. The loop toggle with no range now opens the panel (the shortcuts and HUD tests). The zone check opens the one panel.

### Results

| Step                                            | Result                                                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Fast loop                                       | passes, 2.0 min                                                                                 |
| `npm run check`                                 | passes, 1033 unit tests; no lint errors (4 warnings, all in `e2e/culling.spec.ts`, from `main`) |
| `npm run test:e2e:affected` (chromium + polish) | 218 passed, 1 failed: `@colours the piano roll follows an edited set`, the flake on the roadmap |
| Long pixel cases, GPU                           | 15 of 15, 1.1 min                                                                               |
| Long pixel cases, software WebGL                | 9 of 9, every case 0 px, 6.1 min                                                                |
| Floor (mean ms, two runs)                       | Canon 58, 58; dense 233, 225; idle 58, 58                                                       |
| Standard suite, strong (120 Hz)                 | all 52 cells at the screen's rate; engine median 0.46 ms                                        |
| Standard suite, weak-cpu (120 Hz)               | all 52 cells at the screen's rate; engine median 1.86 ms                                        |

**Review**

- [ ] The right column and the panel, with the side-by-side above.
- [ ] The two icons.
- [ ] The pull request.
