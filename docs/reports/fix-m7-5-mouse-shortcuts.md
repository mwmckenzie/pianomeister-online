# Review report — `fix/m7-5-mouse-shortcuts` (fix(m7.5): mouse shortcuts and recording)

The Shortcuts tab came with milestone 7.5 (#17), so this fix carries its number. Found with a TourBox controller, which sends keys, mouse buttons and wheel events.

## 2026-12-19 — Round 1

### Before the fix

Checked in the code and in Chromium:

- Shortcuts ignored the mouse: only key presses could be recorded or run a command.
- While recording, the wheel scrolled the tab, a click elsewhere stopped the recording, and the Back button left the page.
- On the player, bound keys already won over buttons, but not over sliders, the panel's tabs or section headers.

### What was done

| Area | Files | Change |
| --- | --- | --- |
| Bindings | `core/commands/`: `MouseInput`, `MouseBinding`, `mouseBindings`, `MOUSE_NAMES` (new); `Binding`, `keyBindings`, `formatBinding`, `readShortcutOverrides`, `shortcutBindings`, `reservedKeys` | A binding is now a key or a mouse input: five buttons and four wheel directions, with exact modifiers. Labels, conflicts and storage cover both. |
| Notches | `core/commands/WheelNotches` (new) | One notch is one step, sent as one event or as many small ones. |
| Recording | `ui/input/InputRecorder` (new), `ShortcutRow`, `ShortcutsTab` | Every input is taken until one is recorded. Cancel button; Esc still cancels. |
| Side buttons | `ui/input/useSideButtons` (new), `App.vue` | Back and Forward, on every page; bound, they never navigate. |
| Playfield | `ui/input/usePlayfieldMouse` (new), `PlayerView.vue` | The wheel and the left, middle and right buttons, on the canvas only. |
| Key precedence | `PlayerView.vue`, `keepsOwnKeys` (new), `useIdleHide`, `PanelTabs`, `AppAccordion` | On the player, a bound key is taken before the focused control sees it. |
| Brief | decisions 80, 83, 84 | As above. |

A mouse input travels through the pages' existing key handling as a key press with a code of its own (`pressMouseInput`), so its command runs exactly where its key would.

### Decisions I made that weren't in the instructions

1. **The panel's tabs also take ↑/↓.** They only knew ←/→, which now change bar, so they couldn't have been used from the keyboard.
2. **A bound Home, Enter or ↑/↓ wins too.** With the default keys, Home on a focused slider stops playback.
3. **The same rule while listening** to a playlist, since it's the same page.
4. **The recorded input is held for a moment:** until it has been quiet for 0.4 s or another input arrives. Otherwise the next notches of a dial would run a command or scroll the tab.
5. **Clicks act on the press.** A click that closes an open menu does only that. A tap on a touch screen isn't a Left click; while recording, it cancels.
6. **"Over the playfield" is the canvas itself,** so the HUD's buttons, the timeline and panels keep their clicks and wheel.
7. **Long chips wrap** on a phone. Two mouse shortcuts in one row made the tab wider than the screen.

### Test and check results

- `npm run check`: passes, 1,774 unit tests.
- New unit tests: mouse bindings (labels, modifiers, conflicts, refusals, storage) and notch counting.
- New browser tests, `e2e/shortcutsMouse.spec.ts` (9): recording takes everything; Cancel and Esc; refusals; the wheel and one step per notch; side buttons; clicks; key precedence; text fields; phone width.
- `npm run test:e2e:affected`: E2E_RESULT

### Known issues and open questions

- **The TourBox's own events aren't checked yet;** its log is needed. The counter handles one event per notch, small events, and display scaling, where the browser can report 2.5 for one notch. If the TourBox sends something else, only `WheelNotches` should need to change.
- **Shift + wheel:** some systems turn it into a sideways scroll; it would then be recorded as "Shift + Wheel tilt". The log will show this too.
- **The wheel can't start sound by itself:** browsers need a click or key press on the page first. After that, Play on the wheel works.
- **Ctrl+W, Ctrl+T and Ctrl+N** belong to the browser; a page can't take them, also while recording.
- Checked in Chromium only, not Firefox or Safari.

### Manual review checklist

- [ ] Settings → Shortcuts: record the TourBox's controls; nothing scrolls, and nothing else happens.
- [ ] Wheel on Tempo up / down: one notch is one tempo step over the playfield; the playfield panel still scrolls.
- [ ] Bind Back and Forward; they do their command and the page stays.
- [ ] Right click over the playfield, bound: no context menu. Over the panel: the usual one.
- [ ] Focus a slider in the playfield panel: ←/→ change bar, ↑/↓ move the slider. Space plays from a section header, Enter opens it.
