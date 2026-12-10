<script setup lang="ts">
import { TooltipContent, TooltipPortal, TooltipRoot, TooltipTrigger } from 'reka-ui'
import { inject } from 'vue'

import AppIcon from './AppIcon.vue'
import { resetTooltipsKey } from './resetTooltipsKey'
import { vZoneGuard } from '../zone/vZoneGuard'

/**
 * "Set for all looks" beside a look setting's reset (milestone 11.6, brief decision 135): the
 * layers icon, with the reset's size and opacity rules — dim while every look already has this
 * value, primary when setting it would change one.
 */
defineOptions({ inheritAttrs: false })
defineProps<{ readonly differs: boolean; readonly settingLabel: string }>()
defineEmits<{ set: [] }>()
const withTooltip = inject(resetTooltipsKey, true)
</script>

<template>
  <TooltipRoot :disabled="!withTooltip">
    <TooltipTrigger as-child>
      <button
        type="button"
        class="row-icon for-all"
        :class="{ on: differs }"
        :aria-label="`Set ${settingLabel} for all looks`"
        :data-differs="differs"
        v-bind="$attrs"
        @click="$emit('set')"
      >
        <AppIcon name="layers" :size="18" />
      </button>
    </TooltipTrigger>
    <TooltipPortal>
      <TooltipContent v-zone-guard class="tooltip pm-fade" :side-offset="4"
        >Set for all looks</TooltipContent
      >
    </TooltipPortal>
  </TooltipRoot>
</template>
