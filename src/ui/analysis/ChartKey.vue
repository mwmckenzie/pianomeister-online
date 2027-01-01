<script setup lang="ts">
import type { KeyItem, KeyShape } from './KeyItem'

/** A chart's key, always in sight: every mark and colour in words, then how to read them. */
defineProps<{
  readonly items: readonly KeyItem[]
  readonly note?: string | undefined
  /** The longest the note gets: its room is always there. */
  readonly longest?: string | undefined
}>()

const wide = ({ form }: KeyShape) => ['line', 'dash', 'bar', 'middle', 'note'].includes(form)
const width = (shape: KeyShape) => (wide(shape) ? 18 : 11)
/** Where each shape of an item starts. */
const placed = (shapes: readonly KeyShape[]) => {
  let at = 0
  return shapes.map((shape) => {
    const x = at
    at += width(shape) + 2
    return { shape, x }
  })
}
const total = (shapes: readonly KeyShape[]) => shapes.reduce((n, s) => n + width(s) + 2, -2)
</script>

<template>
  <p class="chart-key">
    <span v-for="item in items" :key="item.text" class="item">
      <svg :width="total(item.shapes)" height="12" aria-hidden="true">
        <g
          v-for="({ shape, x }, i) in placed(item.shapes)"
          :key="i"
          :transform="`translate(${x} 0)`"
          :opacity="shape.opacity ?? 1"
          :style="{ fill: shape.colour, stroke: shape.colour }"
        >
          <circle v-if="shape.form === 'dot'" cx="5.5" cy="6" r="3.4" stroke="none" />
          <circle
            v-else-if="shape.form === 'ring'"
            cx="5.5"
            cy="6"
            r="3.2"
            fill="none"
            stroke-width="1.6"
            class="hollow"
          />
          <path v-else-if="shape.form === 'diamond'" d="M5.5,2l4,4l-4,4l-4,-4z" stroke="none" />
          <path v-else-if="shape.form === 'arrow'" d="M1.5,9h8l-4,-6z" stroke="none" />
          <path v-else-if="shape.form === 'arrowDown'" d="M1.5,3h8l-4,6z" stroke="none" />
          <path v-else-if="shape.form === 'middle'" d="M2,6h14" stroke-width="2" />
          <path v-else-if="shape.form === 'line'" d="M0,6h18" stroke-width="2" />
          <path
            v-else-if="shape.form === 'dash'"
            d="M0,6h18"
            stroke-width="2"
            stroke-dasharray="5 3"
          />
          <path
            v-else-if="shape.form === 'bar'"
            d="M3,6h12"
            stroke-width="6"
            stroke-linecap="round"
          />
          <rect v-else-if="shape.form === 'block'" y="1" width="11" height="10" rx="2" />
          <rect
            v-else-if="shape.form === 'outline'"
            x="0.5"
            y="1.5"
            width="10"
            height="9"
            rx="2"
            class="hollow"
          />
          <rect
            v-else-if="shape.form === 'note'"
            x="0.5"
            y="3.5"
            width="17"
            height="5"
            rx="2.5"
            class="hollow"
          />
          <template v-else>
            <rect y="1" width="11" height="10" opacity="0.2" stroke="none" />
            <path d="M0,1h11" class="limit" />
          </template>
        </g>
      </svg>
      {{ item.text }}
    </span>
    <em v-if="note" :data-longest="longest"
      ><span>{{ note }}</span></em
    >
  </p>
</template>

<style scoped>
.chart-key {
  margin: 6px 0 0;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.75;
}
.item {
  display: inline-block;
  margin-right: 14px;
}
svg {
  display: inline-block;
  margin-right: 5px;
  vertical-align: -2px;
}
.hollow {
  fill: none;
}
.limit {
  stroke: rgb(255 255 255 / 50%);
}
/* A line of its own, quieter. Its longest text lies under it, unseen, so nothing below moves. */
em {
  display: grid;
  color: var(--text-4);
  font-size: 11.5px;
  font-style: normal;
  line-height: 1.6;
}
em > span,
em[data-longest]::after {
  grid-area: 1 / 1;
}
em[data-longest]::after {
  visibility: hidden;
  content: attr(data-longest) / '';
}
</style>
