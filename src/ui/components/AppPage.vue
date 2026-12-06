<script setup lang="ts">
import { DialogTitle } from 'reka-ui'
import { onBeforeUnmount, useId, watch } from 'vue'

import { useUiStateStore } from '../stores/uiStateStore'
import AppDialog from './AppDialog.vue'
import PageLayout from './PageLayout.vue'

/**
 * A full page opened from anywhere (milestone 11 Phase 1d: Settings, the song picker, the
 * shortcuts sheet): the shared `PageLayout` over the whole window, the scene frozen and blurred
 * underneath as under the loop editor. It keeps a dialog's manners: focus is trapped inside and
 * returns to what opened it, Esc and "‹ Back" close it, Undo toasts stay clickable.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    readonly title: string
    readonly description?: string
    readonly backLabel?: string
    readonly backTestid?: string
    /** The page's widest content, e.g. 1180px. */
    readonly width?: string
  }>(),
  { description: undefined, backLabel: 'Back', backTestid: 'page-back', width: '1200px' },
)
const open = defineModel<boolean>('open', { required: true })
const ui = useUiStateStore()
const name = useId()

watch(open, (isOpen) => ui.setPageOpen(name, isOpen), { immediate: true })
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
  >
    <PageLayout
      :title="props.title"
      :back-label="props.backLabel"
      :back-testid="props.backTestid"
      :style="{ '--page-width': props.width }"
      @back="open = false"
    >
      <template #title>
        <DialogTitle as-child>
          <span>{{ props.title }}</span>
        </DialogTitle>
      </template>
      <template #actions><slot name="actions" /></template>
      <slot />
    </PageLayout>
  </AppDialog>
</template>
