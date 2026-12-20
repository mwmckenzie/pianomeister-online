import { commandForEvent, type EffectiveBindings } from '@/core/commands/shortcutBindings'

import { isTypingTarget } from './isTypingTarget'
import { keyCapture } from './keyCapture'

/** Controls that take Enter and Space themselves. */
const PRESSABLE =
  'button, a[href], [role="button"], [role="checkbox"], [role="switch"], [role="tab"]'

/**
 * Whether a key the song picker had no use for goes on to the player's commands (brief decision
 * 86). The picker's own keys never do, also where a focused control kept them; nor does anything
 * while typing, recording a key, or with a menu or dialog open over the picker (`within`).
 */
export function leavesToPlayer(
  event: KeyboardEvent,
  bindings: EffectiveBindings,
  within: HTMLElement | null,
): boolean {
  if (keyCapture.value || event.defaultPrevented || event.key === 'Escape') return false
  if (commandForEvent(bindings, 'lists', event) !== null) return false
  if (commandForEvent(bindings, 'tabs', event) !== null) return false
  const target = event.target instanceof HTMLElement ? event.target : null
  if (isTypingTarget(target)) return false
  if ((event.code === 'Space' || event.code === 'Enter') && target?.closest(PRESSABLE) != null)
    return false
  const open = [...document.querySelectorAll('[role="dialog"][data-state="open"], [role="menu"]')]
  return !open.some((el) => within === null || !el.contains(within))
}
