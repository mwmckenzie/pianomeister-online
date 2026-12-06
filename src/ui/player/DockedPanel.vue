<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

import IconButton from '../components/IconButton.vue'
import { layers } from '../input/layers'
import { useUiStateStore } from '../stores/uiStateStore'
import { dockedPanelOwner } from './dockedPanelOwner'

/**
 * A panel docked at the player's right edge (milestone 11 Phase 1d): Playback options and the
 * profile switcher open here, because a popover can't fit in the top band above the protected
 * zone (design rule 1, brief decision 131). The playfield reflows beside it, as for the
 * playfield panel; one docked panel at a time, and never with the playfield panel.
 *
 * In the page style: a title and a round × at the top (its tooltip to its left, over no
 * control), a 1 px divider on its left edge, no card. It opens by `v-model:open`, from its
 * optional `trigger` slot (given `open`) or from anywhere else. Focus moves to its first control
 * when it opens and back to where it was when it closes. Esc closes it from anywhere as the
 * topmost layer (the Esc rule); a press outside leaves it open, since closing would reflow the
 * playfield under the pointer.
 */
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  readonly label: string
  /** Opens with this part in view and focus on its first control, e.g. `[data-section="loop"]`. */
  readonly focusPart?: string | null
}>()
const open = defineModel<boolean>('open', { default: false })
const ui = useUiStateStore()

const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const owner = Symbol(props.label)
/** Where focus was when the panel opened: it goes back there. */
let returnTo: HTMLElement | null = null

watch(open, async (isOpen) => {
  if (!isOpen) {
    if (dockedPanelOwner.value === owner) dockedPanelOwner.value = null
    return
  }
  const before = document.activeElement
  returnTo = before instanceof HTMLElement && before !== document.body ? before : null
  dockedPanelOwner.value = owner
  ui.sidebarOpen = false
  await nextTick()
  focusAskedPart()
})
// Asked for another part while open (a toggle with nothing to bring back): go there.
watch(
  () => props.focusPart,
  (part) => {
    if (open.value && part) void nextTick(focusAskedPart)
  },
)

/** The asked-for part (else the top) in view, focus on its first control, not the header's ×. */
function focusAskedPart(): void {
  const part =
    (props.focusPart ? panel.value?.querySelector<HTMLElement>(props.focusPart) : null) ??
    panel.value?.querySelector<HTMLElement>('.body')
  part?.scrollIntoView({ block: 'start' })
  // A value to set first (a field or a slider), else a button: not a row's reset icon.
  const first =
    part?.querySelector<HTMLElement>(':is(input, [role="slider"], [role="radio"])') ??
    part?.querySelector<HTMLElement>(':is(button:not([disabled]), [tabindex]:not([tabindex="-1"]))')
  ;(first ?? panel.value)?.focus()
}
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
  const focus = document.activeElement
  const focusInside =
    focus === null || focus === document.body || panel.value?.contains(focus) === true
  open.value = false
  // Back to where focus was (or the trigger) if it was in the panel or lost with a control.
  if (!focusInside) return
  const target = returnTo?.isConnected
    ? returnTo
    : trigger.value?.querySelector<HTMLElement>('button')
  target?.focus()
}

/** Esc closes it wherever focus is, but only as the topmost layer (the Esc rule). */
function onKeyDown(event: KeyboardEvent): void {
  if (!open.value || event.key !== 'Escape' || event.defaultPrevented) return
  if (layers.anyOpen()) return
  event.preventDefault()
  close()
}
document.addEventListener('keydown', onKeyDown)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeyDown)
  if (dockedPanelOwner.value === owner) dockedPanelOwner.value = null
})
</script>

<template>
  <span v-if="$slots.trigger" ref="trigger" class="dock-trigger" @click="open = !open">
    <slot name="trigger" :open="open" />
  </span>
  <Teleport defer to="#player-dock">
    <aside
      v-if="open"
      ref="panel"
      class="docked-panel"
      role="dialog"
      :aria-label="label"
      tabindex="-1"
      data-docked-panel
      v-bind="$attrs"
    >
      <header class="head">
        <h2 class="title">{{ label }}</h2>
        <IconButton
          icon="close"
          :label="`Close ${label.toLowerCase()}`"
          variant="filled"
          tooltip-side="left"
          data-testid="docked-panel-close"
          @click="close"
        />
      </header>
      <div class="body"><slot /></div>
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
  box-sizing: border-box;
  width: 380px;
  height: 100%;
  min-height: 0;
  /* The page style: no card, a divider on the left edge. */
  box-shadow: inset 1px 0 0 var(--divider);
  color: var(--text-1);
}

.docked-panel:focus {
  outline: none;
}

.head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 18px 22px 10px 30px;
}

.title {
  margin: 0;
  font-size: var(--text-xl);
  font-weight: var(--weight-medium);
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 30px 12px;
}
</style>
