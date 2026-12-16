<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'

import ToggleField from '../components/ToggleField.vue'
import { useStatsStore } from '../stores/statsStore'
import { includeTakes } from './includeTakes'

/**
 * Whether a backup holds the takes (milestone 17): on unless turned off, the same beside every
 * Export. Not shown to players without any.
 */
const stats = useStatsStore()
const count = ref(0)
onMounted(async () => (count.value = await stats.countAllTakes()))
const id = useId()
</script>

<template>
  <div v-if="count > 0" class="include-takes" data-testid="include-takes">
    <label :for="id">Include takes</label>
    <ToggleField
      :id="id"
      v-model="includeTakes"
      label="Include takes"
      data-testid="include-takes-control"
    />
  </div>
</template>

<style scoped>
.include-takes {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  min-height: 40px;
  color: var(--text-1);
  font-size: var(--text-md);
}

label {
  flex: 1;
}
</style>
