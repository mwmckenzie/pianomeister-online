# fix(m10): hand cages keep full strength while a hand rests

Branch `claude/project-thread-fyep89`, off main (`a24d9c8`).

## Round 1 (2026-12-25)

Matthew asked for the same change as PianoMeister Desktop: a cage no longer fades to half strength while its hand rests, in Rolling and By bar. How moves are drawn stays as it is.

![Before and after](../design/fix-m10-full-strength-rests/before-after.jpg)

### What changed

- **"Carried bars" is 100 % by default** (was 50 %), in the registry and in every built-in look. The slider stays, so anyone who wants the fading can have it back.
- **Saved settings (v18).** The app stores every setting, so the old 50 % would have stayed, and shown as an edit of the look. "Carried bars" at exactly 50 % becomes 100 %; any other value stays. 50 % pinned for all looks stays too: pinning is a choice.
- **Saved looks (database v13)** and look files from older versions follow the same rule, in what Reset to original goes back to as well.
- Brief decision 127 has the new default.

No drawing code changed apart from the shader's starting value, which the setting overwrites. The dashed ribbon, its opacity, where cages are, when they move and the tails of released notes are untouched.

### Decisions not in the instructions

- **Classic changes too.** It's meant to stay as it was before milestone 9, but its cages are off unless switched on, and it's a By bar look: left at 50 %, By bar would still fade there.
- **An unpinned 50 % counts as the old default.** A built-in look doesn't record a value equal to its own, so someone who moved the slider away and back to 50 % can't be told apart from someone who never touched it. In a saved look, any 50 % is treated the same way.

### Tests

- `npm run check`: passes, 1,799 unit tests, 67 s. Five are new: the settings step, the database step, and the store with the old default, a chosen 30 % and a pinned 50 %.
- Can-fail: without the settings step the old-default test fails; without the pin rule the pin test fails.
- E2e: the `@cages` and `@looks` tests, 38 passed, 2 min 42 s (software WebGL). **Not `test:e2e:affected`:** the settings and data files select nearly every area, and CI runs the full suite on the pull request anyway, so running them here would only repeat it.
- Pictures, main's build and this one, each given the same stored v17 settings:
  - Gymnopédie No. 1, bar 9, Rolling: only the resting right-hand cage differs. The dashed ribbon before it is pixel-identical.
  - The same, By bar: only the resting cage differs (elsewhere by at most 1 of 255, rounding).
  - Canon in D, bar 47, Rolling (moves, no rests): pixel-identical.
- No benchmark: the change is one number the shader already multiplied by, with no new draw calls or geometry.

### Known issues

- As with every settings or database step, going back to an older build after this one is live would lose stored settings on devices that had already upgraded, and the older build couldn't open their database. Undo it with a new change, not by redeploying an old build.

### Manual review

1. Open Gymnopédie No. 1 with hand cages on, at bar 9: the red cage stays as strong through bars 10 to 12.
2. Switch the cage style to By bar: the same.
3. Look at a hand move (the dashed ribbon): as before.
4. Settings → Pedal & cages → Carried bars reads 100 %, and your look isn't marked "edited" by it.
