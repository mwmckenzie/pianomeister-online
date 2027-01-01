# Milestone 18, round 1: the plan

**Approved by Matt on 2026-12-17, A to G.** Where the text below differs, these apply:

- **A:** the beat comes from the song's meter: the dotted beat in compound meters, the half note in cut time. The window is a quarter of it, never under 100 ms, and never reaches the next written note of the same pitch.
- **F:** a bookmark's own name shows in brackets after the bars where there is room, shortened when long: "Bars 17–32 (B section) · 85%".
- **G:** the developer switch is off by default.
- **The findings** about his playing (section 1) are unconfirmed: Matt doesn't remember. Round 6 on the Gram checks them.

**Changed by Matt on 2026-12-31 (round 6),** after his 31 December backup. These replace what the text below says:

- **Matching follows drift** (section 2, "Loops that were played, but shifted"): no longer "no re-timing". Early and late are still told against the song.
- **D is reversed:** calibrated takes from before the milestone are analysed.
- **G falls away:** every press is kept, always, so there is nothing for the switch to keep. Section 8's "only the presses of kept loops" and "a loop without a match leaves nothing" no longer hold.
- **Drift** (section 3) is the rate of one time through once it has settled after its start, with the start told apart. It was the second half against the first, per session.
- **A time through that can't be lined up says so,** with no figures.
- **The "calibrate again" hint** (section 1) is gone; one based on a steady early or late lean is planned for milestone 21 (the notes engine).
- **"Keep a loop from"** (section 7) is now "Measure a loop from".

For the spec in `m18.md`. Pictures are in `docs/design/m18/`. No app code has changed: the mockups were built in a throwaway copy of the app.

**What the figures come from:** Matt's two backups. The second holds everything in the first: seven takes of the Minuet in G, all from 16 December. So bars, notes and loops are shown on real playing. Views over weeks and months are also shown with simulated data, and those pictures say "EXAMPLE DATA" in an orange label.

## Decisions for Matt

| #   | Question                                  | Proposal                                                                                                                              |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A   | The window in 6/8 and in fast songs       | **A quarter of the beat you feel (a dotted quarter in 6/8), never under 100 ms.** Today's rule gives 49 ms in The Wild Horseman       |
| B   | Letting go early while the pedal is down  | **Its own quiet mark (a hollow dot),** still counted as early                                                                         |
| C   | The release band on very short notes      | **At least 40 ms.** A quarter of an ornament note's length is only 19 ms at 75%                                                       |
| D   | Takes from before this milestone          | **Leave them out of the analysis,** but don't delete them. Four of the seven have no calibration, the other three the first, high one |
| E   | Highest tempo in Stats, with the keyboard | **Count kept loops only.** Otherwise bars 1–4 show 100%, from two loops with no matched notes                                         |
| F   | A bookmark's own name ("B section")       | **Not on Home or in Stats;** it stays in the bookmark lists. Your display rule doesn't name this case                                 |
| G   | Tuning on the Gram, round 6               | **A developer switch that keeps every loop,** off by default. Loops below the minimum are otherwise gone and can't be judged again    |

Brief decisions 75 and 142 change with this milestone (You play, what a take keeps). Both are updated in round 2.

## 1. What the takes show

Bars 1–4, right hand: 51 times through the loop. **24 kept, 22 below the minimum, 5 without a match.**

- **The offset:** every figure here uses **50 ms**, from the last calibration (±7 ms). The middle attack of the kept loops is then 6 ms early in one take and 14 and 33 ms late in the other two. At 104 ms it's 38, 16 and 6 ms early.
- **Steadier at the faster tempo:** the middle loop's attack spread is ±63 ms at 60% and ±35 ms at 75%. The 75% session came two hours later, so this may be practice, not tempo.
- **Bars 3 and 4 are the least steady** (±69 and ±72 ms, against ±56 and ±52). Bar 4 is also 45 ms late.
- **The ornament in bar 3:** the tempo drops to about 92% there.
- **The B in bar 1** is held about 235 ms too long.
- **Hands together:** the left hand lands about 12 ms after the right, and later than it in 16 of the 24 loops.

"±35 ms" means that half of the presses lie within a band 70 ms wide. Single wild notes don't move it.

### Loops that were played, but shifted

In the 75% take's 6th loop, 17 of the 18 notes are there, about 0.8 beat early. Only 2 match, so it counts as below the minimum. The spec is clear (no re-timing), and I kept to it. Two effects to know:

- **"Below the minimum" doesn't always mean few notes were played.** The page says "below the minimum", never "missed".
- **"Calibrate again" would have shown after that session** (11 of 21 loops below), though calibration wasn't the cause. The wording is therefore careful: "If you were playing along with the song, calibrating again may help."

## 2. Matching and the minimum

| Window       | Loops kept | Best score by chance |
| ------------ | ---------- | -------------------- |
| 1/8 beat     | 11         | 11%                  |
| 3/16 beat    | 17         | 11%                  |
| **1/4 beat** | **24**     | **11%**              |
| 1/3 beat     | 29         | 22%                  |
| 1/2 beat     | 36         | 28%                  |

"By chance": good loops compared with the song at a wrong position, 1 to 2.5 beats off.

- **A quarter beat stays.** A wider window keeps more loops, but also more accidental matches.
- **50% stays.** In a finer search over all loops, poor ones included, a wrong position never matched more than 7 of 18 notes (39%).
- **The beat:** the window follows the beat you feel. Nine of the 45 bundled songs would still have a window under 100 ms at full tempo when counted by the written beat; with your spread of 35 to 63 ms that loses good notes. Hence decision A.
- **The other hand's notes** aren't extra notes. You played the left hand too while practising the right: a press that fits the other hand's part is set aside. Only a press that fits neither counts as extra.
- **A loop cut short** (by a pause or the end) is measured against all of the loop's notes. It's kept only if enough of the whole loop was played.
- **Presses just before a loop wraps** can belong to the next time through. They are kept with that loop.

## 3. The measures

Matched notes only; unplayed and extra notes are counted beside them. Each figure is the middle value (median), with the spread described above.

| Measure            | Formula                                                                                                        | On the takes                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Attack**         | Your press minus the song's, in ms                                                                             | Middle loop ±63 ms at 60%, ±35 ms at 75%                                           |
| **Release**        | Your release minus the written end. In time within 1/8 beat, at most 1/4 of the note, at least 40 ms           | Six of the eight quarter notes are let go 330 to 515 ms early, with the pedal down |
| **Tempo**          | Between presses on neighbouring beats, as a % of the song's. Average, variation, and second half against first | ±2 to 15% from beat to beat in one loop                                            |
| **Pedal**          | Where it came up, how long for, and changes per loop                                                           | One change per loop, up for about 0.1 s                                            |
| **Loudness**       | Velocity, 1 to 127: middle, range, evenness                                                                    | 82 to 98 per note                                                                  |
| **Hands together** | Left press minus right press, for notes written together                                                       | 12 ms after, ±17                                                                   |
| **Chords**         | Last press minus first press                                                                                   | Bar 1's chord: 18 ms in the middle, 2 to 53                                        |

![Every measure on the real takes](../design/m18/measures.jpg)

- **Loudness against the song works for about half the library.** 23 of the 45 songs, this Minuet included, have one or two loudness values throughout. For those the page shows only your range and evenness.
- **Pedal marks exist in 16 of the 45 songs.** Elsewhere there is nothing to compare with.
- **Hands together and Chords** show only when you practise both hands, or when the hand has chords. In the picture they use the left hand you played along.
- **Enough to measure:** a note needs 3 presses; a bar needs half its notes matched, in 3 loops; a session needs 3 kept loops before it's compared.
- **One loop's tempo drift is mostly noise** (up to ±185 ms between its halves). It's shown per session, not per loop.

## 4. The plan questions

1. **Pedal figures:** not how long it's down; at 91 to 97% that says nothing. Useful are where you change it and how long it's up. In the kept loops, 20 of the 34 changes come just after a barline. The notes still sounding under the pedal (6 to 7 on average) go behind "More".
2. **ms or beats:** **ms everywhere on the page.** Your hands, your ears and the calibration work in ms, and the figures stay comparable between tempos. Beats are used only inside the app, for the windows. A note's details show both.
3. **Phrase length: 4 bars, counted from bar 1.** A pickup joins the first phrase, and the last one may be shorter. Over the library that's about 51 notes (both hands), and a stumble costs only 4 bars. None of the phrases in your three full-song takes reached 50%, so no real one could be shown.
4. **First on the page:** the measure over time with the tempo under it; the last session against the one before and your best; the tempo it holds at. The other five are behind "More comparisons".
5. **Very little data:** one session shows the notes, the dots and "Only 4 loops so far". Comparisons start at the second session, lines over time at the third. Until then the line goes loop by loop.

## 5. The page

|                      | Real takes                                                                             | Simulated                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A song's passages    | [Desktop](../design/m18/song.jpg)                                                      | [Desktop](../design/m18/song-example-data.jpg), [phone](../design/m18/song-phone-example-data.jpg) |
| A passage            | [Desktop](../design/m18/passage-desktop.jpg), [phone](../design/m18/passage-phone.jpg) | [25 sessions, everything open](../design/m18/passage-example-data.jpg)                             |
| Very little data     | [One session, 4 loops](../design/m18/passage-little-data.jpg)                          |                                                                                                    |
| Every over-time view | [On the real day](../design/m18/over-time.jpg)                                         | In the passage picture above                                                                       |

![A passage on the real takes](../design/m18/passage-desktop.jpg)

- **Colours:** blue is early, orange is late, grey is on time. No red or green, since nothing is graded. Other measures use the app's green.
- **Dots:** one per press, the last 40 loops; older sessions are dimmer.
- **An outlined note** has too few presses to measure.

### The views over time

| View                             | What it answers                                | Where |
| -------------------------------- | ---------------------------------------------- | ----- |
| The measure over time, and tempo | Is it getting steadier, and at what tempo?     | First |
| Last session, before, best       | How did today go?                              | First |
| The tempo it holds at            | How fast can I play it and stay steady?        | First |
| This month against the last      | What changed, bar by bar?                      | More  |
| Note by note, then and now       | Which notes improved, and which didn't?        | More  |
| The tempo it holds at, over time | Is my steady tempo rising?                     | More  |
| Loops below the minimum          | How much of my practice could be measured?     | More  |
| Every measure over time          | Did something get worse while this got better? | More  |

- **Your best** is the steadiest earlier session at the same tempo or faster. A slow session would otherwise always win.
- **It holds at** the highest tempo where the middle loop's spread is within ±50 ms, from 3 loops on. On your takes: 75%. The limit is a setting.

## 6. Home and Stats

| Home                                                                                               | Stats                                                                                                                                              |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Today](../design/m18/home-today-example-data.jpg), with the collision                             | [Today](../design/m18/stats-today-example-data.jpg)                                                                                                |
| [New](../design/m18/home-new-example-data.jpg), [phone](../design/m18/home-phone-example-data.jpg) | [New](../design/m18/stats-new-example-data.jpg), [table](../design/m18/stats-table-example-data.jpg), [your practice](../design/m18/stats-new.jpg) |

- **The collision:** "Maybe next" and the Highlight are placed apart, at fixed heights. When the chips take two lines they reach the Highlight. Stacking the two fixes it at any length.
- **Tempo progress lists passages,** not bookmarks, so it also works without one. Filled points are with your keyboard, hollow ones without.
- **"Top bookmarks" becomes "Top passages"** when one song is chosen.

## 7. Settings and the song info line

[The MIDI tab](../design/m18/midi-tab.jpg), [before calibrating](../design/m18/midi-tab-uncalibrated.jpg); [the line](../design/m18/song-info.jpg), [before calibrating](../design/m18/song-info-uncalibrated.jpg).

- **"Keep a loop from 50%"** is the minimum. The other limits go behind "Advanced" in the same section.
- **The line** shows when one hand is practised, a hand is silenced, or calibration is missing.

## 8. Storage

- **One take per stretch, as now,** holding only the presses of kept loops, plus one line per time through: kept or below, matched notes, all notes, tempo.
- **A loop without a match** leaves nothing.
- **Backup format 1.9.** Backups in format 1.8 still import.
- **The cache** of computed measures can be thrown away at any time. It's keyed by take, `ANALYSIS_VERSION` and the song's hands.

## 9. Rounds

As in the spec. Round 2 starts with the two settings and calibration first, then the minimum, discarding and matching.
