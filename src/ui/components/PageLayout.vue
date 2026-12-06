<script setup lang="ts">
/**
 * The shared full-page layout (milestone 11 Phase 1d): a header with "‹ Back", the page title
 * and the page's own controls (slot `actions`: a search field, tabs), then the page's panel.
 * A page replaces the playfield instead of covering part of it (design rule 1, brief decision
 * 131). `AppPage` puts it over the frozen scene with a dialog's Esc and focus handling; route
 * pages (milestone 11 Phase 1e) use it directly.
 */
withDefaults(
  defineProps<{
    readonly title: string
    /** Where back goes, e.g. "Player". */
    readonly backLabel?: string
    readonly backTestid?: string
  }>(),
  { backLabel: 'Back', backTestid: 'page-back' },
)
defineEmits<{ back: [] }>()
</script>

<template>
  <div class="page-layout">
    <header class="page-head">
      <button
        type="button"
        class="page-back"
        :aria-label="`Back to ${backLabel}`"
        :data-testid="backTestid"
        @click="$emit('back')"
      >
        ‹ {{ backLabel }}
      </button>
      <h1 class="page-title">
        <slot name="title">{{ title }}</slot>
      </h1>
      <div class="page-actions"><slot name="actions" /></div>
    </header>
    <div class="page-panel glass"><slot /></div>
  </div>
</template>

<style scoped>
.page-layout {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  box-sizing: border-box;
  width: min(var(--page-width, 1200px), 100%);
  height: 100%;
  min-height: 0;
  margin: 0 auto;
  padding: 16px 24px 24px;
}

.page-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
}

/* As the loop editor's "‹ Player". */
.page-back {
  flex-shrink: 0;
  height: 38px;
  padding: 0 14px 0 10px;
  border: 0;
  border-radius: 12px;
  background: rgb(255 255 255 / 6%);
  color: var(--text-1);
  font-size: var(--text-md);
  cursor: pointer;
}

.page-back:hover {
  background: rgb(255 255 255 / 10%);
}

.page-title {
  flex-shrink: 0;
  margin: 0 8px 0 4px;
  font-size: var(--text-xl);
  font-weight: var(--weight-medium);
}

.page-actions {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
}

.page-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border-radius: var(--radius-lg);
}
</style>
