<script setup lang="ts">
import type { ManageTab } from './manageTabStep'

/**
 * The Library | Bookmarks | Playlists tabs (decision 73, m9.5 B1), as the page's title on the
 * shared shell (milestone 11 Phase 1e): title size, the current tab bright with an accent
 * underline, the others dim. A tab replaces the page in history, so the page's × leaves all
 * three for where you came from.
 */
defineProps<{ readonly active: ManageTab }>()
const TABS = [
  { name: 'library', label: 'Library' },
  { name: 'bookmarks', label: 'Bookmarks' },
  { name: 'playlists', label: 'Playlists' },
] as const
</script>

<template>
  <nav class="tabs" aria-label="Manage">
    <RouterLink
      v-for="tab in TABS"
      :key="tab.name"
      :to="{ name: tab.name }"
      replace
      class="tab touch-hit"
      :class="{ active: active === tab.name }"
      :aria-current="active === tab.name ? 'page' : undefined"
      :data-testid="`tab-${tab.name}`"
      >{{ tab.label }}</RouterLink
    >
  </nav>
</template>

<style scoped>
.tabs {
  display: flex;
  flex-shrink: 0;
  gap: 22px;
}

.tab {
  position: relative;
  color: var(--text-3);
  font-size: var(--text-2xl);
  font-weight: var(--weight-medium);
  text-decoration: none;
  transition: color var(--dur-fast);
}

.tab:hover {
  color: var(--text-1);
}

.tab.active {
  color: var(--text-strong);
}

/* The accent underline, under the text without moving it. */
.tab.active::after {
  position: absolute;
  right: 0;
  bottom: -7px;
  left: 0;
  height: 2px;
  border-radius: 1px;
  background: var(--primary);
  content: '';
}

.tab:focus-visible {
  border-radius: 4px;
  outline: none;
  box-shadow: var(--focus-ring-field);
}

/* A phone: the three tabs fit beside the × (board phone-library). */
:root[data-form^='phone'] .tabs {
  gap: 16px;
}

:root[data-form^='phone'] .tab {
  font-size: var(--text-lg);
}
</style>
