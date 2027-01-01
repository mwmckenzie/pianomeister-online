<script setup lang="ts">
import { computed } from 'vue'

import type { Lens } from '@/core/analysis/Lens'
import type { PassageReport } from '@/core/analysis/PassageReport'

import { figureCaptions } from './figureCaptions'
import { jumpsText } from './jumpsText'
import { lensFigures } from './lensFigures'
import { lensMeaning } from './lensMeaning'

/**
 * The primary session's figure beside the comparison's, and what the figure means (milestone 19).
 * Everything keeps the room of its longest text, so that the chart below never moves.
 */
const props = defineProps<{
  readonly report: PassageReport
  readonly lens: Lens
  readonly phone: boolean
}>()
const emit = defineEmits<{ tempo: [] }>()

const captions = computed(() => figureCaptions(props.lens, props.report))
const sides = computed(() =>
  (['primary', 'before'] as const).map((side) => ({
    side,
    figures: lensFigures(props.lens, props.report[side].values, props.report),
    caption: captions.value[side],
  })),
)
const meaning = computed(() => lensMeaning(props.lens, props.report))
const PACE = 'Mostly pace: you played faster or slower than the tempo you set.'
const cause = computed(() => (props.lens === 'attack' ? props.report.primary.cause : null))
/** The line with the longest thing that can end it: on Attack, what the spread comes from. */
const longest = computed(() =>
  props.lens === 'attack' ? `${meaning.value}\u2003\u2002${PACE} See Tempo.` : meaning.value,
)
</script>

<template>
  <div class="figures" :class="{ phone }">
    <div
      v-for="{ side, figures, caption } in sides"
      :key="side"
      class="figure"
      :class="side"
      :data-testid="`figure-${side}`"
    >
      <p class="values">
        <b v-if="figures.length === 0">–</b>
        <span v-for="f in figures" :key="f.name"
          ><b>{{ f.value }}</b> {{ f.name }}</span
        >
      </p>
      <p class="caption">{{ caption }}</p>
    </div>
  </div>
  <p class="meaning" :data-longest="longest" data-testid="lens-meaning">
    <span>
      {{ meaning }}
      <span v-if="cause?.kind === 'pace'" class="cause" data-testid="mostly-pace">
        {{ PACE }} <button class="link" @click="emit('tempo')">See Tempo.</button>
      </span>
      <span v-else-if="cause?.kind === 'jumps'" class="cause" data-testid="mostly-jumps">{{
        jumpsText(cause)
      }}</span>
    </span>
  </p>
</template>

<style scoped>
p {
  margin: 0;
}
.figures {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  max-width: 1100px;
}
.figure {
  min-width: 0;
  padding-right: 36px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
}
.figure.before {
  padding-right: 0;
  padding-left: 36px;
  border-left: 1px solid var(--divider);
  color: var(--text-3);
}
.values {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 20px;
  min-height: 30px;
}
.values b {
  color: var(--text-1);
  font-weight: 500;
  font-size: 20px;
}
.before .values b {
  color: var(--text-2);
}
/* Always room for two lines. */
.caption {
  min-height: 3em;
}
.phone.figures {
  grid-template-columns: minmax(0, 1fr);
}
.phone .figure {
  padding-right: 0;
}
.phone .figure.before {
  padding: 8px 0 0;
  border-top: 1px solid var(--divider);
  border-left: 0;
}
/* The longest it can get lies under it, unseen: its height is always there. */
.meaning {
  display: grid;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
}
.meaning > span,
.meaning::after {
  grid-area: 1 / 1;
}
.meaning::after {
  visibility: hidden;
  content: attr(data-longest) / '';
}
.cause {
  margin-left: 14px;
  color: var(--text-1);
}
.phone .cause {
  margin-left: 0;
}
/* A word in a sentence, with room around it for a finger. */
.link {
  margin: -10px -6px;
  padding: 10px 6px;
  border: 0;
  background: none;
  color: var(--primary);
  font: inherit;
  cursor: pointer;
}
.link:hover {
  text-decoration: underline;
}
</style>
