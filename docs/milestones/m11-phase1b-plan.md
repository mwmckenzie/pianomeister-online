# Milestone 11, Phase 1b plan: cheaper note heads

Branch `feat/m11-head-detail`, from `main` after #33. **Plan only:** nothing below is built. The screenshots and numbers come from a throwaway prototype (a build-time switch in `HeadLayer`), which is not committed.

## Why

Round 3 of Phase 1a: on the Floor (no GPU, CPU 4×, 1280 × 720, Off), about 75 of Canon's 117 ms are the rounded note heads. A rounded head is 972 triangles: a box cut 9 × 9 on every face, with 4 segments in each bevel. A square head is 12. Software rendering pays per triangle (see "Two more ideas" below), so the question is how few triangles still look rounded.

## The options

| Option | What                                                                                            | Triangles a head              |
| ------ | ----------------------------------------------------------------------------------------------- | ----------------------------- |
| Today  | 4 bevel segments                                                                                | 972                           |
| (a)    | Fewer bevel segments: 3, 2 or 1                                                                 | 588 / 300 / 108               |
| (b)    | Distance: full heads up to a split, a cheaper head beyond it                                    | 972 near, the cheaper one far |
| (c)    | A 12-triangle box; the shader bends the normal near the edges, so the light falls as on a bevel | 12                            |

How (b) avoids a pop: each head is drawn by exactly one of two meshes, by its start tick against the split. Below the split the frame is unchanged (measured: at most 1 level, a few pixels). The pop is the difference between the two head shapes at the split, where a head is about 1 bar away and small. The far screenshots below show that difference.

## Screenshots

Canon, bar 30, paused, High quality, 1600 × 900, real GPU. Each sheet shows the same crop for today, (a) at 2 segments, (a) at 1 segment and (c). Option (b) is today's near crop plus the far crop of the cheaper shape it uses.

**Normal view, DPR 1:**

- Study: [near the hit line](m11-phase1b/study-near.png) (2×), [far end](m11-phase1b/study-far.png) (3×)
- Classic: [near the hit line](m11-phase1b/classic-near.png) (2×), [far end](m11-phase1b/classic-far.png) (3×)

**Worst case: pixel ratio 2 (tablets, Retina), camera at its closest (distance −0.6):**

- Study: [near the hit line](m11-phase1b/study-close-near.png), [far end](m11-phase1b/study-close-far.png)
- Classic: [near the hit line](m11-phase1b/classic-close-near.png), [far end](m11-phase1b/classic-close-far.png)

What I see:

- **(a), 2 segments:** I can't tell it from today, even in the worst case.
- **(a), 1 segment:** in the worst case, a little flatter at the corners (a chamfer with smooth light). Hard to see.
- **(c):** at DPR 1 it is close. In the worst case the corners are plainly square near the hit line (B and C♯), because the outline stays a box. The light only fakes the bevel.

Pixels that differ from today (1600 × 900, out of about 1.2 M on the highway; level > 16 of 255 in brackets). Study: 2 segments 3,800 (40), 1 segment 4,900 (490), (c) 7,200 (2,200). Classic is lower for each.

## Floor numbers

Floor smoke (`bench-render --no-gpu --size=1280x720 --throttle=4`), mean frame time in ms, two interleaved rounds per variant. **Two sessions**: today's heads ran 122 ms in the first and 130 ms in the second, so compare only within a session.

| Session | Variant                                        | Canon      | dense        | idle       | Canon triangles |
| ------- | ---------------------------------------------- | ---------- | ------------ | ---------- | --------------- |
| 1       | Today (4 segments)                             | 122, 122   | 502, 505     | 115, 113   | 278 k           |
| 1       | (a) 3 segments                                 | 86, 86     | 353, 355     | 78, 83     | 183 k           |
| 1       | **(a) 2 segments**                             | **63, 65** | **230, 234** | **60, 59** | 100 k           |
| 1       | (a) 1 segment                                  | 49, 48     | 130, 137     | 46, 44     | 44 k            |
| 1       | (c) box, bevel in the shader                   | 43, 44     | 81, 97       | 41, 38     | 17 k            |
| 2       | Today (4 segments)                             | 130, 135   | 536, 529     | 125, 120   | 278 k           |
| 2       | (a) 1 segment                                  | 58, 55     | 144, 152     | 53, 51     | 44 k            |
| 2       | (b) 4 segments near, 1 far, split ½ look-ahead | 125, 127   | 393, 371     | 115, 110   | 193 k           |
| 2       | (b) 4 near, (c) far                            | 116, 119   | 342, 353     | 118, 115   | 172 k           |
| 2       | (b) 2 near, (c) far                            | 80, 72     | 179, 175     | 66, 64     | 73 k            |
| 2       | (b) 2 near, 1 far                              | 80, 77     | 219, 211     | 68, 67     | 93 k            |

- Time follows triangles closely: about 0.3 ms per thousand, on a floor of about 38–40 ms that heads don't touch (round 3's square boxes: 40–42).
- **(b) costs more than it saves.** Each split adds a mesh, its glow twin and its cage mask, and both windows move every frame. With full heads near, it saves little (125 against 130). With 2 segments near it is slower than 2 segments everywhere: 72–80 against 63–65, though those two ran in different sessions (session 2 ran about 7 % slower); in the same session it is slower than 1 segment everywhere (77–80 against 55–58).
- **The 33 ms target isn't reached by heads alone.** At 2 segments Canon is about 64 ms; even square heads leave about 40. The rest is for a later phase (round 3: half the pixels helps only once heads are cheap).

### Two more ideas, measured and dropped

- **Shared vertices** (an indexed head, the same triangles): pixel-identical to today, but no faster on the Floor (122 → 121, 117). Software rendering pays per triangle here, not per vertex.
- **Without the triangles that face down:** not invisible (the lower bevels show from the side at shallow angles), and at 2 segments no clear gain (65, 67 in session 2, against 63, 65 for plain 2 segments in session 1). At 4 segments it saved about a fifth (130 → 105).

## Recommendation: (a) at 2 segments

- **Why:** half the Floor's frame time on Canon (about 122 → 64 ms) and 2.2× on dense music, with no difference anyone can see, even in the worst case. It is one constant and one unit test: no new meshes, no shader change, nothing more for loops, glow or masks.
- **Not (b):** slower than (a) alone, and the most code (a second mesh, twin, mask and window per head layer, and loop repeats).
- **Not (c):** about 20 ms more on the Floor than 2 segments, but the square outline shows near the hit line on large screens. It could become the Off quality level later, if you want one.

## Build (after approval)

1. **First, the validation change** in `docs/performance.md` ("Full validation: next round"): 1 redraw on software WebGL, its limit back to 15 minutes, 20 redraws kept on the GPU.
2. **Heads at 2 segments.** `buildBevelTemplate` takes the number of segments; heads ask for 2, the keyboard's rounded keys keep 4 (88 keys; not part of this). Ridges stay square.
3. **Tests:** a unit test for the head template's triangle count (300) and that the keys still use 4. The culling pixel tests compare culled against unculled frames, so they still hold. This change is meant to be seen: you judge it from new screenshots, not a pixel test.
4. **Measure:** the fast loop, and Floor smoke before and after in one session, twice each.
5. **Report**, then stop. The full validation (with step 1) comes before this branch's pull request.

## Questions

1. **2 segments, as recommended?** Or 1 segment (about 10 ms more saved on Canon, slightly flatter corners in the worst case), or (c)?
2. **Off quality:** today it draws the same heads as High. Should Off use 1 segment or (c), at the cost of a visible difference at that level? My default: no, one head shape for every level.
3. **The rest of the Floor gap (about 40 ms not from heads):** a later phase, as planned, unless you want it looked into now.
