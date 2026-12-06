# Fix report: right-column toggles, cage borders, layer order

## Round 1: toggles and borders built; layer order planned (2026-12-06)

**Status:** items 1 and 2 are built and tested; item 3 is planned with before/after screenshots, waiting for approval. Nothing pushed. Phase 1e isn't started.

### 1. The right column's icons always toggle

- **The bug:** reproduced as described. After a reload nothing was remembered, so Loop and Tempo opened the panel. That was Phase 1d's "nothing chosen → open the panel at its section" fallback, now removed. No icon opens the panel any more.
- **Tempo:**
  - It brings back the song's last practice tempo, remembered per profile and per song across reloads (`songMemoryStore`, localStorage `pianomeister.songMemory`; read defensively by `parseSongMemories`, with unit tests).
  - With none, it uses the new setting **Default practice tempo**: Practice tab, Tempo section, 75 %, 5–200 % in steps of 1 %, with reset.
- **Loop:** it brings back, in order:
  1. the song's last loop range, remembered across reloads; a range chosen in the panel with the loop off counts, as before;
  2. else the loaded bookmark's range;
  3. else the playhead's bar and the next three.
- **Pre-roll:** as before (the last beats this visit). **Decision not in the instructions:** with nothing remembered it used to open the panel, which the new rule forbids, so it now turns on **one bar's worth of beats** (3 in 3/4).
- **Metronome:** unchanged.
- **Tests:**
  - **New:** e2e "on a fresh profile after a reload, every right-column icon toggles; none opens the panel" (tempo 75 %, loop bars 1–4, pre-roll 3 beats, metronome).
  - **New:** e2e "the tempo and loop icons bring back the song's own tempo and loop after a reload" (85 %, bars 5–8).
  - **New:** e2e "the Default practice tempo is what the tempo icon turns on for a new song".
  - **Updated:** two older tests that expected the panel to open.
- **Results:** related e2e passed 63 of 65 and then 53 of 55. The other two each failed once on loading under parallel load (the song not loaded within 10 s), then passed 6 of 6 alone.

### 2. Cage borders centred on the outline

- **Hand and pedal cages:** the border is centred on the outline, half outside and half inside, so a thicker border grows both ways. The quad reaches half the border width beyond every closed edge. The fill stops at the outline; the shape stops at the border's outer edge, rounded corners included.
- **Seen in** `docs/milestones/m11-layers/before-thick-bar3.png` against `after-thick-bar3.png` (Classic, borders 0.4, bar 3). The long green note along the left cage's edge used to cover the whole border; now the outer half shows.
- **Tests:** cage e2e 4 of 4; fast loop passes (2.0 min).

### 3. Playfield layer order: plan

- **`docs/milestones/m11-layers-plan.md`:** every current layer mapped onto the 16 requested layers, with before/after sheets in `docs/milestones/m11-layers/` (Study and Classic, thick borders, a loop with Next repeat).
- **Three changes:**
  - the lane, boundary, bar/beat and loop lines go under the cages;
  - the right hand cage goes over the left;
  - every sustain tail draws before any head.
- **Five things that don't fit, each with a proposal:** the loop tint (applied by each layer), the glow (the bloom composite), the key labels (drawn with the keys), the playlist seam and the debug guides.
- **The order change** was prototyped for the after sheet, then reverted; it waits for approval.

**Review**

- [ ] The toggles on a fresh profile after a reload, and the Default practice tempo setting.
- [ ] Pre-roll with nothing remembered: one bar's worth of beats.
- [ ] The centred borders (`after-thick-bar3.png`).
- [ ] The layer plan: the mapping and the five "doesn't fit" proposals.
