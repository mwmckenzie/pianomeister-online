<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

import PageLayout from './PageLayout.vue'

/**
 * Tabs on the shared page layout (Reka Tabs, vertical): the tab list is the side column, with
 * the window's title above it and `#nav-footer` under it; the main column's header shows
 * `heading` (the active tab's title) with the round ×, then the active tab's content (the named
 * slot of its value), then `#footer` under a divider. `changed` shows the primary-colour dot
 * (decision 51).
 */
withDefaults(
  defineProps<{
    readonly title: string
    /** The main column's heading, e.g. the active tab's title. */
    readonly heading: string
    readonly tabs: readonly {
      readonly value: string
      readonly title: string
      readonly changed?: boolean
    }[]
    /** The content's width inside the page frame (PageLayout's `width`). */
    readonly width?: string
    readonly closeLabel?: string
    readonly closeTestid?: string
  }>(),
  { width: undefined, closeLabel: 'Close', closeTestid: 'page-close' },
)
defineEmits<{ close: [] }>()
const active = defineModel<string>({ required: true })
</script>

<template>
  <TabsRoot v-model="active" orientation="vertical" class="tabbed" :unmount-on-hide="true">
    <PageLayout
      :title="heading"
      :width="width"
      :close-label="closeLabel"
      :close-testid="closeTestid"
      @close="$emit('close')"
    >
      <template #aside>
        <nav class="nav">
          <h2 class="window-title">{{ title }}</h2>
          <TabsList class="tab-list" :aria-label="title">
            <TabsTrigger
              v-for="tab in tabs"
              :key="tab.value"
              :value="tab.value"
              class="tab"
              :data-testid="`tab-${tab.value}`"
            >
              <span>{{ tab.title }}</span>
              <span v-if="tab.changed" class="dot" aria-label="has changed settings" />
            </TabsTrigger>
          </TabsList>
          <div class="nav-footer">
            <slot name="nav-footer" />
          </div>
        </nav>
      </template>
      <TabsContent v-for="tab in tabs" :key="tab.value" :value="tab.value" class="panel">
        <slot :name="tab.value" />
      </TabsContent>
      <template v-if="$slots.footer" #footer><slot name="footer" /></template>
    </PageLayout>
  </TabsRoot>
</template>

<style scoped>
.tabbed {
  display: flex;
  flex: 1;
  min-height: 0;
  /* The mock-up's header: the panel's 30 px sides. */
  --page-head-x: 30px;
  --page-head-bottom: 10px;
}

.nav {
  display: flex;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  width: 220px;
  min-height: 0;
  padding: 22px 12px;
}

.window-title {
  margin: 0 12px 16px;
  font-size: var(--text-xl);
  font-weight: var(--weight-medium);
}

.tab-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--text-2);
  font-size: var(--text-base);
  text-align: left;
  cursor: pointer;
  transition:
    background var(--dur-fast),
    color var(--dur-fast);
}

.tab:hover {
  color: var(--text-1);
}

.tab[data-state='active'] {
  background: rgb(var(--primary-rgb) / 16%);
  color: var(--text-1);
  font-weight: var(--weight-medium);
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--primary);
}

.nav-footer {
  margin-top: auto;
  padding: 14px 12px 0;
  border-top: 1px solid var(--divider);
}

.panel {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 30px 20px;
}

.panel:focus-visible {
  box-shadow: none;
}
</style>
