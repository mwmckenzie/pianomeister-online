<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import type { IconName } from '../components/IconName'

/**
 * One row of a phone drawer (milestone 13, rule 6): the icon and the name as text, never hover
 * only, and on the right the state the desktop column shows (a loop's bars, a pre-roll's beats).
 * At least the touch target tall; `on` lights it as the desktop toggle does.
 */
withDefaults(
  defineProps<{
    readonly icon: IconName
    readonly label: string
    readonly value?: string
    readonly on?: boolean
    readonly tone?: 'primary' | 'secondary'
    readonly disabled?: boolean
  }>(),
  { value: undefined, on: false, tone: 'primary', disabled: false },
)
</script>

<template>
  <button
    type="button"
    class="drawer-row"
    :class="[tone, { on }]"
    :disabled="disabled"
    :aria-label="value === undefined ? label : `${label} · ${value}`"
  >
    <AppIcon :name="icon" :size="22" class="icon" />
    <span class="label">{{ label }}</span>
    <span v-if="value !== undefined" class="value">{{ value }}</span>
  </button>
</template>

<style scoped>
.drawer-row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: max(40px, var(--target-min));
  padding: 0 14px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--text-1);
  font: inherit;
  font-size: var(--text-base);
  text-align: left;
  cursor: pointer;
}

.drawer-row:disabled {
  color: var(--text-4);
  cursor: default;
}

.icon {
  flex-shrink: 0;
  color: var(--text-2);
}

.label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.value {
  flex-shrink: 0;
  color: var(--text-3);
  font-size: var(--text-md);
}

/* On, as the desktop column's toggles: the loop in the secondary colour, the others primary. */
.drawer-row.on {
  background: rgb(255 255 255 / 6%);
}

.drawer-row.on.secondary .value,
.drawer-row.on.secondary .icon {
  color: var(--secondary);
}

.drawer-row.on.primary .value,
.drawer-row.on.primary .icon {
  color: var(--primary);
}

.drawer-row:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
