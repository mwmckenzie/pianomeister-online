<script setup lang="ts">
import { oneColumn } from '@/core/layout/formFactorOf'
import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  toRef,
  useTemplateRef,
  watch,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { layoutBars } from '@/core/overview/layoutBars'
import { playFromBar } from '@/core/overview/playFromBar'
import { resizeRange } from '@/core/overview/resizeRange'
import type { Bookmark } from '@/core/practice/Bookmark'
import { bookmarkSummary } from '@/core/practice/bookmarkSummary'
import { clampRange } from '@/core/practice/clampRange'
import { formatLastPracticed } from '@/core/stats/formatLastPracticed'
import { formatPlayedTimes } from '@/core/stats/formatPlays'
import { formatPracticeTime } from '@/core/stats/formatPracticeTime'
import type { LoopRange } from '@/core/transport/LoopRange'

import AppIcon from '../components/AppIcon.vue'
import IconButton from '../components/IconButton.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import ToggleField from '../components/ToggleField.vue'
import { layers } from '../input/layers'
import { goBack } from '../router/goBack'
import StatsTriple from '../components/StatsTriple.vue'
import BookmarkLanes from '../overview/BookmarkLanes.vue'
import OverviewMinimap from '../overview/OverviewMinimap.vue'
import { overviewHostKey } from '../overview/overviewHostKey'
import PianoRollCanvas from '../overview/PianoRollCanvas.vue'
import type { RollFrame } from '../overview/RollFrame'
import { useElementSize } from '../overview/useElementSize'
import { useOverviewView } from '../overview/useOverviewView'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { usePracticeStore } from '../stores/practiceStore'
import { useUiStateStore } from '../stores/uiStateStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useStatsStore } from '../stores/statsStore'
import { useToastStore } from '../stores/toastStore'
import { useFormFactor } from '../layout/useFormFactor'

/**
 * The loop editor (`#/editor`, brief decisions 106–107, QGOverviewB): the loaded song as a
 * piano roll over the player, which keeps playing underneath (its scene frozen). The second
 * bookmark editor beside the manager: the selected bookmark's ends and body drag, and its
 * From/To fields edit its range — saved on release, with Undo.
 */
const host = inject(overviewHostKey)
if (host === undefined) throw new Error('The loop editor is a child route of the player')

const route = useRoute()
const router = useRouter()
const bookmarks = useBookmarkStore()
const practice = usePracticeStore()
const settings = useSettingsStore()
const stats = useStatsStore()
const toasts = useToastStore()
const ui = useUiStateStore()

const layout = computed(() => {
  const song = host.song.value
  return song === null ? null : layoutBars(song.barMap)
})
const overview = useOverviewView(layout, host.tick, host.playing)
/** View only, remembered with the UI state (pianomeister.ui). */
const hands = toRef(ui, 'editorHands')
const selection = shallowRef<LoopRange | null>(null)
const cursorBar = ref<number | null>(null)
const selectedId = ref<string | null>(
  typeof route.query.bookmark === 'string' ? route.query.bookmark : null,
)
watch(
  () => route.query.bookmark,
  (id) => {
    if (typeof id === 'string') selectedId.value = id
  },
)

const songBookmarks = computed(() => {
  const id = host.songId.value
  return id === null ? [] : bookmarks.forSong(id)
})
const selected = computed((): Bookmark | null => {
  const b = selectedId.value === null ? undefined : bookmarks.byId.get(selectedId.value)
  return b !== undefined && b.songId === host.songId.value ? b : null
})
const firstBar = computed(() => layout.value?.firstBar ?? 1)
const lastBar = computed(() => layout.value?.lastBar ?? 1)
const selectedRange = computed(() =>
  selected.value === null
    ? null
    : clampRange(selected.value.config.loop, firstBar.value, lastBar.value),
)

// ---- Layout (QGOverviewB at 1280 × 720; the notes area takes what's left) -------------------

const work = useTemplateRef<HTMLElement>('work')
const workSize = useElementSize(work)
const rollBox = useTemplateRef<HTMLElement>('rollBox')
const rollSize = useElementSize(rollBox)
const frame = computed((): RollFrame => ({
  padLeft: 44,
  padRight: 16,
  numbersY: 30,
  notesTop: 38,
  notesBottom: Math.max(80, rollSize.value.height - 2),
  gridInset: 0,
  tagY: 8,
  detail: true,
  playheadDot: false,
  loopAlpha: 0.08,
}))

// ---- Header -----------------------------------------------------------------------------

const PRESETS = [
  { value: 'whole', label: 'Whole song' },
  { value: '32', label: '32 bars' },
  { value: '16', label: '16 bars' },
  { value: '8', label: '8 bars' },
] as const
type Preset = (typeof PRESETS)[number]['value'] | ''
const preset = computed({
  get: (): Preset => {
    const shown = overview.barsShown.value
    if (shown === null) return 'whole'
    const match = PRESETS.find((p) => p.value === String(shown))
    return match?.value ?? ''
  },
  set: (value: Preset) => {
    if (value === '') return
    overview.showBars(value === 'whole' ? null : Number(value))
  },
})

const startBar = computed(() =>
  playFromBar(selection.value, host.loop.value, cursorBar.value ?? firstBar.value),
)

// ---- Bookmark edits (decision 107) --------------------------------------------------------

/** The bookmark the last range edit made this one equal to, by name. */
const sameAs = ref<string | null>(null)
watch(selectedId, () => (sameAs.value = null))

async function changeRange(id: string, range: LoopRange): Promise<void> {
  const before = bookmarks.byId.get(id)
  if (before === undefined) return
  const config = { ...before.config, loop: range }
  await bookmarks.update(id, { config })
  practice.savedLoopChanged(id)
  sameAs.value = bookmarks.findSame({ songId: before.songId, config }, id)?.name ?? null
  toasts.showUndo(
    `Bars of “${before.name}” changed to ${range.startBar}–${range.endBar}`,
    () =>
      void bookmarks.restore(before).then(() => {
        practice.savedLoopChanged(id)
        sameAs.value = null
      }),
  )
}

/*
 * A phone (milestone 13, board phone-loop-editor): the roll at full width; under it the bookmark's
 * line with Right hand and Left hand, then From and To with − + steppers, Play from bar N and Load
 * in player. Play from bar N is Pause while playing, on every screen (it was Space only).
 */
const form = useFormFactor()
/** One column (rule 7): phones and, from round 6, tablets upright. */
const phone = computed(() => oneColumn(form.value))
function playOrPause(): void {
  if (host === undefined) return
  if (host.playing.value) host.pause()
  else host.playFrom(startBar.value)
}
/** A stepper: the field's bar one earlier or later, as typing it would. */
function stepField(end: 'start' | 'end', by: -1 | 1): void {
  const b = selected.value
  const range = selectedRange.value
  if (b === null || range === null) return
  const now = end === 'start' ? range.startBar : range.endBar
  const next = resizeRange(range, end, now + by, firstBar.value, lastBar.value)
  if (next.startBar !== range.startBar || next.endBar !== range.endBar) void changeRange(b.id, next)
}

function commitField(end: 'start' | 'end', event: Event): void {
  const b = selected.value
  const range = selectedRange.value
  const input = event.target as HTMLInputElement
  if (b === null || range === null) return
  const value = Number.parseInt(input.value, 10)
  if (!Number.isFinite(value)) {
    input.value = String(end === 'start' ? range.startBar : range.endBar)
    return
  }
  const next = resizeRange(range, end, value, firstBar.value, lastBar.value)
  input.value = String(end === 'start' ? next.startBar : next.endBar)
  if (next.startBar !== range.startBar || next.endBar !== range.endBar) {
    void changeRange(b.id, next)
  }
}

const statItems = computed(() => {
  const b = selected.value
  if (b === null) return []
  const totals = stats.entry(b.id)
  return [
    { label: 'Played', value: formatPlayedTimes(totals.plays), testid: 'editor-played' },
    { label: 'Practice', value: formatPracticeTime(totals.playedMs), testid: 'editor-practice' },
    {
      label: 'Last',
      value: formatLastPracticed(totals.lastPlayedAt, stats.now),
      testid: 'editor-last',
    },
  ]
})

function pickLane(id: string): void {
  selectedId.value = id
  selection.value = null
}

function onSelect(range: LoopRange | null): void {
  selection.value = range
  if (range !== null) selectedId.value = null
}

function loopRange(range: LoopRange): void {
  selection.value = null
  host?.setLoop(range)
}

function loadInPlayer(): void {
  const b = selected.value
  if (b === null || host === undefined) return
  host.loadBookmark(b.id)
  host.backToPlayer()
}

/** With no bookmark selected, the panel's actions work on the selection, else the loop. */
const actionRange = computed(() => selection.value ?? host.loop.value)
const rangeText = (range: LoopRange) => {
  const n = range.endBar - range.startBar + 1
  return `Bars ${range.startBar}–${range.endBar} · ${n} ${n === 1 ? 'bar' : 'bars'}`
}

const roll = useTemplateRef<InstanceType<typeof PianoRollCanvas>>('roll')
/** × and Esc (the topmost layer): back to where the editor was opened from (Phase 1e). */
function close(): void {
  goBack(router)
}
function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || layers.anyOpen()) return
  event.preventDefault()
  close()
}
onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))

onMounted(() => {
  void bookmarks.refresh()
  void stats.refresh()
  // The roll has the keys on arrival: arrows move the bar cursor, Space plays (the player's).
  ;(roll.value?.$el as HTMLElement | undefined)?.focus()
})
</script>

<template>
  <div class="editor" data-testid="loop-editor">
    <header class="head">
      <h1 class="title">{{ host.title.value }} <span class="dim">· Overview</span></h1>
      <SegmentedControl
        v-model="preset"
        :options="PRESETS"
        label="Zoom"
        data-testid="editor-zoom"
      />
      <div v-if="!phone" class="hands" role="group" aria-label="Show hands">
        <label
          ><ToggleField v-model="hands.right" label="Right hand" data-testid="editor-right" />Right
          hand</label
        >
        <label
          ><ToggleField v-model="hands.left" label="Left hand" data-testid="editor-left" />Left
          hand</label
        >
      </div>
      <button
        v-if="!phone && !overview.follow.value && !overview.whole.value"
        type="button"
        class="chip"
        data-testid="editor-follow"
        @click="overview.resumeFollow()"
      >
        Follow
      </button>
      <span class="spacer" />
      <button
        v-if="!phone"
        type="button"
        class="outline"
        :title="host.playing.value ? 'Pause' : `Play from bar ${startBar}`"
        data-testid="editor-play-from"
        @click="playOrPause"
      >
        {{ host.playing.value ? 'Pause' : `Play from bar ${startBar}` }}
      </button>
    </header>
    <div class="close">
      <IconButton
        icon="close"
        label="Close the loop editor"
        variant="filled"
        tooltip-side="left"
        data-page-close
        data-testid="editor-back"
        @click="close"
      />
    </div>

    <div v-if="layout && host.song.value" ref="work" class="work">
      <div ref="rollBox" class="roll-box">
        <PianoRollCanvas
          ref="roll"
          class="roll"
          :notes="host.song.value.notes"
          :layout="layout"
          :view="overview.view.value"
          :frame="frame"
          :hands="hands"
          :loop="host.loop.value"
          :selection="selection"
          :tick="host.tick.value"
          :label="`Piano roll, bars ${layout.firstBar}–${layout.lastBar}`"
          @view="overview.set($event, true)"
          @seek-bar="host.seekBar($event)"
          @loop-change="host.setLoop($event)"
          @select="onSelect"
          @loop-selection="loopRange"
          @save-selection="host.saveSelection($event)"
          @cursor="cursorBar = $event"
        />
      </div>
      <div class="lanes-box">
        <p class="cap">Bookmarks</p>
        <div class="lanes-scroll">
          <BookmarkLanes
            :bookmarks="songBookmarks"
            :layout="layout"
            :view="overview.view.value"
            :width="workSize.width"
            :frame="frame"
            variant="editor"
            :active-id="selected?.id ?? null"
            :row-height="24"
            :row-pitch="30"
            @pick="pickLane"
            @change="changeRange"
          />
          <p v-if="songBookmarks.length === 0" class="empty">
            No bookmarks for this song yet. Drag across the notes, then Save as bookmark.
          </p>
        </div>
      </div>
      <OverviewMinimap
        v-if="!phone"
        :notes="host.song.value.notes"
        :layout="layout"
        :view="overview.view.value"
        :frame="frame"
        :hands="hands"
        :loop="host.loop.value"
        @view="overview.set($event, true)"
      />
    </div>

    <aside class="panel" data-testid="editor-panel">
      <template v-if="selected && selectedRange">
        <div class="panel-title">
          <AppIcon name="bookmark" :size="14" class="mark" />
          <h2 data-testid="editor-name">{{ selected.name }}</h2>
        </div>
        <p class="summary" data-testid="editor-summary">
          {{ bookmarkSummary(selected.config, lastBar, { alwaysHands: true }) }}
        </p>
        <div v-if="phone" class="phone-hands" role="group" aria-label="Show hands">
          <button
            type="button"
            class="hand"
            :aria-pressed="hands.right"
            data-testid="editor-right"
            @click="hands.right = !hands.right"
          >
            Right hand
          </button>
          <button
            type="button"
            class="hand"
            :aria-pressed="hands.left"
            data-testid="editor-left"
            @click="hands.left = !hands.left"
          >
            Left hand
          </button>
        </div>
        <div class="fields">
          <label
            >{{ phone ? 'From' : 'From bar'
            }}<input
              :value="selectedRange.startBar"
              type="number"
              :min="firstBar"
              :max="lastBar"
              inputmode="numeric"
              data-testid="editor-from"
              @change="commitField('start', $event)"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
            <template v-if="phone">
              <button
                type="button"
                class="step"
                aria-label="From bar earlier"
                data-testid="editor-from-down"
                @click.prevent="stepField('start', -1)"
              >
                −
              </button>
              <button
                type="button"
                class="step"
                aria-label="From bar later"
                data-testid="editor-from-up"
                @click.prevent="stepField('start', 1)"
              >
                +
              </button>
            </template></label
          >
          <label
            >{{ phone ? 'To' : 'To bar'
            }}<input
              :value="selectedRange.endBar"
              type="number"
              :min="firstBar"
              :max="lastBar"
              inputmode="numeric"
              data-testid="editor-to"
              @change="commitField('end', $event)"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
            <template v-if="phone">
              <button
                type="button"
                class="step"
                aria-label="To bar earlier"
                data-testid="editor-to-down"
                @click.prevent="stepField('end', -1)"
              >
                −
              </button>
              <button
                type="button"
                class="step"
                aria-label="To bar later"
                data-testid="editor-to-up"
                @click.prevent="stepField('end', 1)"
              >
                +
              </button>
            </template></label
          >
        </div>
        <p v-if="sameAs" class="same" data-testid="editor-same">Same settings as “{{ sameAs }}”</p>
        <p class="help">
          Drag the bookmark’s ends in the lane, or the loop handles above the notes. Drag across the
          notes to select new bars.
        </p>
        <StatsTriple :items="statItems" class="stats" />
        <div class="actions">
          <button
            v-if="phone"
            type="button"
            class="outline"
            data-testid="editor-play-from"
            @click="playOrPause"
          >
            {{ host.playing.value ? 'Pause' : `Play from ${startBar}` }}
          </button>
          <button type="button" class="primary" data-testid="editor-load" @click="loadInPlayer">
            Load in player
          </button>
          <button
            v-if="!phone"
            type="button"
            class="outline"
            data-testid="editor-manager"
            @click="router.push({ name: 'bookmarks', query: { bookmark: selected.id } })"
          >
            Edit in bookmark manager
          </button>
        </div>
      </template>
      <template v-else>
        <div class="panel-title">
          <h2 data-testid="editor-name">
            {{ selection ? 'Selection' : host.loop.value ? 'Loop' : 'Nothing selected' }}
          </h2>
        </div>
        <p v-if="actionRange" class="summary" data-testid="editor-summary">
          {{ rangeText(actionRange) }}
        </p>
        <p class="help">
          Drag across the notes to select bars, or pick a bookmark below the notes to edit its
          range.
        </p>
        <div v-if="actionRange || phone" class="actions">
          <button
            v-if="phone"
            type="button"
            class="outline"
            data-testid="editor-play-from"
            @click="playOrPause"
          >
            {{ host.playing.value ? 'Pause' : `Play from ${startBar}` }}
          </button>
          <button
            v-if="selection"
            type="button"
            class="primary"
            data-testid="editor-loop"
            @click="loopRange(selection)"
          >
            Loop these bars
          </button>
          <button
            v-if="actionRange"
            type="button"
            :class="selection ? 'outline' : 'primary'"
            :title="`Save as bookmark (${settings.shortcutLabel('saveBookmark')})`"
            data-testid="editor-save"
            @click="actionRange && host.saveSelection(actionRange)"
          >
            Save as bookmark
          </button>
        </div>
      </template>
    </aside>
  </div>
</template>

<style scoped>
/* QGOverviewB at 1280 × 720: the scene blurred (the player's) under an 80% dim. */
.editor {
  position: absolute;
  z-index: 5;
  inset: 0;
  background: rgb(5 7 15 / 80%);
  color: var(--text-1);
}

/*
 * The header on the page frame (Phase 1e): title and × where every page has them; the roll
 * below keeps the full width.
 */
.head {
  position: absolute;
  top: calc(var(--page-frame-y) + 18px);
  right: calc(var(--page-frame-x) + 22px + 44px + var(--space-4));
  left: calc(var(--page-frame-x) + 22px);
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  white-space: nowrap;
}

.close {
  position: absolute;
  display: flex;
  top: calc(var(--page-frame-y) + 18px);
  right: calc(var(--page-frame-x) + 22px);
}

.title {
  overflow: hidden;
  min-width: 0;
  margin: 0 8px 0 0;
  font-size: var(--text-2xl);
  font-weight: var(--weight-medium);
  text-overflow: ellipsis;
}

.title .dim {
  color: var(--text-3);
  font-weight: var(--weight-regular);
}

.hands {
  display: flex;
  gap: 14px;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.hands label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.hands :deep(.toggle) {
  width: 20px;
  height: 20px;
}

.spacer {
  flex: 1;
}

.chip {
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 8px;
  background: rgb(var(--primary-rgb) / 22%);
  color: var(--text-strong);
  font-size: var(--text-xs);
  cursor: pointer;
}

.outline,
.primary {
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: var(--text-sm);
  cursor: pointer;
}

.outline {
  border: 1px solid var(--border-strong);
  background: transparent;
  color: var(--text-1);
}

.outline:hover {
  background: var(--field-hover);
}

.primary {
  border: 0;
  background: var(--primary);
  color: var(--on-primary);
  font-weight: var(--weight-semibold);
}

button:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

/* The roll, lanes and minimap share x: 16 px from the left to 30 px before the panel. */
.work {
  position: absolute;
  top: calc(var(--page-frame-y) + 18px + 44px + 18px);
  right: calc(16px + 290px + 30px);
  bottom: 74px;
  left: 16px;
  display: grid;
  grid-template-rows: minmax(120px, 1fr) 190px 46px;
}

.roll-box {
  position: relative;
  min-height: 0;
}

.roll {
  position: absolute;
  inset: 0;
}

.lanes-box {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.cap {
  margin: 10px 0 0 44px;
  color: var(--text-4);
  font-size: var(--text-2xs);
  font-weight: var(--weight-semibold);
  letter-spacing: var(--tracking-caps);
  line-height: 20px;
  text-transform: uppercase;
}

.lanes-scroll {
  overflow-y: auto;
  min-height: 0;
  padding-top: 0;
  margin-top: 0;
}

.empty {
  margin: 4px 0 0 44px;
  color: var(--text-4);
  font-size: var(--text-sm);
}

/* The side panel (QGOverviewB): 290 px, gap 14; since Phase 1e a column, no card. */
.panel {
  position: absolute;
  top: calc(var(--page-frame-y) + 18px + 44px + 18px);
  right: 16px;
  bottom: 16px;
  display: flex;
  width: 290px;
  box-sizing: border-box;
  flex-direction: column;
  gap: 14px;
  /* No card (Phase 1e): a column parted from the roll by a divider. */
  padding: 0 0 0 22px;
  box-shadow: inset 1px 0 0 var(--divider);
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title h2 {
  overflow: hidden;
  margin: 0;
  font-size: var(--text-lg);
  font-weight: var(--weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mark {
  flex-shrink: 0;
  color: var(--secondary);
}

.summary {
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

.fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.fields label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.fields input {
  height: 34px;
  box-sizing: border-box;
  padding: 0 10px;
  border: 1px solid var(--border-field);
  border-radius: 9px;
  background: rgb(255 255 255 / 5%);
  color: var(--text-strong);
  font: inherit;
  font-size: var(--text-md);
}

.fields input:focus {
  outline: none;
  box-shadow: var(--focus-ring-field);
}

.same {
  margin: 0;
  color: var(--secondary);
  font-size: var(--text-xs);
}

.help {
  margin: 0;
  color: var(--text-4);
  font-size: var(--text-xs);
  line-height: 1.5;
}

/* The panel is narrow: the columns fit their values ("1 h 13 min") instead of a third each. */
.panel .stats {
  grid-template-columns: auto auto auto;
  justify-content: space-between;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
}

.actions .primary,
.actions .outline {
  height: 40px;
  border-radius: 11px;
  font-size: var(--text-md);
}

/*
 * Milestone 13, a phone (board phone-loop-editor): the header on one row (title, zoom, ×), the
 * roll and the lanes at full width, and the panel as a band along the bottom.
 */
:root[data-columns='one'] .editor {
  --panel-height: 112px;
}

:root[data-form='phone-portrait'] .editor {
  --panel-height: 264px;
}

/* Upright: the title and × on the first row, the zoom choices across the second. */
:root[data-form='phone-portrait'] .head {
  right: 16px;
}

:root[data-form='phone-portrait'] .title {
  max-width: calc(100% - 60px);
}

:root[data-form='phone-portrait'] .head :deep(.segmented) {
  flex: 1 0 100%;
}

:root[data-form='phone-portrait'] .head :deep(.segment) {
  flex: 1;
  padding: 0 6px;
}

:root[data-columns='one'] .head {
  top: calc(8px + var(--safe-top));
  right: calc(16px + 44px + 12px + var(--safe-right));
  left: calc(16px + var(--safe-left));
  flex-wrap: wrap;
  row-gap: 4px;
}

:root[data-columns='one'] .close {
  top: calc(8px + var(--safe-top));
  right: calc(16px + var(--safe-right));
}

:root[data-columns='one'] .title {
  font-size: var(--text-lg);
}

:root[data-columns='one'] .work {
  top: calc(60px + var(--safe-top));
  right: var(--safe-right);
  bottom: calc(var(--panel-height) + var(--safe-bottom));
  left: var(--safe-left);
  grid-template-rows: minmax(80px, 1fr) 56px;
}

:root[data-form='phone-portrait'] .work {
  top: calc(104px + var(--safe-top));
}

:root[data-columns='one'] .panel {
  top: auto;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  width: auto;
  height: var(--panel-height);
  grid-template-areas:
    'title summary hands'
    'fields fields actions';
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-content: center;
  align-items: center;
  gap: 8px 12px;
  padding: 8px calc(16px + var(--safe-right)) calc(8px + var(--safe-bottom))
    calc(16px + var(--safe-left));
  box-shadow: inset 0 1px 0 var(--divider);
}

:root[data-form='phone-portrait'] .panel {
  grid-template-areas:
    'title hands'
    'summary summary'
    'fields fields'
    'actions actions';
  grid-template-columns: minmax(0, 1fr) auto;
}

:root[data-columns='one'] .panel-title {
  grid-area: title;
}

:root[data-columns='one'] .summary {
  grid-area: summary;
  overflow: hidden;
  margin: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:root[data-columns='one'] .phone-hands {
  display: flex;
  grid-area: hands;
  gap: 8px;
}

:root[data-columns='one'] .fields {
  display: flex;
  grid-area: fields;
  gap: 16px;
}

:root[data-columns='one'] .fields label {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  color: var(--text-3);
  font-size: var(--text-sm);
}

:root[data-columns='one'] .fields input {
  width: 56px;
  min-height: var(--target-min);
}

:root[data-columns='one'] .actions {
  display: flex;
  flex-direction: row;
  grid-area: actions;
  gap: 8px;
}

/* A phone sideways at 640 wide: From and To fit beside the actions with 12 px to spare, not under
   Play from (round 7). */
:root[data-form='phone-landscape'] .fields {
  gap: 10px;
}

:root[data-form='phone-landscape'] .fields label {
  gap: 4px;
}

:root[data-form='phone-landscape'] .fields input {
  width: 48px;
}

:root[data-form='phone-portrait'] .actions > * {
  flex: 1;
}

:root[data-form='phone-portrait'] .fields {
  flex-wrap: wrap;
  row-gap: 8px;
}

:root[data-columns='one'] .actions button {
  min-height: var(--target-min);
}

:root[data-columns='one'] .help,
:root[data-columns='one'] .stats,
:root[data-columns='one'] .same {
  display: none;
}

.hand,
.step {
  min-width: var(--target-min);
  min-height: var(--target-min);
  padding: 0 14px;
  border: 1px solid var(--border-field);
  border-radius: var(--radius-md);
  background: var(--field);
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.step {
  padding: 0;
  font-size: var(--text-lg);
}

.hand[aria-pressed='true'] {
  background: rgb(var(--primary-rgb) / 18%);
  color: var(--text-1);
}
</style>
