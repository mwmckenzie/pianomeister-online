<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

import IconButton from '../components/IconButton.vue'
import { useUiStateStore } from '../stores/uiStateStore'
import { dockedPanelOwner } from './dockedPanelOwner'

/**
 * A HUD control's panel, docked at the player's right edge (milestone 11 Phase 1d): tempo, loop
 * and profile open here instead of in a popover, because a popover can't fit in the top band
 * above the protected zone (design rule 1, brief decision 131). The playfield reflows beside it,
 * as for the playfield panel; one docked panel at a time, and never with the playfield panel.
 *
 * It keeps a popover's manners: the trigger (slot `trigger`, given `open`) toggles it, focus
 * moves in when it opens and back to the trigger when it closes, and Esc or a press outside it
 * closes it.
 */
defineOptions({ inheritAttrs: false })
const props = defineProps<{ readonly label: string }>()
const open = defineModel<boolean>('open', { default: false })
const ui = useUiStateStore()

const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const owner = Symbol(props.label)

watch(open, async (isOpen) => {
  if (!isOpen) {
    if (dockedPanelOwner.value === owner) dockedPanelOwner.value = null
    return
  }
  dockedPanelOwner.value = owner
  ui.sidebarOpen = false
  await nextTick()
  const first = panel.value?.querySelector<HTMLElement>(
    'input, button:not([disabled]), [role="slider"], [tabindex]:not([tabindex="-1"])',
  )
  ;(first ?? panel.value)?.focus()
})
// Another docked panel, or the playfield panel, takes the place.
watch(dockedPanelOwner, (current) => {
  if (open.value && current !== owner) open.value = false
})
watch(
  () => ui.sidebarOpen,
  (sidebar) => {
    if (sidebar) open.value = false
  },
)

function close(): void {
  if (!open.value) return
  open.value = false
  const button = trigger.value?.querySelector<HTMLElement>('button')
  // Back to the trigger only if focus was still in the panel (not taken by a click elsewhere).
  if (panel.value?.contains(document.activeElement) === true) button?.focus()
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  event.preventDefault()
  event.stopPropagation()
  close()
}

/** A press outside the panel and its trigger closes it, as a popover's does. */
function onPointerDown(event: PointerEvent): void {
  if (!open.value) return
  const target = event.target as Node | null
  if (target === null || panel.value?.contains(target) || trigger.value?.contains(target)) return
  // A select list or menu opened from inside the panel lives in a portal.
  if ((target as Element).closest?.('[data-reka-popper-content-wrapper]') != null) return
  close()
}
window.addEventListener('pointerdown', onPointerDown, true)
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onPointerDown, true)
  if (dockedPanelOwner.value === owner) dockedPanelOwner.value = null
})
</script>

<template>
  <span ref="trigger" class="dock-trigger" @click="open = !open">
    <slot name="trigger" :open="open" />
  </span>
  <Teleport defer to="#player-dock">
    <aside
      v-if="open"
      ref="panel"
      class="docked-panel glass"
      role="dialog"
      :aria-label="label"
      tabindex="-1"
      data-docked-panel
      v-bind="$attrs"
      @keydown="onKeyDown"
    >
      <header class="head">
        <h2 class="title">{{ label }}</h2>
        <IconButton icon="close" :label="`Close ${label.toLowerCase()}`" size="sm" @click="close" />
      </header>
      <slot />
    </aside>
  </Teleport>
</template>

<style scoped>
.dock-trigger {
  display: contents;
}

.docked-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  box-sizing: border-box;
  width: 340px;
  height: 100%;
  overflow-y: auto;
  padding: var(--space-4) var(--space-5);
  border-width: 0 0 0 1px;
  border-radius: 0;
  --glass-alpha: 0.9;
}

.docked-panel:focus {
  outline: none;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.title {
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
</style>
