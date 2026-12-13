<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'

import { adjustLoopRange } from '@/core/practice/adjustLoopRange'
import type { LoopRange } from '@/core/transport/LoopRange'

import AppButton from '../components/AppButton.vue'
import RangeSliderField from '../components/RangeSliderField.vue'

/**
 * Playback options' Loop section (milestone 11 Phase 1d; it was the loop popover): a two-thumb
 * bar range with from/to fields kept in sync, "Loop these bars" and "Clear". Every change goes
 * through adjustLoopRange, so an invalid range can't be set. While the loop is on, a committed
 * change (slider let go, a From/To field committed) applies, and the playhead jumps to the new
 * start (brief decision 8); dragging only moves the thumbs. With the loop off, changes become the
 * range the loop icon turns on.
 *
 * The −/+ beside each field nudge that end by a bar, like the loop nudge commands (decision 92):
 * the range shows at once and applies once nudging pauses. They're for the pointer and left out
 * of the Tab order, so Tab still goes From → To (the keyboard has the fields and the commands).
 *
 * With a bookmark loaded these changes are temporary (brief decision 69).
 */
const props = defineProps<{
  readonly loop: LoopRange | null
  /** The range the loop button turns on (the last one set). */
  readonly draft: LoopRange
  readonly firstBar: number
  readonly lastBar: number
}>()
const emit = defineEmits<{
  set: [range: LoopRange]
  clear: []
  'update:draft': [range: LoopRange]
  nudge: [edge: 'start' | 'end', bars: number]
}>()
const uid = useId()

const shownAtOpen = props.loop ?? props.draft
const range = ref({ start: shownAtOpen.startBar, end: shownAtOpen.endBar })
/** What the fields show while typing; committed on Enter or blur. */
const fromText = ref('')
const toText = ref('')
const fromInput = useTemplateRef<HTMLInputElement>('fromInput')
const toInput = useTemplateRef<HTMLInputElement>('toInput')

/**
 * Shows the range in both fields. A field that has focus gets its text selected again: Tab from
 * "From" to "To" selects the old "To", and replacing it would otherwise leave the caret at the
 * end, so the next digit typed would be appended.
 */
function syncFields(): void {
  fromText.value = String(range.value.start)
  toText.value = String(range.value.end)
  void nextTick(() => {
    const focused = [fromInput.value, toInput.value].find((el) => el === document.activeElement)
    focused?.select()
  })
}

// Shown when the panel opens; a revert (or another load) moves the loop: show it.
syncFields()
watch(
  () => props.loop,
  (loop) => {
    if (loop === null) return
    range.value = { start: loop.startBar, end: loop.endBar }
    syncFields()
  },
)

/** Moves the shown range (and the loop button's range); the loop itself waits for a commit. */
function change(edit: { start: number } | { end: number }): void {
  range.value = adjustLoopRange(range.value, edit, props.firstBar, props.lastBar)
  syncFields()
  emit('update:draft', { startBar: range.value.start, endBar: range.value.end })
}

/** Applies the shown range to a loop that's on (the playhead then jumps to its start). */
function commitRange(): void {
  const next = { startBar: range.value.start, endBar: range.value.end }
  if (
    props.loop !== null &&
    (next.startBar !== props.loop.startBar || next.endBar !== props.loop.endBar)
  )
    emit('set', next)
}

function commit(end: 'start' | 'end'): void {
  const typed = Number.parseInt(end === 'start' ? fromText.value : toText.value, 10)
  // Nothing usable typed: show the current value again.
  if (Number.isNaN(typed)) syncFields()
  else {
    change(end === 'start' ? { start: typed } : { end: typed })
    commitRange()
  }
}

function setLoop(): void {
  emit('set', { startBar: range.value.start, endBar: range.value.end })
}

const isCurrentLoop = computed(
  () =>
    props.loop !== null &&
    props.loop.startBar === range.value.start &&
    props.loop.endBar === range.value.end,
)
</script>

<template>
  <section class="loop-section" aria-label="Loop" data-section="loop">
    <h3 class="section-caps">Loop</h3>
    <div class="bars">
      <div class="head">
        <span class="title">Bars</span>
        <output class="value" data-testid="loop-range">
          {{ range.start === range.end ? `bar ${range.start}` : `${range.start}–${range.end}` }}
        </output>
      </div>
      <RangeSliderField
        :start="range.start"
        :end="range.end"
        :min="firstBar"
        :max="lastBar"
        :labels="['Loop start bar', 'Loop end bar']"
        :value-texts="[`Bar ${range.start}`, `Bar ${range.end}`]"
        data-testid="loop-slider"
        @change="change"
        @commit="commitRange"
      />
      <div class="fields">
        <div class="field">
          <label :for="`${uid}-start`">From bar</label>
          <div class="field-row">
            <input
              :id="`${uid}-start`"
              ref="fromInput"
              v-model="fromText"
              class="form-control"
              type="number"
              inputmode="numeric"
              :min="firstBar"
              :max="lastBar"
              data-testid="loop-from"
              @change="commit('start')"
              @keydown.enter.prevent="commit('start')"
            />
            <button
              type="button"
              class="nudge"
              tabindex="-1"
              aria-label="Loop start one bar earlier"
              data-testid="loop-from-down"
              @click="emit('nudge', 'start', -1)"
            >
              −
            </button>
            <button
              type="button"
              class="nudge"
              tabindex="-1"
              aria-label="Loop start one bar later"
              data-testid="loop-from-up"
              @click="emit('nudge', 'start', 1)"
            >
              +
            </button>
          </div>
        </div>
        <div class="field">
          <label :for="`${uid}-end`">To bar</label>
          <div class="field-row">
            <input
              :id="`${uid}-end`"
              ref="toInput"
              v-model="toText"
              class="form-control"
              type="number"
              inputmode="numeric"
              :min="firstBar"
              :max="lastBar"
              data-testid="loop-to"
              @change="commit('end')"
              @keydown.enter.prevent="commit('end')"
            />
            <button
              type="button"
              class="nudge"
              tabindex="-1"
              aria-label="Loop end one bar earlier"
              data-testid="loop-to-down"
              @click="emit('nudge', 'end', -1)"
            >
              −
            </button>
            <button
              type="button"
              class="nudge"
              tabindex="-1"
              aria-label="Loop end one bar later"
              data-testid="loop-to-up"
              @click="emit('nudge', 'end', 1)"
            >
              +
            </button>
          </div>
        </div>
      </div>
      <div class="actions">
        <AppButton
          variant="primary"
          size="sm"
          :disabled="isCurrentLoop"
          data-testid="loop-set"
          @click="setLoop"
        >
          {{ loop === null ? 'Loop these bars' : isCurrentLoop ? 'Looping' : 'Set loop' }}
        </AppButton>
        <AppButton
          size="sm"
          :disabled="loop === null"
          data-testid="loop-clear"
          @click="emit('clear')"
        >
          Clear
        </AppButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.loop-section {
  display: grid;
  gap: var(--space-2);
  padding: 14px 0 16px;
  border-bottom: 1px solid var(--divider);
}

.bars {
  display: grid;
  gap: var(--space-2);
}

.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.title {
  color: var(--text-1);
  font-size: var(--text-md);
}

.value {
  color: var(--text-strong);
  font-size: var(--text-md);
}

.fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-3);
}

.field {
  display: grid;
  gap: var(--space-1);
  min-width: 0;
}

.field label {
  color: var(--text-3);
  font-size: var(--text-sm);
}

.field-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max(28px, var(--target-min)) max(28px, var(--target-min));
  gap: 4px;
}

.field-row .form-control {
  width: 100%;
  min-width: 0;
}

.nudge {
  padding: 0;
  border: 1px solid var(--border-field);
  border-radius: 8px;
  background: var(--field);
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-md);
  cursor: pointer;
}

.nudge:hover {
  color: var(--text-1);
}

.nudge:focus-visible {
  box-shadow: var(--focus-ring-field);
  outline: none;
}

/* On a phone (board phone-land-sheet): From and To one under the other, the label on the left,
   so the field and its − + keep touch sizes in a 400 px panel. */
:global(:root[data-form^='phone']) .fields {
  grid-template-columns: minmax(0, 1fr);
}

:global(:root[data-form^='phone']) .field {
  grid-template-columns: 6em minmax(0, 1fr);
  align-items: center;
}

.actions {
  display: flex;
  gap: var(--space-2);
}
</style>
