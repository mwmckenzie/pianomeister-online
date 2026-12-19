import { onBeforeUnmount, onMounted, type Ref } from 'vue'

import { mouseBinding, mouseInputOfButton, worksAnywhere } from '@/core/commands/mouseBindings'
import type { MouseInput } from '@/core/commands/MouseInput'
import { isBound } from '@/core/commands/shortcutBindings'
import { wheelInput, WheelNotches } from '@/core/commands/WheelNotches'

import { useSettingsStore } from '../stores/settingsStore'
import { layers } from './layers'
import { pressMouseInput } from './pressMouseInput'

/**
 * The wheel and the left, middle and right buttons over the playfield (brief decision 87): a
 * bound one does its command and nothing else there (no scrolling or zooming, no context menu).
 * Only on the canvas itself, so panels, menus and the HUD's controls keep theirs.
 */
export function usePlayfieldMouse(canvas: Readonly<Ref<HTMLCanvasElement | null>>): void {
  const settings = useSettingsStore()
  const notches = new WheelNotches()
  /** The press came from a mouse: a tap on a touch screen also sends mouse events. */
  let fromMouse = false
  /** The press only closes an open menu or popover. */
  let closesPopup = false

  const bound = (input: MouseInput, event: MouseEvent) =>
    isBound(settings.bindings, mouseBinding(input, event))

  function onWheel(event: WheelEvent): void {
    const input = wheelInput(event)
    if (input === null || !bound(input, event)) return
    event.preventDefault()
    const steps = notches.push(event, event.timeStamp)
    for (let i = 0; i < steps; i++) pressMouseInput(input, event)
  }

  function onPointerDown(event: PointerEvent): void {
    fromMouse = event.pointerType === 'mouse'
    closesPopup = layers.popupOpen()
  }

  function onMouseDown(event: MouseEvent): void {
    const input = mouseInputOfButton(event.button)
    if (input === null || worksAnywhere(input) || !fromMouse || !bound(input, event)) return
    // The middle button's own scrolling; a left press still takes focus off a control.
    if (input !== 'left') event.preventDefault()
    if (!closesPopup) pressMouseInput(input, event)
  }

  function onContextMenu(event: MouseEvent): void {
    // The keyboard's menu key sends it too, without the right button.
    if (event.button === 2 && fromMouse && bound('right', event)) event.preventDefault()
  }

  onMounted(() => {
    const el = canvas.value
    el?.addEventListener('wheel', onWheel, { passive: false })
    el?.addEventListener('pointerdown', onPointerDown)
    el?.addEventListener('mousedown', onMouseDown)
    el?.addEventListener('contextmenu', onContextMenu)
    onBeforeUnmount(() => {
      el?.removeEventListener('wheel', onWheel)
      el?.removeEventListener('pointerdown', onPointerDown)
      el?.removeEventListener('mousedown', onMouseDown)
      el?.removeEventListener('contextmenu', onContextMenu)
    })
  })
}
