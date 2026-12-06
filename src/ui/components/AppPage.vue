<script setup lang="ts">
import { onBeforeUnmount, useId, useTemplateRef, watch } from 'vue'

import { useUiStateStore } from '../stores/uiStateStore'
import AppDialog from './AppDialog.vue'

/**
 * A full page opened from anywhere (milestone 11 Phase 1d: Settings, the song picker, the
 * shortcuts sheet). No container: the page's content (a `PageLayout`) sits straight on the
 * scene, frozen by the player, dimmed and blurred underneath, centred at the page's width with
 * 32 px around it. It keeps a dialog's manners: focus is trapped inside and returns to what
 * opened it, Esc closes it (as the layout's × does), Undo toasts stay clickable.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    readonly title: string
    readonly description?: string
    /** The content's width, e.g. 1180px. */
    readonly width?: string
  }>(),
  { description: undefined, width: '1200px' },
)
const open = defineModel<boolean>('open', { required: true })
const ui = useUiStateStore()
const name = useId()

watch(open, (isOpen) => ui.setPageOpen(name, isOpen), { immediate: true })

const TABBABLE =
  'input, select, textarea, a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
const content = useTemplateRef<HTMLElement>('content')
/**
 * Focus on open: the first control that isn't the page's ×, so its tooltip doesn't greet you;
 * the page itself if there's none (a page may then move focus on, as the picker does to its
 * search).
 */
function onOpenAutoFocus(event: Event): void {
  event.preventDefault()
  const first = [...(content.value?.querySelectorAll<HTMLElement>(TABBABLE) ?? [])].find(
    (el) => el.closest('[data-page-close]') === null,
  )
  ;(first ?? content.value)?.focus()
}
onBeforeUnmount(() => ui.setPageOpen(name, false))
</script>

<template>
  <AppDialog
    v-model:open="open"
    :title="props.title"
    :description="props.description"
    page
    v-bind="$attrs"
    data-full-page=""
    @open-auto-focus="onOpenAutoFocus"
  >
    <div ref="content" class="app-page" tabindex="-1" :style="{ '--page-width': props.width }">
      <slot />
    </div>
  </AppDialog>
</template>

<style scoped>
.app-page {
  display: flex;
  outline: none;
  flex-direction: column;
  width: min(var(--page-width), 100vw - 64px);
  height: calc(100dvh - 64px);
  margin: 32px auto;
}
</style>
