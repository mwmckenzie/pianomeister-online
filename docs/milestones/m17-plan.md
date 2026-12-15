# Milestone 17, round 1: the plan

**Approved by Matt on 2026-12-15 (A to G), with these conditions.** Where the text below differs, these apply, and the spec has them:

- **C:** the border's colour is a look setting; cyan with the dark inner line is the default on every built-in look.
- **D:** an "Include takes" checkbox in the export, on by default. Takes are stored **packed and lossless**, not as the number columns of section 3: varint time deltas, pitch and velocity as bytes, pedal changes only; about 30 KB for a dense 5 minutes. Only the raw input and the context are stored; matching results are a cache.
- **F:** You play shows only once a MIDI device is picked, in every placement.
- **Timing:** `getOutputTimestamp()` already includes the output latency; the code says so at that line.
- The two optional effects are mocked up first in round 3.
- **Design notes on the mockups:**
  1. The test panel lights keys in the border's colour, not the app's blue.
  2. You play gets a hand icon. The app's icon set has none, so round 2's report proposes two drawn in its style.
  3. The phone's active You play row matches Loop's "on" state exactly. Both already have the same fill; Loop's icon and value are in the secondary colour, where the mockup's were primary.
  4. On desktop the "right hand" label fades with the other controls, and isn't shown for None.

For the spec in `m17.md`. Mockups are in `docs/design/m17/`. No app code has changed: the mockups were built in a throwaway copy.

## Decisions for Matt

| #   | Question                       | Proposal                                                                                     |
| --- | ------------------------------ | -------------------------------------------------------------------------------------------- |
| A   | WEBMIDI.js or our own adapter  | **Our own.** The brief and `CLAUDE.md` name WEBMIDI.js, so this changes both.                |
| B   | The lit border's layer         | **Over the finished frame,** beside the note names. This adds a layer to brief decision 132. |
| C   | The lit border's colour        | **Cyan `#38E8FF` on every built-in look,** with a dark inner line.                           |
| D   | Takes in the library backup    | **Yes.**                                                                                     |
| E   | "Key effects from" default     | **Song.**                                                                                    |
| F   | You play on a phone            | **A row that toggles the last hand;** the choice is in Playback options.                     |
| G   | The commit in Settings → About | **Add it in round 2.** Round 4 needs it to tell which build the Gram is running.             |

## 1. The adapter

|                | WEBMIDI.js 3.3.1                                          | Our own                    |
| -------------- | --------------------------------------------------------- | -------------------------- |
| Size, gzip     | 19.4 KB, plus 1.7 KB for `djipevents`                     | Small: a few message types |
| Dependencies   | `djipevents`; `jzz` optional                              | None                       |
| Gives us       | Device objects, parsed events, output helpers             | Only what we write         |
| We still write | Device keys, the remembered device, the fake port, timing | The same, plus the parser  |

We need note on, note off, CC64, the device list and hot-plug. The parts with risk (timing, device identity, the fake port) are ours either way. MIDI out can reuse the same device code.

- **Place:** a new folder `src/io/midi/`. The parser is pure. It goes into the architecture map in `CLAUDE.md` and the map in `scripts/e2e-affected.mjs` (`@midi`).
- **Device key:** manufacturer and name, with a suffix for identical devices.
- **Running status:** browsers should deliver complete messages, so this is a tolerance in the parser, covered by unit tests.

## 2. The timing path

**Measured on this PC, silently** (Chrome 158 and Playwright's Chromium 159, 48 kHz, reported output latency 40 ms):

|                                                                            | Median | p5 to p95     |
| -------------------------------------------------------------------------- | ------ | ------------- |
| `currentTime` minus the time mapped by `getOutputTimestamp()`              | 49 ms  | 44 to 54 ms   |
| `currentTime − outputLatency` (today's visual clock) minus the mapped time | 9 ms   | 4 to 14 ms    |
| Jitter of the mapping itself                                               | 0 ms   | under ±0.1 ms |

**`getOutputTimestamp()` already gives the time being heard.** Subtracting the output latency as well, as spec item 3 can be read, would shift every note by about 40 ms. So:

1. `heard = contextTime + (event.timeStamp − performanceTime) / 1000`
2. `played = heard − input offset`
3. `song position = transport.positionAt(played)`, which already handles loop wraps, tempo % and the pre-roll

- **The visual clock isn't changed.** Its 9 ms difference from the mapping is absorbed by calibration only if calibration uses the same mapping, so it does.
- **Calls just after a seek, tempo change or pause:** a note's time can fall before the change, where `positionAt` no longer knows the old mapping. The recorder keeps the previous mapping for this. Unit tests cover it.
- **Fallback:** where `getOutputTimestamp()` is missing or returns zeros, `currentTime − outputLatency` at the moment the message arrives.
- The Gram's figures will differ; round 4 measures them there.

## 3. Takes

One take per play record, under the same id, in a new Dexie table (v12): `takes: 'id, [profileId+songId], songId'`.

- **Context:** song id, bookmark id, tempo %, loop, hand assignment, input offset, You play, and the versions of the take format and the matcher.
- **Notes, as columns:** pitch, velocity, on and off in song time and in audio time, loop pass, matched song note, offset in ms.
- **Pedal, as columns:** value, song time, audio time, loop pass.
- **Written** with the play record: every 30 s, and when the stretch ends.
- A change of You play ends the stretch, as a change of setup does.

**Size of a dense 5 minutes** (synthetic: 12 notes/s, so 3,600 notes, with 1,200 pedal changes). Most bundled songs have 3 to 11 notes/s with both hands:

| Shape                                 | Stored     | Zipped in a backup |
| ------------------------------------- | ---------- | ------------------ |
| One object per note                   | 545 KB     | 204 KB             |
| **Number columns, 0.1 ms** (proposed) | **216 KB** | **87 KB**          |
| Typed arrays                          | 175 KB     | not measured       |

Typed arrays are smaller, but the database layer (`toPlainData`) turns every typed array into bytes, so they would come back wrong without a change there.

## 4. The lit border

![The border on every look](../design/m17/looks-cyan.jpg)

In each frame: F3, A3 and A♯3 are song only; C4 and C♯4 are song and pressed; E4 and F♯4 are pressed only. Quality High.

- **White doesn't work** on a pressed white key ([colours](../design/m17/colours.jpg)). Cyan with a dark inner line reads on both key colours.
- **Inside the scene, bloom washes it out** on keys that are already lit, on Blueprint, Crystal, Aurora, Inferno and Stardust ([before](../design/m17/looks-cyan-under-bloom.jpg)). Another colour wouldn't fix that, since bloom is added on top.
- **Over the finished frame it reads on all 14 looks,** with no per-look adjustment. Note names are drawn there already. A depth-only pass of the keys keeps black keys in front of a white key's border.
- **Every quality level** (checked on [Classic and Crystal](../design/m17/levels-cyan.jpg)): the same border at all five, since it doesn't use bloom. At Minimal its edges are a little jagged, like the keys'. Software WebGL is still to check, in round 2.
- **Phone:** it reads [sideways](../design/m17/border-phone-land.jpg) and [upright](../design/m17/border-phone-port.jpg).
- **Cost:** nothing is drawn while no key is pressed, so `e2e/counters.json` shouldn't change. Round 2 measures it with keys pressed.
- **Paused:** the engine stops drawing when nothing moves, so a key press has to wake it.

## 5. What "Key effects from" covers

| Group        | Effects                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------- |
| At the onset | Sparks, scaling sparks, flame, explosion, glitter (one still flash under reduced motion) |
| While held   | Glow, embers, flames, smoke                                                              |
| Key light    | Light on neighbouring keys, light cone, the flash on the key                             |

Not covered: the key's colour from the song, the approach fade, and everything on the highway, the notes' own flash included. With My playing, held effects also have to run while the song is paused; today they stop then.

## 6. You play

|         |                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------- |
| Desktop | [The right column and Playback options](../design/m17/ui-desktop-youplay.jpg)                           |
| Tablet  | [The same](../design/m17/ui-tablet-youplay.jpg)                                                         |
| Phone   | [Sideways](../design/m17/ui-phone-land-youplay.jpg), [upright](../design/m17/ui-phone-port-youplay.jpg) |

- **Right column:** a toggle like Loop and Tempo. It turns the last chosen hand on and off, and shows "right hand" while on.
- **Playback options:** a You play section at the top with None, Left, Right and Both.
- **Phone:** a row in the practice tools. Four buttons in the row didn't fit: they wrapped and covered other rows.
- Nothing new goes in the protected zone. The phone's drawer is the existing exception (decision 139).
- **The icon is a placeholder:** the keyboard icon already means Shortcuts, so this needs its own.
- **The mute** is applied after the player's own mute and solo, which don't change. If the player soloed the right hand and plays the right hand, the left stays silent, because their solo still holds.

## 7. Settings → MIDI

[Desktop](../design/m17/ui-desktop-midi.jpg), [tablet](../design/m17/ui-tablet-midi.jpg), [phone sideways](../design/m17/ui-phone-land-midi.jpg), [phone upright](../design/m17/ui-phone-port-midi.jpg).

The tab comes after Appearance, with these sections: Keyboard (the device and the test panel), Sound, Timing, Keys and notes, On the keyboard. The mockup has no section resets and no "settings changed" footer; the build gets them from the shared components.

## 8. Plan questions

1. **The keyboard:** answered by Matt: a Kawai NV10S over USB, which makes its own sound. Local echo defaults to off.
2. **Takes in the backup:** yes. An estimate, assuming 45 minutes of playing a day for 30 days: about 23 MB zipped if all of it were as dense as above, and about half that at 6 notes/s. The backup format goes from 1.7 to 1.8.
3. **"Key effects from":** Song. It is today's behaviour, and the lit border already shows your own keys.
4. **The border:** yes on every look and on a phone, when drawn over the finished frame (section 4).
5. **The song's pedal for a muted hand:** nothing to drop. The pedal is worked into each note's length when the song loads, so the other hand keeps its pedalled notes and the muted hand's are silent. Local echo uses only your own pedal.

## 9. Rounds 2 to 4

- **Round 2:** the adapter and fake port, permission, the remembered device, the bus events, the border, local echo with its own sound path (so a seek doesn't cut it), the MIDI tab, and the commit in About.
- **Round 3:** timing, calibration, You play, matching, takes, the two optional effects (mocked up first), "Key effects from".
- **Round 4:** on the LG Gram with the NV10S over the LAN preview. The steps are in the spec. If the flag doesn't make Web MIDI available there, the fallback is to build and preview on the Gram itself at `localhost`.

Brief changes once approved: decision 132 (the border's layer), decision 75 (takes, format 1.8), the MIDI row of the stack table, and a new decision for MIDI input.
