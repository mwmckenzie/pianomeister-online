# Playfield layer order: plan (branch `fix/m11-toggles-layers`)

The requested order, bottom to top, mapped onto every layer the engine draws today. Draw order in the main scene is `renderOrder` (all these layers are transparent and don't write depth, except note heads and the keyboard). Note names, key labels and the playlist seam's label have their own overlay pass, and bloom is a pass of its own.

## Screenshots

`m11-layers/before.jpg` (`main`) and `m11-layers/after.jpg` (centred borders and this order, prototyped): the cages demo at Medium, 35°, six cells each.

| Cell                                       | What to look at                                                                                                 |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Study, cages on, bar 3                     | lane, bar and beat lines now under the cages' fill                                                              |
| Classic, cages on, bar 3                   | the same, in Classic                                                                                            |
| Classic, thick borders (0.4), bars 3 and 9 | the borders now centred on the outline: the outer half shows beside the long notes that lie along a cage's edge |
| Classic, loop bars 3–4, Next repeat        | the loop lines under the cages; the repeat ghosts in the note order                                             |
| Study, thick borders (0.4), bar 9          | Study's lines with the thick borders                                                                            |

Full size, Classic with thick borders, bar 3: `m11-layers/before-thick-bar3.png`, `m11-layers/after-thick-bar3.png`. Before, the long green note on the left cage's edge covers the border's whole width; after, the outer half stays visible.

At these sizes the order change is subtle: lines that crossed a cage now sit under its translucent fill instead of over it, and black tails no longer draw over white heads where they meet.

## The mapping

| #   | Requested layer                                                                | Today (`renderOrder`)                                                                    | Change                                                           |
| --- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1   | Highway background, incl. black-key lane shading                               | surface 0, black lanes 0.5                                                               | none                                                             |
| 2   | Loop region tint                                                               | not a layer: every highway, cage, note and name shader dims outside the loop (`loopDim`) | see "Doesn't fit"                                                |
| 3   | Highway edges and vertical lines (lanes, B/C, E/F)                             | lane lines 2, B/C and E/F boundary lines 2.1                                             | **to 0.6 and 0.62**, under the cages                             |
| 4   | Bar and beat lines                                                             | grid 2                                                                                   | **to 0.7**                                                       |
| 5   | Loop start/end lines                                                           | 2.5                                                                                      | **to 0.8**, under the cages                                      |
| 6   | Pedal cages (fill, stripes, centred border)                                    | 1                                                                                        | none (now above the lines); border centred, built                |
| 7   | Left hand cage                                                                 | 1.1 (shared with the right)                                                              | **1.1**, its own                                                 |
| 8   | Right hand cage                                                                | 1.1                                                                                      | **1.15**, over the left                                          |
| 9   | Sustain tails, under all heads                                                 | white 3, black 3.6, black ridges 3.65 (black tails drew over white heads)                | **white 3, black 3.02, ridges 3.04**: every tail before any head |
| 10  | Note heads, white and black, depth-tested; Next repeat ghosts the same, dimmed | white heads 3.1, black outline 3.5, black heads 3.7; ghosts copy their source's order    | none (the outline stays between them, as now)                    |
| 11  | Note glow (bloom halo), over the notes                                         | the glow scene, composited by the bloom pass                                             | none                                                             |
| 12  | Hit line, always visible                                                       | 4                                                                                        | none                                                             |
| 13  | Keyboard (keys, light, spill, press depth)                                     | keys 6, light cones 6.4                                                                  | none                                                             |
| 14  | Particles and effects                                                          | smoke 6.9, particles 7, held glow 7                                                      | none                                                             |
| 15  | Note names and key labels (overlay pass)                                       | note names: the overlay pass; **key labels: 6.5, in the main scene with the keys**       | see "Doesn't fit"                                                |
| 16  | Screen effects (bloom composite, vignette)                                     | bloom composite, then vignette                                                           | none                                                             |

The stencil note masks (0.5) stay: they keep a cage's fill from tinting the notes over it, which the cages test checks.

## Doesn't fit

1. **Loop region tint (2)** is not a layer. Each layer's shader dims its own fragments outside the loop, so the lines, cages, notes and names outside the loop dim too (brief milestone 9.2: loop visibility). Making it one layer above the background would leave the lines, cages and notes at full strength outside the loop. Proposed: keep it as it is and record it in the decision as "applied by each layer".
2. **Note glow (11) and the bloom composite (16)** are one pass: bloom runs once after the main scene, so the halo goes over everything, the keyboard included, not only over the notes. Proposed: record 11 as "the bloom halo, composited in 16".
3. **Key labels (15)** are drawn with the keys (6.5), so a pressed key carries its label down with it and the effects above can cover it. Moving them to the overlay pass would draw them over particles too. Proposed: keep them with the keyboard (13) and record that in the decision.
4. **The playlist seam** (listening mode: a band and line where one song ends and the next begins) shares the loop lines' level. Proposed: with the loop lines (5), and its label in the overlay pass.
5. **The debug look-ahead guides** (`?guides=1`, 5) are a developer aid. Proposed: listed as outside the order.

## Building it

- **The order:** `ORDER` in `Engine.ts` and the three highway line levels in `Highway.ts` (prototyped and reverted; about 20 lines).
- **Pixel checks:** the GPU pixel cases and the software-WebGL exact case will see the lines under the cages. Their references come from the same frames, so they compare like with like, but a can-fail run will be shown.
- **Docs:**
  - **The brief:** a new decision with the 16 layers and the five notes above.
  - **CLAUDE.md:** a pointer under Design rules ("Playfield layer order: brief decision N; every new layer is placed in it").

## Question

The five "Doesn't fit" proposals above (loop tint, glow, key labels, seam, guides): agreed?
