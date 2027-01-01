<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { DEFAULT_PASSAGE_FILTER } from '@/core/analysis/DEFAULT_PASSAGE_FILTER'
import type { Lens } from '@/core/analysis/Lens'
import type { PassageFilter } from '@/core/analysis/PassageFilter'
import type { PassageSummary } from '@/core/analysis/PassageSummary'
import type { TimeThrough } from '@/core/listenBack/TimeThrough'
import type { SongReport } from '@/core/analysis/SongReport'
import { oneColumn } from '@/core/layout/formFactorOf'

import { barsLabel } from '@/core/analysis/barsLabel'
import { bookmarkInBrackets } from '@/core/analysis/bookmarkInBrackets'
import { handsLabel } from '@/core/analysis/handsLabel'
import { howToRead } from '../analysis/howToRead'
import { inPhrases } from '../analysis/inPhrases'
import type { LoudnessView } from '../analysis/LoudnessView'
import { LENS_INFO } from '../analysis/LENS_INFO'
import type { OverTimeKind } from '../analysis/OverTimeKind'
import OverTimeView from '../analysis/OverTimeView.vue'
import PassageBars from '../analysis/PassageBars.vue'
import PassageFigures from '../analysis/PassageFigures.vue'
import PassageFilters from '../analysis/PassageFilters.vue'
import PassageSessions from '../analysis/PassageSessions.vue'
import PassageTimes from '../analysis/PassageTimes.vue'
import { rowKey } from '../analysis/rowKey'
import { whenLabel } from '../analysis/whenLabel'
import AppIcon from '../components/AppIcon.vue'
import PageLayout from '../components/PageLayout.vue'
import RoutePage from '../components/RoutePage.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import SelectField from '../components/SelectField.vue'
import { useFormFactor } from '../layout/useFormFactor'
import { goBack } from '../router/goBack'
import { useAnalysisStore } from '../stores/analysisStore'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { useLibraryStore } from '../stores/libraryStore'
import { useListenBackStore } from '../stores/listenBackStore'
import { useStatsStore } from '../stores/statsStore'

/**
 * The practice analysis (`#/analysis/⟨song⟩`, milestone 18): a song's passages, most recently
 * practised first, and one passage's bars, notes and views over time (`?passage=⟨key⟩`), of the
 * session, tempo and comparison picked under its chart (milestone 19). Every
 * figure comes from the analysis worker; this page only draws them. Reached from the song's
 * details, Stats and the player's menu, never pushed.
 */
const route = useRoute()
const router = useRouter()
const analysis = useAnalysisStore()
const library = useLibraryStore()
const stats = useStatsStore()
const bookmarks = useBookmarkStore()
const listenBack = useListenBackStore()
const form = useFormFactor()
const phone = computed(() => oneColumn(form.value))

const songId = computed(() => String(route.params.songId ?? ''))
const passageKey = computed(() =>
  typeof route.query.passage === 'string' ? route.query.passage : null,
)
const report = shallowRef<SongReport | null>(null)
const loading = ref(true)
const failed = ref('')
const now = ref(Date.now())

/** Come back to from listening to a time through (milestone 20): all of it is as it was then. */
const place = shallowRef(listenBack.placeFor(route.fullPath, router.options.history.state.forward))
/**
 * Not kept, listening back apart: a passage always opens on its latest practice. Plain, as the
 * worker gets a copy.
 */
const filter = shallowRef<PassageFilter>(place.value?.filter ?? DEFAULT_PASSAGE_FILTER)
const filtersOpen = ref(place.value?.filtersOpen ?? true)
watch(
  [songId, passageKey],
  () => {
    filter.value = DEFAULT_PASSAGE_FILTER
    filtersOpen.value = true
    place.value = null
  },
  { flush: 'sync' },
)

let asked = 0
watch(
  [songId, passageKey, filter],
  async ([id, key, by], [before]) => {
    const ask = ++asked
    if (id !== before) report.value = null
    loading.value = true
    failed.value = ''
    try {
      const found = await analysis.report(id, key, by)
      if (ask !== asked) return
      report.value = found
      now.value = Date.now()
    } catch (e) {
      if (ask !== asked) return
      failed.value = e instanceof Error ? e.message : String(e)
      console.error("[analysis] Couldn't work out the analysis:", e)
    } finally {
      if (ask === asked) loading.value = false
    }
  },
  { immediate: true },
)

onMounted(() => {
  if (!library.loaded) void library.refresh().catch(() => undefined)
  void bookmarks.refresh()
})

const songTitle = computed(
  () => library.entries.find((e) => e.songId === songId.value)?.title ?? 'This song',
)
/**
 * The songs to choose from, as in Stats, but only those with something measured. Each is asked of
 * the analysis, once this song's own is done: play records from before milestone 18 don't say.
 */
const songOptions = computed(() =>
  library.entries
    .filter((e) => stats.hasMeasured(e.songId))
    .map((e) => ({ value: e.songId, label: e.title }))
    .sort((a, b) => a.label.localeCompare(b.label)),
)
let isOpen = true
onBeforeUnmount(() => (isOpen = false))
async function findMeasured(): Promise<void> {
  for (const id of await analysis.songsWithTakes()) {
    if (!isOpen) return
    try {
      await analysis.measure(id)
    } catch (e) {
      console.error("[analysis] Couldn't tell whether a song was measured:", e)
    }
  }
}
watch(loading, () => void findMeasured(), { once: true })
/** In place of the song before, so that × still leads to where the page was opened from. */
function openSong(id: string): void {
  if (id !== songId.value) void router.replace({ name: 'analysis', params: { songId: id } })
}
/** Nothing of what was asked for is here yet: not the same as nothing recorded. */
const waiting = computed(
  () =>
    loading.value &&
    (report.value === null || (passageKey.value !== null && passage.value === null)),
)
const passages = computed(() => report.value?.passages ?? [])
/** Only the one asked for: the report of the passage before it stays until the new one is there. */
const passage = computed(() => {
  const found = report.value?.passage ?? null
  return found?.key === passageKey.value ? found : null
})
/** Two passages of the same bars: the hands tell them apart, and only then are they named. */
const sameBars = (p: PassageSummary) =>
  passages.value.filter((q) => barsLabel(q.passage.loop) === barsLabel(p.passage.loop)).length > 1
const nameOf = (loop: PassageSummary['passage']['loop'], bookmarkId: string | null) => {
  const bars = barsLabel(loop)
  const name = bookmarkId === null ? null : bookmarks.byId.get(bookmarkId)?.name
  return `${bars}${phone.value ? '' : bookmarkInBrackets(name, bars)}`
}

const title = computed(() => {
  const p = passage.value
  if (p === null) return songTitle.value
  const name = nameOf(p.passage.loop, p.bookmarkId)
  return phone.value ? name : `${songTitle.value} · ${name}`
})
/** On the passage's own page the hands are always said: they are what was measured. */
const handsShown = computed(() =>
  passage.value === null ? '' : handsLabel(passage.value.passage.hands),
)

function open(key: string): void {
  void router.push({ name: 'analysis', params: { songId: songId.value }, query: { passage: key } })
}
function close(): void {
  goBack(router, { name: 'library', query: { song: songId.value } })
}

function sparkline(values: readonly number[]): string {
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  return values
    .map(
      (v, i) =>
        `${i ? 'L' : 'M'}${(4 + (i / (values.length - 1)) * 92).toFixed(1)},${(30 - ((v - lo) / Math.max(1e-9, hi - lo)) * 24).toFixed(1)}`,
    )
    .join('')
}

// The passage.
const lens = ref<Lens>(place.value?.lens ?? 'attack')
watch(passage, (p) => {
  if (p !== null && !p.lenses.includes(lens.value)) lens.value = 'attack'
})
const lensOptions = computed(() =>
  (passage.value?.lenses ?? []).map((value) => ({ value, label: LENS_INFO[value].label })),
)
const info = computed(() => LENS_INFO[lens.value])
const loudnessView = ref<LoudnessView>(place.value?.loudnessView ?? 'typical')
const LOUDNESS_VIEWS = [
  { value: 'typical', label: 'Typical' },
  { value: 'each', label: 'Each time through' },
  { value: 'every', label: 'Every press' },
] as const
const reading = computed(() =>
  passage.value === null ? [] : howToRead(lens.value, passage.value, !phone.value),
)
const more = ref(place.value?.more ?? false)
const FIRST: readonly (readonly [OverTimeKind, string])[] = [
  ['line', ''],
  ['best', 'This session, the one before and your best'],
  ['holds', 'The tempo it holds at, by attack spread'],
]
const lineTitle = computed(() => {
  // "Pedal changes a loop", but not "… a loop loop by loop".
  const name = info.value.name.replace(/ a loop$/, '')
  const capital = name.charAt(0).toUpperCase() + name.slice(1)
  return inPhrases(`${capital} loop by loop`, passage.value?.phrases ?? false)
})
const MORE = computed((): readonly (readonly [OverTimeKind, string])[] => [
  ['period', 'Attack, this session against the earlier ones'],
  ['pernote', 'Attack note by note, then and now'],
  ['holdline', 'The tempo it holds at over time, by attack spread'],
  ['below', inPhrases('Loops measured and not', passage.value?.phrases ?? false)],
  ['small', 'Every measure over time'],
])

/** Its tempo and the time range as in the filters: its own most measured one, and the same range. */
function pickSession(primaryAt: number): void {
  filter.value = { ...filter.value, primaryAt, tempoPercent: null }
}

/** Opens a time through in the player. Back there leads here again, with everything as it is now. */
function listen(time: TimeThrough, listScroll: number): void {
  const { takeId, pass, startBar } = time
  const to = router.resolve({
    name: 'listen',
    params: { songId: songId.value, takeId, pass, bar: startBar },
    query: { passage: passageKey.value },
  }).fullPath
  listenBack.ask({
    from: route.fullPath,
    to,
    filter: filter.value,
    lens: lens.value,
    loudnessView: loudnessView.value,
    more: more.value,
    filtersOpen: filtersOpen.value,
    scroll: scroller.value?.scrollTop ?? 0,
    lensScroll: lensRow.value?.scrollLeft ?? 0,
    listScroll,
    row: rowKey(time),
  })
  void router.push(to)
}
const scroller = useTemplateRef<HTMLElement>('scroller')

// The width the drawings get.
const body = useTemplateRef<HTMLElement>('body')
const width = ref(0)
let observer: ResizeObserver | null = null
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry !== undefined) width.value = Math.floor(entry.contentRect.width)
  })
  if (body.value !== null) observer.observe(body.value)
})
onBeforeUnmount(() => observer?.disconnect())
// The phone's lens row: which of its ends have tabs out of sight.
const lensRow = useTemplateRef<HTMLElement>('lensRow')
const lensMore = ref({ left: false, right: false })
function updateLensMore(): void {
  const row = lensRow.value
  if (row === null) return
  lensMore.value = {
    left: row.scrollLeft > 1,
    right: row.scrollLeft + row.clientWidth < row.scrollWidth - 1,
  }
}
watch([lensRow, width], () => requestAnimationFrame(updateLensMore))
// Once all of it is drawn: until then there is nothing to scroll to.
const isDrawn = computed(() => passage.value !== null && width.value > 0)
watch(
  isDrawn,
  async (drawn) => {
    const was = place.value
    if (!drawn || was === null) return
    await nextTick()
    if (scroller.value !== null) scroller.value.scrollTop = was.scroll
    if (lensRow.value !== null) lensRow.value.scrollLeft = was.lensScroll
  },
  { flush: 'post' },
)
const tileWidth = computed(() => (phone.value ? width.value : width.value / 3 - 34))
const halfWidth = computed(() => (phone.value ? width.value : width.value / 2 - 34))
</script>

<template>
  <RoutePage data-testid="analysis" @close="close">
    <PageLayout
      :title="title"
      close-label="Close the analysis"
      close-testid="analysis-close"
      @close="close"
    >
      <template #actions>
        <SelectField
          v-if="passageKey === null"
          :model-value="songId"
          :options="songOptions"
          :placeholder="songTitle"
          :disabled="songOptions.length === 0"
          label="Song"
          data-testid="analysis-song"
          @update:model-value="openSong"
        />
        <span v-if="passage && !phone && handsShown" class="sub">{{ handsShown }}</span>
        <span class="grow" />
        <SegmentedControl
          v-if="passage && !phone"
          v-model="lens"
          :options="lensOptions"
          label="Measure"
          data-testid="analysis-lens"
        />
      </template>
      <div ref="scroller" class="scroll" data-testid="analysis-scroll">
        <div
          ref="body"
          class="body"
          :class="{ phone }"
          data-testid="analysis-body"
          :data-loading="loading"
        >
          <p v-if="waiting" class="lead" data-testid="analysis-loading">
            Working out your practice…
          </p>
          <p v-else-if="failed" class="lead">Couldn't work out the analysis: {{ failed }}</p>

          <template v-else-if="report && passageKey === null">
            <p class="lead">What you've practised with your keyboard, most recent first.</p>
            <p v-if="passages.length === 0" class="empty" data-testid="analysis-empty">
              Nothing recorded for this song yet. With your keyboard connected and calibrated, each
              time through a loop you play along is kept here.
            </p>
            <button
              v-for="p in passages"
              :key="p.key"
              class="prow"
              data-testid="analysis-passage"
              :data-key="p.key"
              @click="open(p.key)"
            >
              <span class="pn">
                {{ nameOf(p.passage.loop, p.bookmarkId) }}
                <small v-if="sameBars(p)"> · {{ handsLabel(p.passage.hands) }}</small>
              </span>
              <span class="pt">{{ Math.round(p.tempoPercent) }}%</span>
              <svg v-if="!phone" width="100" height="36" aria-hidden="true">
                <path
                  v-if="p.spreads.length >= 3"
                  :d="sparkline(p.spreads)"
                  fill="none"
                  :style="{ stroke: 'var(--secondary)' }"
                  stroke-width="2"
                />
              </svg>
              <span class="pv">
                <template v-if="p.attackSpread !== null">
                  ±{{ Math.round(p.attackSpread) }} ms<small> attack spread</small>
                </template>
                <template v-else>not enough to measure</template>
              </span>
              <span v-if="!phone" class="pl">
                {{
                  p.kept > 0
                    ? `${p.kept} ${p.phrases ? 'phrases' : 'loops'}`
                    : `0 of ${p.loops} ${p.phrases ? 'phrases' : 'loops'}`
                }}
              </span>
              <span class="pw">{{ whenLabel(p.lastAt, now) }}</span>
              <AppIcon name="chevronRight" :size="18" />
            </button>
          </template>

          <template v-else-if="report && passage === null">
            <p class="empty" data-testid="analysis-no-passage">
              Nothing recorded for these bars and hands.
            </p>
          </template>

          <template v-else-if="passage && width > 0">
            <p v-if="phone" class="ph-sub">
              {{ songTitle }}<template v-if="handsShown"> · {{ handsShown }}</template>
            </p>
            <div
              v-if="phone"
              ref="lensRow"
              class="lens-scroll"
              :class="{ 'more-left': lensMore.left, 'more-right': lensMore.right }"
              @scroll.passive="updateLensMore"
            >
              <SegmentedControl
                v-model="lens"
                :options="lensOptions"
                label="Measure"
                data-testid="analysis-lens"
              />
            </div>
            <PassageFigures :report="passage" :lens="lens" :phone="phone" @tempo="lens = 'tempo'" />
            <SegmentedControl
              v-if="lens === 'loudness'"
              v-model="loudnessView"
              class="views"
              :options="LOUDNESS_VIEWS"
              label="Loudness as"
              data-testid="loudness-view"
            />
            <PassageBars
              :report="passage"
              :lens="lens"
              :loudness-view="loudnessView"
              :width="width"
              :phone="phone"
            />
            <PassageFilters
              :key="passage.key"
              v-model:open="filtersOpen"
              :report="passage"
              :phone="phone"
              @change="(picked) => (filter = { ...filter, ...picked })"
            />
            <section class="reading" data-testid="how-to-read">
              <h2 class="section-caps">How to read this</h2>
              <p v-for="text in reading" :key="text">{{ text }}</p>
            </section>
            <div class="tiles">
              <section v-for="[kind, name] in FIRST" :key="kind">
                <h2 class="section-caps">{{ kind === 'line' ? lineTitle : name }}</h2>
                <OverTimeView
                  :kind="kind"
                  :report="passage"
                  :lens="lens"
                  :width="tileWidth"
                  :phone="phone"
                />
              </section>
            </div>
            <div v-if="more" class="tiles two" data-testid="analysis-more">
              <section v-for="[kind, name] in MORE" :key="kind" :class="{ wide: kind === 'small' }">
                <h2 class="section-caps">{{ name }}</h2>
                <OverTimeView
                  :kind="kind"
                  :report="passage"
                  :lens="lens"
                  :width="kind === 'small' && !phone ? width - 16 : halfWidth"
                  :phone="phone"
                />
              </section>
            </div>
            <button class="more" data-testid="analysis-more-toggle" @click="more = !more">
              {{ more ? 'Fewer comparisons' : 'More comparisons' }}
            </button>
            <PassageTimes :report="passage" :phone="phone" :place="place" @listen="listen" />
            <PassageSessions :report="passage" :phone="phone" @pick="pickSession" />
          </template>
        </div>
      </div>
    </PageLayout>
  </RoutePage>
</template>

<style scoped>
.scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 0 22px 24px;
}
.body.phone {
  padding: 0 16px 24px;
}
.body > * {
  flex-shrink: 0;
}
.sub,
.ph-sub {
  color: var(--text-2);
  font-size: 14px;
}
.ph-sub {
  margin: 0;
}
.grow {
  flex: 1;
}
.views {
  align-self: flex-start;
}
.reading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 860px;
}
.reading h2 {
  margin: 0 0 2px;
}
.reading p {
  margin: 0;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.5;
}
.lens-scroll {
  overflow-x: auto;
  /* Like the app's other scrolling rows: no scrollbar, the edge fades where more is hidden. */
  scrollbar-width: none;
}
.lens-scroll::-webkit-scrollbar {
  display: none;
}
.lens-scroll.more-right {
  mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent);
}
.lens-scroll.more-left {
  mask-image: linear-gradient(to left, #000 calc(100% - 36px), transparent);
}
.lens-scroll.more-left.more-right {
  mask-image: linear-gradient(
    to right,
    transparent,
    #000 36px,
    #000 calc(100% - 36px),
    transparent
  );
}
.lens-scroll :deep(.segmented) {
  flex-wrap: nowrap;
  width: max-content;
  white-space: nowrap;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-top: 1px solid var(--divider);
}
.tiles.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.tiles section {
  min-width: 0;
  padding: 14px 16px 16px 0;
}
.tiles section + section {
  padding-left: 16px;
}
/* Two columns: each row starts at the page's own edge, as the tiles above. */
.tiles.two section {
  padding: 14px 16px 16px 0;
}
.tiles.two section:nth-child(even) {
  padding-left: 16px;
}
.tiles .wide {
  grid-column: 1 / -1;
}
.phone .tiles,
.phone .tiles.two {
  grid-template-columns: minmax(0, 1fr);
}
.phone .tiles section,
.phone .tiles.two section,
.phone .tiles.two section:nth-child(even) {
  padding: 14px 0;
  border-bottom: 1px solid var(--divider);
}
h2 {
  margin: 0 0 12px;
}
.more {
  align-self: center;
  min-height: max(40px, var(--target-min));
  padding: 0 18px;
  border: 1px solid rgb(255 255 255 / 16%);
  border-radius: 12px;
  background: none;
  color: var(--text-1);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}
.lead,
.empty {
  margin: 0;
  color: var(--text-2);
  font-size: 14px;
}
.prow {
  display: flex;
  align-items: center;
  gap: 22px;
  min-height: 60px;
  padding: 0;
  border: 0;
  border-top: 1px solid var(--divider);
  background: none;
  color: var(--text-2);
  font: inherit;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.prow:hover {
  background: rgb(255 255 255 / 3%);
}
.pn {
  flex: 1;
  color: var(--text-1);
  font-size: 18px;
}
.pn small,
.pv small {
  color: var(--text-3);
  font-size: 13px;
}
.pt {
  width: 50px;
}
.pv {
  width: 190px;
}
.pl {
  width: 110px;
}
.pw {
  width: 80px;
  text-align: right;
}
.phone .prow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 18px;
  gap: 2px 12px;
  padding: 10px 0;
}
.phone .pn {
  grid-area: 1 / 1;
  font-size: 16px;
}
.phone .pv {
  grid-area: 2 / 1;
  width: auto;
  font-size: 13px;
}
.phone .pt {
  grid-area: 1 / 2;
  width: auto;
  color: var(--text-1);
  text-align: right;
}
.phone .pw {
  grid-area: 2 / 2;
  width: auto;
  font-size: 13px;
}
.phone .prow > :last-child {
  grid-area: 1 / 3 / 3 / 4;
  align-self: center;
}
</style>
