<script setup lang="ts">
import IconButton from './IconButton.vue'

/**
 * The shared full-page layout (milestone 11 Phase 1d), with no container of its own: it sits
 * straight on the dimmed scene. An optional side column (slot `aside`, e.g. Settings' tabs),
 * then the main column: a header with the title, the page's own controls (slot `actions`, e.g.
 * a search field) and a round × at the top right; the body; and a footer (slot `footer`) under a
 * thin divider. Columns are parted by 1 px dividers only. × emits `close`; the page returns to
 * where it came from. A page replaces the playfield instead of covering part of it (design
 * rule 1, brief decision 131). Route pages use it too (milestone 11 Phase 1e).
 *
 * Pages tune the header with `--page-head-padding` and `--page-title-size`.
 */
withDefaults(
  defineProps<{
    readonly title: string
    readonly closeLabel?: string
    readonly closeTestid?: string
  }>(),
  { closeLabel: 'Close', closeTestid: 'page-close' },
)
defineEmits<{ close: [] }>()
</script>

<template>
  <div class="page-layout">
    <div v-if="$slots.aside" class="page-aside"><slot name="aside" /></div>
    <div class="page-main">
      <header class="page-head">
        <h1 class="page-title">{{ title }}</h1>
        <div class="page-actions"><slot name="actions" /></div>
        <IconButton
          icon="close"
          :label="closeLabel"
          variant="filled"
          data-page-close
          :data-testid="closeTestid"
          @click="$emit('close')"
        />
      </header>
      <div class="page-body"><slot /></div>
      <footer v-if="$slots.footer" class="page-foot"><slot name="footer" /></footer>
    </div>
  </div>
</template>

<style scoped>
.page-layout {
  display: flex;
  flex: 1;
  min-height: 0;
}

.page-aside {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  min-height: 0;
  /* Inside the column's width, so a 220 px column leaves the main one at 220 px. */
  box-shadow: inset -1px 0 0 var(--divider);
}

.page-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.page-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-4);
  padding: var(--page-head-padding, 18px 22px);
}

.page-title {
  flex-shrink: 0;
  margin: 0;
  font-size: var(--page-title-size, var(--text-xl));
  font-weight: var(--weight-medium);
}

.page-actions {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.page-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.page-foot {
  flex-shrink: 0;
  border-top: 1px solid var(--divider);
}
</style>
