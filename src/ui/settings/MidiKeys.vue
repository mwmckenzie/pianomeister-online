<script setup lang="ts">
import { useSettingsStore } from '../stores/settingsStore'

/**
 * A small 88-key keyboard for the MIDI tab. A pressed key takes the colour of the lit border on the
 * 3D keyboard (the look's), since it previews what shows there.
 */
defineProps<{ readonly held: ReadonlySet<number> }>()
const settings = useSettingsStore()

const LOWEST = 21
const HIGHEST = 108
const BLACK = new Set([1, 3, 6, 8, 10])
const keys = (() => {
  const white: { midi: number; x: number }[] = []
  const black: { midi: number; x: number }[] = []
  for (let midi = LOWEST; midi <= HIGHEST; midi++) {
    if (BLACK.has(midi % 12)) black.push({ midi, x: white.length * 10 - 3 })
    else white.push({ midi, x: white.length * 10 + 0.5 })
  }
  return { white, black }
})()
</script>

<template>
  <svg
    class="keys"
    viewBox="0 0 520 46"
    role="img"
    aria-label="Keys you press"
    :style="{ '--pressed': settings.settings.effects.inputBorder }"
  >
    <rect
      v-for="key in keys.white"
      :key="key.midi"
      class="white"
      :class="{ down: held.has(key.midi) }"
      :data-midi="key.midi"
      :x="key.x"
      width="9"
      height="45"
      rx="1"
    />
    <rect
      v-for="key in keys.black"
      :key="key.midi"
      class="black"
      :class="{ down: held.has(key.midi) }"
      :data-midi="key.midi"
      :x="key.x"
      width="6"
      height="28"
      rx="1"
    />
  </svg>
</template>

<style scoped>
.keys {
  display: block;
  width: 100%;
}

.white {
  fill: #d9dade;
}

.black {
  fill: #14161c;
}

.down {
  fill: var(--pressed);
}
</style>
