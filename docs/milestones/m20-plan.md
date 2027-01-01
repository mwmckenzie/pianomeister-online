# Milestone 20, round 1: the plan

**Approved by Matt on 2027-01-01,** all 13 decisions, with three changes to the mockups: the bar counter shows the time through's range ("bar 6 of 5–8"), the ▶'s tooltip is above the button, and the phone's headings name both lines ("When · Tempo", "Start · Then"). Built since: see round 2 of `docs/reports/feat-m20-listen-back.md`.

For the spec in `m20.md`. No app code has changed: the mockups come from a prototype in a throwaway copy of the app, playing made-up playing of the built-in Minuet in G.

## Your four questions, in short

- **Which hand is a press?** The hand of the song note it matched. Without a match: the hand you practised or, with both, the hand of the nearest written note (decisions 1 and 2).
- **Where does a time through start and end?** At its own bars, and a press belongs to the time through whose note it played. So a first note played early is included, and the next time through's early first note is not (decisions 3 to 5).
- **Once or loops?** Once, then it stops. The Loop button repeats it (decision 6).
- **The other controls?** Save as bookmark and the loop editor are gone; the rest works. Anything that leaves ends the listening (decision 7 and the table below).

## Decisions for Matt

| #   | Question                                                                   | Proposal                                                                                                                                                                                                                                                                                                |
| --- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **The hand of a press that matched a song note**                           | **That note's hand,** with the song's hands as they are now, as on the analysis page. Also when you practised one hand and the press was the other hand's note                                                                                                                                          |
| 2   | **The hand of a press that matched nothing**                               | **Practising one hand: that hand. Both: the hand of the written note nearest in pitch, within a beat.** Tried on 45 bundled songs: right for 99.6% of slips of one semitone, 96% of two, 86% of three to seven (splitting at middle C: 79–82%). Rows that couldn't be lined up use this for every press |
| 3   | **Presses just before the start, or around the end**                       | **A matched press goes with its note,** early or late. An unmatched one within a beat of the edge goes with the nearest matched press, otherwise by the clock. Rows that couldn't be lined up go by the clock alone                                                                                     |
| 4   | **Does a late start stay audible?**                                        | **Yes.** The bar lines stand where the song's beat was, so late, early and drifting playing is seen against them and heard as played. Your input offset is taken off. One second of empty highway comes first                                                                                           |
| 5   | **Notes and pedal across the edges**                                       | **A note rings until you let it go, at most one bar past the end.** Notes still sounding from the time before are left out; a pedal already down counts from the start                                                                                                                                  |
| 6   | **Once or loops**                                                          | **Once, and it stops at the end.** Pressing ▶ starts it straight away. Loop repeats the whole time through, and its edges can be moved to a few bars                                                                                                                                                    |
| 7   | **Practice settings while listening**                                      | **It opens plain: 100%, loop, pre-roll and metronome off, both hands heard** even if one is muted for practice. All can be changed, and none of it is kept or touches your own settings                                                                                                                 |
| 8   | **Bar numbers**                                                            | **The song's own.** Bars 5–8 show as 5–8                                                                                                                                                                                                                                                                |
| 9   | **Taller rows**                                                            | **32 px with a mouse** (28 now), the list as tall as ten of them (350 px). On touch the target is 44 px or more, so rows grow                                                                                                                                                                           |
| 10  | **Phone rows**: the ▶ takes 44 px from four narrow columns                 | **Two lines: the time over the tempo, Start over Then.** 56 px a row at 390 and 360 px. Keeping four columns wraps the text to three to five lines at 360 px (`rows-phone-columns.png`)                                                                                                                 |
| 11  | **Where Back sits on a phone held upright**                                | **Right of the bar counter,** under the line, as the line itself fills the width. Esc is Back too, after any open panel                                                                                                                                                                                 |
| 12  | **Your MIDI keyboard meanwhile**                                           | **It lights the keys and sounds if the echo is on, as usual.** Nothing is judged or recorded                                                                                                                                                                                                            |
| 13  | **The brief says "nothing from the player on the highway"** (decision 142) | **Keep that for practising, and add decision 143** for listening back (wording below)                                                                                                                                                                                                                   |

## The player's controls while listening back

| Control                                                     | What it does                                                                                                                                              |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Play, Stop, previous and next bar, timeline, overview       | As with any song, within the time through                                                                                                                 |
| Loop, Tempo, Pre-roll, Metronome, Playback options          | As usual, for this listening only (decision 7)                                                                                                            |
| **Save as bookmark,** its key and the overview's save       | Not there; the key does nothing                                                                                                                           |
| **Loop editor** and next / previous bookmark                | Not there; the keys do nothing. They belong to the song                                                                                                   |
| **Library, Bookmarks, Playlists, Stats, Home**              | Open as usual and end the listening. Going back to the time through opens it again at its start, not playing. Opening the player opens your practice song |
| **Song picker**                                             | Opens as usual. Picking a song ends the listening and opens that song; closing it changes nothing                                                         |
| **Practice analysis** in the menu                           | Not there: Back is that                                                                                                                                   |
| Settings, Playfield panel, looks, fullscreen, hide controls | As usual. A look change is kept, as always                                                                                                                |
| Title and now-playing line                                  | The song's title; "Listening back · …" replaces the composer, bookmark and playing-along lines                                                            |
| Reload                                                      | The same time through, not playing. Back then opens its passage with the page's default filter                                                            |

## How it's built

1. **`src/core/listenBack/`** (pure, unit-tested): which presses belong to a time through, each press's hand, and a `Song` made from them, with the song's tempo and bars. It reuses the matching of milestone 18, so the page and the player agree on what belongs where. `BarMap` gets a way to start at a bar other than 1.
2. **Report rows** carry the take's id, the time through and its first bar. Nothing stored changes: no Dexie version, no `ANALYSIS_VERSION`.
3. **A route** under the player, `#/listen/⟨song⟩/⟨take⟩/⟨time through⟩/⟨bar⟩`, and a small store that says it's on. It uses the player's ordinary song loading and the tracking switch playlists use.
4. **The analysis page's state** (filter, tab, Loudness view, More comparisons, both scroll positions, focus on the ▶ pressed) is kept in memory when ▶ is pressed, and used once, by Back.
5. **The rows, the line and Back,** for mouse, touch and phones.

**Quality levels:** nothing new is drawn on the highway, so every level draws it as it draws any song. No renderer change, so no benchmark.

## Tests

- **Unit:** each press is in exactly one time through (early, late, drifting); the hand rules; notes and pedal across the edges; rows not lined up; practised without a loop; bar numbers, tempo and meter changes; a take with nothing in it.
- **E2e** (`@analysis`, `@player`, `@midi`; muted): the ▶ on every kind of row with its name; the player shows the recorded presses and not the song's notes; the line; Back restores song, passage, filters, tab and scroll; no play, time, session, take or last opened song is stored afterwards, also with a keyboard playing along; Save's key does nothing; practice settings are untouched; leaving by Library and by the picker; reload; phone sizes.
- Each is broken on purpose once to see it fail.

## Proposed wording for the brief

Decision 142, "A quiet listener": "nothing from the player on the highway" becomes "nothing from the player on the highway **while practising** (listening back is decision 143)".

> 143. **Listen-back** (milestone 20): a time through listed on the analysis page opens in the player as a song of its own: the recorded presses and pedal, at the tempo played as 100%, in the song's bars. Nothing of the song is shown or heard. A matched press has its note's hand; an unmatched one the practised hand or, with both, that of the nearest written note. It isn't practice: nothing is logged, recorded or saved, and no take changes. Back returns to the analysis page as it was.

## Known limits

- **Two hands swapped or crossed** in unmatched presses can get the wrong colour (decision 2). Matched presses follow the song's hands.
- **The exact sound isn't recorded:** the app's piano plays your presses, with your loudness and pedal (down or up, no half pedal), not your keyboard's own sound.
- **Not in the prototype:** Back restoring the page, Esc, settings staying apart, reload. They need the build.
