<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import type { IconName } from '../components/IconName'

/**
 * A phone's round HUD button (milestone 13, decision 3): 44 px, where a desktop icon column
 * starts, opening that column as a drawer. Its name is the drawer's, read out but not shown.
 */
defineProps<{
  readonly icon: IconName
  readonly label: string
  readonly expanded: boolean
}>()
</script>

<template>
  <button
    type="button"
    class="hud-round"
    :class="{ open: expanded }"
    :aria-label="label"
    :aria-expanded="expanded"
    data-drawer-toggle
  >
    <AppIcon :name="icon" :size="22" />
  </button>
</template>

<style scoped>
.hud-round {
  display: grid;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgb(255 255 255 / 7%);
  color: rgb(232 236 246 / 85%);
  filter: var(--icon-shadow-hud);
  cursor: pointer;
  transition:
    background var(--dur-fast),
    opacity var(--dur-slow) var(--ease-out);
}

.hud-round.open {
  background: rgb(var(--primary-rgb) / 22%);
  color: var(--text-strong);
}

.hud-round:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
