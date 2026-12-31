<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import type { Lens } from '@/core/analysis/Lens'
import type { PassageSummary } from '@/core/analysis/PassageSummary'
import type { SongReport } from '@/core/analysis/SongReport'
import { oneColumn } from '@/core/layout/formFactorOf'

import { timeThroughText } from '@/core/analysis/timeThroughText'
import { barsLabel } from '@/core/analysis/barsLabel'
import { bookmarkInBrackets } from '@/core/analysis/bookmarkInBrackets'
import { handsLabel } from '@/core/analysis/handsLabel'
import { howToRead } from '../analysis/howToRead'
import { inPhrases } from '../analysis/inPhrases'
import { jumpsText } from '../analysis/jumpsText'
import { sessionsKey } from '../analysis/sessionsKey'
import ChartKey from '../analysis/ChartKey.vue'
import { leftOut } from '../analysis/leftOut'
import { lensMeasures } from '../analysis/lensMeasures'
import type { LoudnessView } from '../analysis/LoudnessView'
import { LENS_INFO } from '../analysis/LENS_INFO'
import { measureText } from '../analysis/measureText'
import type { OverTimeKind } from '../analysis/OverTimeKind'
import OverTimeView from '../analysis/OverTimeView.vue'
import PassageBars from '../analysis/PassageBars.vue'
import { sessionName } from '../analysis/sessionName'
import { whenLabel } from '../analysis/whenLabel'
import AppIcon from '../components/AppIcon.vue'
import PageLayout from '../components/PageLayout.vue'
import RoutePage from '../components/RoutePage.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { useFormFactor } from '../layout/useFormFactor'
import { goBack } from '../router/goBack'
import { useAnalysisStore } from '../stores/analysisStore'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { useLibraryStore } from '../stores/libraryStore'

/**
 * The practice analysis (`#/analysis/⟨song⟩`, milestone 18): a song's passages, most recently
 * practised first, and one passage's bars, notes and views over time (`?passage=⟨key⟩`). Every
 * figure comes from the analysis worker; this page only draws them. Reached from the song's
 * details, Stats and the player's menu, never pushed.
 */
const route = useRoute()
const router = useRouter()
const analysis = useAnalysisStore()
const library = useLibraryStore()
const bookmarks = useBookmarkStore()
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

let asked = 0
watch(
  [songId, passageKey],
  async ([id, key], [before]) => {
    const ask = ++asked
    if (id !== before) report.value = null
    loading.value = true
    failed.value = ''
    try {
      const found = await analysis.report(id, key)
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
const lens = ref<Lens>('attack')
watch(passage, (p) => {
  if (p !== null && !p.lenses.includes(lens.value)) lens.value = 'attack'
})
const lensOptions = computed(() =>
  (passage.value?.lenses ?? []).map((value) => ({ value, label: LENS_INFO[value].label })),
)
const info = computed(() => LENS_INFO[lens.value])
/** The last session that counts, whose figures the headline has. */
const headed = computed(() => {
  const p = passage.value
  return p === null || p.compare.last === null ? null : (p.sessions[p.compare.last] ?? null)
})
const headline = computed(() => {
  const p = passage.value
  const last = headed.value
  if (p === null || last === null) return []
  return lensMeasures(lens.value, p).flatMap(({ key, name }) => {
    const value = last.values[key]
    if (value === null) return []
    return [{ key, name, value: measureText(value, info.value.unit, info.value.sign) }]
  })
})
const headedBy = computed(() => {
  const p = passage.value
  const last = headed.value
  if (p === null || last === null || headline.value.length === 0) return null
  return `Figures of ${sessionName(last.at, p.sessions)}, at ${Math.round(last.tempoPercent)}%.`
})
const loudnessView = ref<LoudnessView>('typical')
const LOUDNESS_VIEWS = [
  { value: 'typical', label: 'Typical' },
  { value: 'every', label: 'Every press' },
  { value: 'each', label: 'Each time through' },
] as const
const reading = computed(() =>
  passage.value === null
    ? []
    : howToRead(lens.value, passage.value, loudnessView.value, !phone.value),
)
const notCompared = computed(() => (passage.value === null ? null : leftOut(passage.value)))
const sessionsWithLoops = computed(() => passage.value?.sessions.filter((s) => s.kept > 0) ?? [])
const fewSessions = computed(() => sessionsWithLoops.value.length < 2)
const loopWord = computed(() => (passage.value?.phrases ? 'phrases' : 'loops'))
const more = ref(false)
const FIRST: readonly (readonly [OverTimeKind, string])[] = [
  ['line', ''],
  ['best', 'Last session, the one before and your best'],
  ['holds', 'The tempo it holds at, by attack spread'],
]
const lineTitle = computed(() => {
  // "Pedal changes a loop", but not "… a loop loop by loop".
  const name = info.value.name.replace(/ a loop$/, '')
  const capital = name.charAt(0).toUpperCase() + name.slice(1)
  const p = passage.value
  const measures = p === null ? [] : lensMeasures(lens.value, p)
  const sessions = p?.sessions.filter((s) => measures.some((m) => s.values[m.key] !== null))
  const by = (sessions?.length ?? 0) < 3 ? 'loop by loop' : 'over time'
  return inPhrases(`${capital} ${by}`, p?.phrases ?? false)
})
const MORE = computed((): readonly (readonly [OverTimeKind, string])[] => [
  [
    'period',
    passage.value?.periods?.kind === 'month'
      ? 'Attack, this month against the one before'
      : 'Attack, one session against the other',
  ],
  ['pernote', 'Attack note by note, then and now'],
  ['holdline', 'The tempo it holds at over time, by attack spread'],
  ['below', inPhrases('Loops measured and not', passage.value?.phrases ?? false)],
  ['small', 'Every measure over time'],
])

const DAY_TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
/** The last session's times through, the newest first. */
const lastTimes = computed(() =>
  [...(passage.value?.sessions.at(-1)?.cells ?? [])]
    .reverse()
    .slice(0, 12)
    .map((cell) => ({ ...cell, text: timeThroughText(cell) })),
)
function countsOf(s: { kept: number; below: number; unclear: number }): string {
  const parts = [`${s.kept} measured`]
  if (s.below > 0) parts.push(`${s.below} too short`)
  if (s.unclear > 0) parts.push(`${s.unclear} not lined up`)
  return parts.join(', ')
}
const recentSessions = computed(() => [...(passage.value?.sessions ?? [])].reverse().slice(0, 8))
const squares = computed(() =>
  sessionsKey(
    recentSessions.value.flatMap((s) => s.cells),
    passage.value?.phrases ?? false,
  ),
)
const cellOpacity = (spread: number | null) =>
  spread === null ? 0.4 : Math.max(0.25, 1.1 - spread / 90)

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
      <div class="scroll">
        <div ref="body" class="body" :class="{ phone }">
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
            <div class="head">
              <p v-if="headline.length > 0" class="figures" data-testid="analysis-headline">
                <span v-for="h in headline" :key="h.key">
                  <b>{{ h.value }}</b>
                  {{
                    lens === 'attack'
                      ? 'Against the song: how close you were to the set tempo. Lower is better.'
                      : h.name
                  }}
                </span>
              </p>
              <p v-if="headedBy || notCompared" class="cap">
                <span v-if="headedBy" data-testid="headline-when">{{ headedBy }}</span>
                {{ ' ' }}
                <span v-if="notCompared" data-testid="analysis-left-out">{{ notCompared }}</span>
              </p>
              <p
                v-if="lens === 'attack' && headed?.cause?.kind === 'pace'"
                class="cap"
                data-testid="mostly-pace"
              >
                Mostly pace: you played faster or slower than the tempo you set.
                <button class="link" @click="lens = 'tempo'">See Tempo.</button>
              </p>
              <p
                v-else-if="lens === 'attack' && headed?.cause?.kind === 'jumps'"
                class="cap"
                data-testid="mostly-jumps"
              >
                {{ jumpsText(headed.cause) }}
              </p>
            </div>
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
            <section class="reading" data-testid="how-to-read">
              <h2 class="section-caps">How to read this</h2>
              <p v-for="text in reading" :key="text">{{ text }}</p>
            </section>
            <p v-if="fewSessions" class="note" data-testid="analysis-few">
              Only {{ passage.kept }} {{ loopWord }} so far. Comparisons appear from the second
              session, lines over time from the third.
            </p>
            <div v-if="!fewSessions" class="tiles">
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
            <div v-if="more && !fewSessions" class="tiles two" data-testid="analysis-more">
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
            <button
              v-if="!fewSessions"
              class="more"
              data-testid="analysis-more-toggle"
              @click="more = !more"
            >
              {{ more ? 'Fewer comparisons' : 'More comparisons' }}
            </button>
            <section v-if="lastTimes.length > 0" class="takes" data-testid="analysis-times">
              <h2 class="section-caps">Last session, each time through</h2>
              <div
                v-for="t in lastTimes"
                :key="t.at"
                class="time"
                data-testid="analysis-time"
                :data-result="t.result"
              >
                <span class="d">{{ TIME.format(t.at) }}</span>
                <span class="t">{{ Math.round(t.tempoPercent) }}%</span>
                <span v-if="'instead' in t.text" class="instead">{{ t.text.instead }}</span>
                <template v-else>
                  <span>Started {{ t.text.start }}</span>
                  <span>{{ t.text.drift }}</span>
                </template>
              </div>
            </section>
            <section class="takes">
              <h2 class="section-caps">Sessions</h2>
              <div
                v-for="s in recentSessions"
                :key="s.at"
                class="take"
                data-testid="analysis-session"
              >
                <span class="d">{{ DAY_TIME.format(s.at) }}</span>
                <span class="t">{{ Math.round(s.tempoPercent) }}%</span>
                <span class="cells">
                  <i
                    v-for="(c, i) in s.cells"
                    :key="i"
                    :class="c.result === 'measured' ? 'kept' : 'below'"
                    :style="
                      c.result === 'measured'
                        ? { background: 'var(--secondary)', opacity: cellOpacity(c.spread) }
                        : {}
                    "
                  />
                </span>
                <span class="r">{{ countsOf(s) }}</span>
              </div>
              <ChartKey :items="squares" data-testid="sessions-key" />
            </section>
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
.head {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.figures {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 32px;
  margin: 0;
  color: var(--text-2);
  font-size: 14px;
}
.figures b {
  margin-right: 2px;
  color: var(--text-1);
  font-weight: 500;
  font-size: 20px;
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
}
.cap {
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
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
.note {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--field);
  color: var(--text-2);
  font-size: 13px;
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
.takes {
  padding-top: 14px;
  border-top: 1px solid var(--divider);
}
/* One line each: when, tempo, how it started, what became of the tempo. */
.time {
  display: grid;
  grid-template-columns: 110px 44px minmax(120px, 190px) 1fr;
  gap: 14px;
  align-items: center;
  min-height: 28px;
  color: var(--text-2);
  font-size: 13px;
}
.time .d,
.time .t {
  width: auto;
}
.time .instead {
  grid-column: 3 / -1;
}
.phone .time {
  grid-template-columns: 44px 40px minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
/* The counts can be long: under the boxes, not past the page's edge. */
.phone .take {
  flex-wrap: wrap;
}
.phone .take .cells {
  flex: 1;
}
.phone .take .r {
  width: 100%;
  margin: 0;
  text-align: left;
}
.take {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 34px;
  color: var(--text-2);
  font-size: 13px;
}
.d {
  width: 110px;
  flex-shrink: 0;
}
.t {
  width: 44px;
  flex-shrink: 0;
  color: var(--text-1);
}
.r {
  margin-left: auto;
  color: var(--text-3);
  white-space: nowrap;
}
.cells {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
}
.cells i {
  width: 11px;
  height: 11px;
  border-radius: 3px;
}
.cells .below {
  border: 1px solid #7d88a1;
}
.phone .d {
  width: 92px;
}
.phone .cells i {
  width: 7px;
  height: 7px;
}
.phone .take {
  gap: 8px;
}
.phone .cells {
  max-width: 110px;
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
