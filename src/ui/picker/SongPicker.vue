<script setup lang="ts">
import { oneColumn } from '@/core/layout/formFactorOf'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import { formatTempoRange } from '@/core/library/formatTempoRange'
import type { LibraryEntry } from '@/core/library/LibraryEntry'
import type { LibrarySortField } from '@/core/library/LibrarySortField'
import { matchesSearch } from '@/core/library/matchesSearch'
import { sortEntries } from '@/core/library/sortEntries'
import { noteName } from '@/core/noteName'
import { bookmarkSummary } from '@/core/practice/bookmarkSummary'
import { clampRange } from '@/core/practice/clampRange'
import { fullSongId } from '@/core/practice/fullSongId'
import type { PracticeConfig } from '@/core/practice/PracticeConfig'
import { fullSongConfig } from '@/core/practice/practiceDefaults'
import { comparePractice } from '@/core/stats/comparePractice'
import { formatLastPracticed } from '@/core/stats/formatLastPracticed'
import { formatPlayedTimes, formatPlays, formatShare } from '@/core/stats/formatPlays'
import { formatPracticeTime } from '@/core/stats/formatPracticeTime'
import type { PracticeSortField } from '@/core/stats/PracticeSortField'
import type { PracticeTotals } from '@/core/stats/PracticeTotals'
import type { MeterSummary } from '@/core/timing/MeterSummary'
import type { LoopRange } from '@/core/transport/LoopRange'

import AppButton from '../components/AppButton.vue'
import AddToPlaylistMenu from '../playlists/AddToPlaylistMenu.vue'
import AppPage from '../components/AppPage.vue'
import PageLayout from '../components/PageLayout.vue'
import AppIcon from '../components/AppIcon.vue'
import { useFormFactor } from '../layout/useFormFactor'
import MeterReadout from '../components/MeterReadout.vue'
import PracticeChart from '../components/PracticeChart.vue'
import RangeBar from '../components/RangeBar.vue'
import SearchField from '../components/SearchField.vue'
import SongRow from '../components/SongRow.vue'
import SortableHeader from '../components/SortableHeader.vue'
import StatsTriple from '../components/StatsTriple.vue'
import { formatTime } from '../format/formatTime'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { useLibraryStore } from '../stores/libraryStore'
import { useSettingsStore } from '../stores/settingsStore'
import { leavesToPlayer } from '../input/leavesToPlayer'
import { pageListCommand } from '../input/pageListCommand'
import { useWindowKeys } from '../input/useWindowKeys'
import { useStatsStore } from '../stores/statsStore'

/**
 * "What to practice" (brief decisions 57 and 72): songs with their practice columns on the
 * left, the highlighted song's facts and stats in the middle, and what to load on the right —
 * Full song pinned first, then the song's bookmarks. Sizes follow
 * docs/design/m6/source/QGPicker.dc.html. Everything comes from the library entries, the
 * bookmarks and the play log already in memory, so nothing is parsed while browsing.
 */
type SongSort = Extract<LibrarySortField, 'title' | 'composer' | PracticeSortField>
type LoadSort = Exclude<PracticeSortField, 'bookmarks'>

interface LoadEntry {
  /** A bookmark id, or `full:<songId>`. */
  readonly id: string
  readonly bookmarkId: string | null
  readonly name: string
  /** The name is the summary (brief decision 69): no summary line under it then. */
  readonly autoName: boolean
  readonly range: LoopRange
  readonly config: PracticeConfig
  readonly totals: PracticeTotals
}

const props = defineProps<{
  readonly currentSongId: string | null
  /** The loaded bookmark, selected in the Load list on open (milestone 9.2 E). */
  readonly currentBookmarkId?: string | null
}>()
const emit = defineEmits<{
  load: [songId: string, bookmarkId: string | null]
  openLibrary: []
  /** A key the picker has no use for: the player's commands may. */
  playerKey: [event: KeyboardEvent]
}>()
const open = defineModel<boolean>('open', { required: true })

const store = useLibraryStore()
const bookmarks = useBookmarkStore()
const stats = useStatsStore()
const settings = useSettingsStore()
const search = ref('')
const sortField = ref<SongSort>('last')
const sortDirection = ref<'asc' | 'desc'>('desc')
const loadSort = ref<LoadSort | null>(null)
const loadDirection = ref<'asc' | 'desc'>('desc')
const highlightedId = ref<string | null>(null)
/*
 * A phone (milestone 13, board phone-picker): sideways, the songs on the left and the chosen
 * song's bookmarks on the right, Details › showing its stats in that column; upright, one column
 * at a time: the songs, then the bookmarks with ‹ back, then the details.
 */
const form = useFormFactor()
/** One column (rule 7): phones and, from round 6, tablets upright. */
const phone = computed(() => oneColumn(form.value))
const upright = computed(() => form.value === 'phone-portrait')
const phoneStep = ref<'songs' | 'load' | 'details'>('songs')
/**
 * The list in use: ↑/↓ move it (brief decision 90). The one that had focus last, the songs while
 * the search box has it.
 */
const inUse = ref<'songs' | 'load'>('songs')
function useList(list: 'songs' | 'load'): void {
  inUse.value = list
  // Upright on a phone only one of them shows.
  if (upright.value) phoneStep.value = list
  void nextTick(() =>
    (list === 'songs' ? songList : loadList).value?.focus({ preventScroll: true }),
  )
}
function pickSong(songId: string): void {
  highlightedId.value = songId
  if (upright.value) useList('load')
}
function phoneBack(): void {
  phoneStep.value =
    phoneStep.value === 'details' && upright.value ? 'load' : upright.value ? 'songs' : 'load'
}
const selectedEntryId = ref<string | null>(null)
const searchField = useTemplateRef<{ focus: () => void }>('searchField')
const songList = useTemplateRef<HTMLElement>('songList')
const loadList = useTemplateRef<HTMLElement>('loadList')
const root = useTemplateRef<HTMLElement>('root')

const songs = computed(() =>
  sortEntries(
    store.entries.filter((e) => matchesSearch(e, search.value)),
    sortField.value,
    sortDirection.value,
    stats.songRows,
  ),
)
const highlighted = computed(
  () => songs.value.find((e) => e.songId === highlightedId.value) ?? songs.value[0] ?? null,
)

function lastBar(entry: LibraryEntry): number {
  return Math.max(1, entry.bars)
}

/** Full song pinned first, then the song's bookmarks (in the chosen order). */
const entries = computed((): LoadEntry[] => {
  const song = highlighted.value
  if (song === null) return []
  const last = lastBar(song)
  const full: LoadEntry = {
    id: fullSongId(song.songId),
    bookmarkId: null,
    name: 'Full song',
    autoName: false,
    range: { startBar: 1, endBar: last },
    config: fullSongConfig(settings.settings),
    totals: stats.entry(fullSongId(song.songId)),
  }
  const marks = bookmarks.forSong(song.songId).map((b): LoadEntry => ({
    id: b.id,
    bookmarkId: b.id,
    name: b.name,
    autoName: b.autoName,
    range: clampRange(b.config.loop, 1, last),
    config: b.config,
    totals: stats.entry(b.id),
  }))
  const field = loadSort.value
  if (field !== null) {
    marks.sort(
      (a, b) =>
        comparePractice(a.totals, b.totals, field, loadDirection.value) ||
        a.name.localeCompare(b.name),
    )
  }
  return [full, ...marks]
})
const selectedEntry = computed(
  () => entries.value.find((e) => e.id === selectedEntryId.value) ?? entries.value[0] ?? null,
)

/** The file's meter, or the override's single meter (then there are no changes). */
const meter = computed((): MeterSummary => {
  const entry = highlighted.value
  if (entry?.override === null && entry.facts.meter !== undefined) return entry.facts.meter
  const main = entry?.timeSignature ?? '4/4'
  return { main, changes: 0, runs: [{ bar: 1, meter: main }] }
})
const notes = computed(() => {
  return highlighted.value?.hands.summary ?? null
})
const pitchRange = computed(() => {
  const n = notes.value
  if (n === null || n.lowest === null || n.highest === null) return '—'
  return `${noteName(n.lowest)}–${noteName(n.highest)}`
})

const songStats = computed(() => {
  const song = highlighted.value
  if (song === null) return null
  const totals = stats.song(song.songId)
  return {
    items: [
      {
        label: 'Played',
        value: formatPlayedTimes(totals.plays),
        testid: 'picker-song-played',
      },
      {
        label: 'Practice',
        value: formatPracticeTime(totals.playedMs),
        testid: 'picker-song-practice',
      },
      {
        label: 'Last',
        value: formatLastPracticed(totals.lastPlayedAt, stats.now),
        testid: 'picker-song-last',
      },
    ],
    chart: stats.chart({ songId: song.songId }),
  }
})

/** "Other setups: 12 plays · 18 min" under the entry's stats, when the song has any (decision 72). */
const otherSetupsLine = computed(() => {
  const song = highlighted.value
  if (song === null) return ''
  const other = stats.otherSetups(song.songId)
  if (other.plays === 0 && other.playedMs === 0) return ''
  const plays = other.plays === 1 ? '1 play' : `${other.plays} plays`
  return `Other setups: ${plays} · ${formatPracticeTime(other.playedMs)}`
})

const entryStats = computed(() => {
  const song = highlighted.value
  const entry = selectedEntry.value
  if (song === null || entry === null) return null
  return {
    summary: bookmarkSummary({ ...entry.config, loop: entry.range }, lastBar(song), {
      alwaysHands: true,
    }),
    items: [
      {
        label: 'Played',
        value: formatPlayedTimes(entry.totals.plays),
        testid: 'picker-entry-played',
      },
      {
        label: 'Practice',
        value: formatPracticeTime(entry.totals.playedMs),
        testid: 'picker-entry-practice',
      },
      {
        label: 'Share',
        value: formatShare(stats.share(entry.id, song.songId)),
        testid: 'picker-entry-share',
      },
    ],
    chart: stats.chart({ entryId: entry.id }),
  }
})

watch(
  open,
  async (isOpen) => {
    if (!isOpen) return
    search.value = ''
    inUse.value = 'songs'
    phoneStep.value = 'songs'
    highlightedId.value = props.currentSongId
    selectedEntryId.value = null
    if (!store.loaded) await store.refresh()
    await Promise.all([bookmarks.refresh(), stats.refresh()])
    await nextTick()
    // The current song and its loaded bookmark, selected and in view whatever the sort
    // (milestone 9.2 E); set after the highlight watcher has run, which selects Full song.
    const mark = props.currentBookmarkId ?? null
    selectedEntryId.value = entries.value.some((e) => e.bookmarkId === mark) ? mark : null
    await nextTick()
    for (const list of [songList.value, loadList.value]) {
      list?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' })
    }
  },
  { immediate: true },
)

watch(songs, (list) => {
  // Keep the highlight on a visible song while searching; with no match, keep it for later.
  const first = list[0]
  if (first !== undefined && !list.some((e) => e.songId === highlightedId.value)) {
    highlightedId.value = first.songId
  }
})

// Another song: its Full song is selected (decision 72).
watch(
  () => highlighted.value?.songId,
  () => (selectedEntryId.value = null),
)

function sortBy(field: SongSort): void {
  if (sortField.value === field)
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
  else {
    sortField.value = field
    // Text sorts A–Z first; practice columns most (or most recent) first.
    sortDirection.value = field === 'title' || field === 'composer' ? 'asc' : 'desc'
  }
}

function sortLoad(field: LoadSort): void {
  if (loadSort.value === field) loadDirection.value = loadDirection.value === 'asc' ? 'desc' : 'asc'
  else {
    loadSort.value = field
    loadDirection.value = 'desc'
  }
}

function scrollSelected(list: HTMLElement | null): void {
  void nextTick(() =>
    list?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }),
  )
}

function move(step: number): void {
  const list = songs.value
  if (list.length === 0) return
  const index = list.findIndex((e) => e.songId === highlighted.value?.songId)
  const next = list[Math.min(list.length - 1, Math.max(0, index + step))]
  highlightedId.value = next?.songId ?? null
  scrollSelected(songList.value)
}

function moveEntry(step: number): void {
  const list = entries.value
  const index = list.findIndex((e) => e.id === selectedEntry.value?.id)
  selectedEntryId.value = list[Math.min(list.length - 1, Math.max(0, index + step))]?.id ?? null
  scrollSelected(loadList.value)
}

function load(): void {
  const song = highlighted.value
  if (song !== null) emit('load', song.songId, selectedEntry.value?.bookmarkId ?? null)
}

/**
 * List keys (brief decisions 90–91), wherever focus is in the picker: ↑/↓ move the list in use,
 * Shift+↑/↓ the Load list, ←/→ and [ / ] go from one list to the other, Enter loads the selected
 * Load-list entry (Esc is the dialog's). Any other key goes on to the player's commands.
 */
function onKeyDown(event: KeyboardEvent): void {
  const command = pageListCommand(event, settings.bindings, root.value)
  switch (command) {
    case 'listNext':
    case 'listPrevious':
      if (inUse.value === 'songs') move(command === 'listNext' ? 1 : -1)
      else moveEntry(command === 'listNext' ? 1 : -1)
      break
    case 'secondaryNext':
    case 'secondaryPrevious':
      moveEntry(command === 'secondaryNext' ? 1 : -1)
      break
    case 'listFocusNext':
    case 'nextTab':
      useList('load')
      break
    case 'listFocusPrevious':
    case 'previousTab':
      useList('songs')
      break
    case 'focusSearch':
      searchField.value?.focus()
      break
    case 'listOpen':
      load()
      break
    default:
      if (leavesToPlayer(event, settings.bindings, root.value)) emit('playerKey', event)
      return
  }
  event.preventDefault()
}

useWindowKeys(() => open.value, onKeyDown)

const SONG_SORTS = [
  { field: 'plays', label: 'Plays' },
  { field: 'time', label: 'Time' },
  { field: 'last', label: 'Last' },
] as const
const LOAD_SORTS = SONG_SORTS
</script>

<template>
  <AppPage
    v-model:open="open"
    title="What to practice"
    description="Choose a song and what to load"
    data-testid="song-picker"
  >
    <div ref="root" class="picker">
      <PageLayout title="What to practice" close-testid="picker-close" @close="open = false">
        <template #actions>
          <SearchField
            ref="searchField"
            v-model="search"
            label="Search songs"
            data-testid="picker-search"
            @focus="inUse = 'songs'"
            @leave="useList('songs')"
          />
        </template>
        <div class="columns">
          <section v-show="!upright || phoneStep === 'songs'" class="songs" aria-label="Songs">
            <div class="list-head">
              <span class="title-sorts">
                <SortableHeader
                  label="Title"
                  :active="sortField === 'title'"
                  :direction="sortDirection"
                  data-testid="picker-sort-title"
                  @sort="sortBy('title')"
                />
                <span class="dot" aria-hidden="true">·</span>
                <SortableHeader
                  label="Composer"
                  :active="sortField === 'composer'"
                  :direction="sortDirection"
                  data-testid="picker-sort-composer"
                  @sort="sortBy('composer')"
                />
              </span>
              <SortableHeader
                label="Bookmarks"
                :active="sortField === 'bookmarks'"
                :direction="sortDirection"
                align="end"
                title="Bookmarks"
                data-testid="picker-sort-bookmarks"
                @sort="sortBy('bookmarks')"
              >
                <AppIcon name="bookmark" :size="13" />
                <span class="visually-hidden">Bookmarks</span>
              </SortableHeader>
              <SortableHeader
                v-for="s in SONG_SORTS"
                :key="s.field"
                :label="s.label"
                :active="sortField === s.field"
                :direction="sortDirection"
                align="end"
                plain
                :data-testid="`picker-sort-${s.field}`"
                @sort="sortBy(s.field)"
              />
            </div>
            <ul
              ref="songList"
              class="list"
              :class="{ 'in-use': inUse === 'songs' }"
              data-page-focus
              role="listbox"
              tabindex="0"
              aria-label="Songs"
              @focusin="inUse = 'songs'"
              :aria-activedescendant="highlighted ? `pick-${highlighted.songId}` : undefined"
            >
              <SongRow
                v-for="song in songs"
                :id="`pick-${song.songId}`"
                :key="song.songId"
                as="li"
                role="option"
                :title="song.title"
                :subtitle="song.composer || 'Unknown composer'"
                :selected="song.songId === highlighted?.songId"
                :aria-selected="song.songId === highlighted?.songId"
                data-testid="picker-song"
                @click="pickSong(song.songId)"
                @dblclick="emit('load', song.songId, null)"
              >
                <span v-if="phone" class="num">{{ formatTime(song.facts.durationSeconds) }}</span>
                <span
                  v-if="!phone"
                  class="num"
                  :class="{ muted: !bookmarks.forSong(song.songId).length }"
                  >{{ bookmarks.forSong(song.songId).length || '—' }}</span
                >
                <span v-if="!phone" class="num" data-testid="picker-song-plays">{{
                  formatPlays(stats.song(song.songId).plays)
                }}</span>
                <span v-if="!phone" class="num" data-testid="picker-song-time">{{
                  formatPracticeTime(stats.song(song.songId).playedMs)
                }}</span>
                <span v-if="!phone" class="num last" data-testid="picker-song-lastcell">{{
                  formatLastPracticed(stats.song(song.songId).lastPlayedAt, stats.now)
                }}</span>
              </SongRow>
              <li v-if="songs.length === 0" class="empty">No songs match “{{ search }}”.</li>
            </ul>
          </section>

          <section
            v-show="!phone || phoneStep === 'details'"
            class="details"
            aria-label="Song details"
            data-testid="picker-details"
          >
            <button
              v-if="phone"
              type="button"
              class="phone-back"
              data-testid="picker-details-back"
              @click="phoneBack"
            >
              <AppIcon name="chevronLeft" :size="22" /><span>Bookmarks</span>
            </button>
            <template v-if="highlighted">
              <div>
                <h3 class="detail-title" :title="highlighted.title">{{ highlighted.title }}</h3>
                <p class="detail-sub">
                  {{ highlighted.composer || 'Unknown composer' }} ·
                  {{ highlighted.source === 'bundled' ? 'Bundled' : 'Uploaded' }}
                </p>
              </div>
              <dl class="facts">
                <div>
                  <dt>Length</dt>
                  <dd>{{ formatTime(highlighted.facts.durationSeconds) }}</dd>
                </div>
                <div>
                  <dt>Bars</dt>
                  <dd>{{ highlighted.bars }}</dd>
                </div>
                <div>
                  <dt>Meter</dt>
                  <dd data-testid="picker-meter">
                    <MeterReadout :summary="meter" />
                  </dd>
                </div>
                <div>
                  <dt>Tempo</dt>
                  <dd class="nowrap" data-testid="picker-tempo">
                    {{ formatTempoRange(highlighted.facts) }}
                  </dd>
                </div>
              </dl>
              <dl class="facts" data-testid="picker-notes">
                <div>
                  <dt>Right hand</dt>
                  <dd>{{ notes ? `${notes.right} notes` : '—' }}</dd>
                </div>
                <div>
                  <dt>Left hand</dt>
                  <dd>{{ notes ? `${notes.left} notes` : '—' }}</dd>
                </div>
                <div class="wide">
                  <dt>Range</dt>
                  <dd>{{ pitchRange }}</dd>
                </div>
              </dl>
              <div v-if="songStats" class="stats" data-testid="picker-song-stats">
                <StatsTriple :items="songStats.items" />
                <PracticeChart
                  :minutes="songStats.chart"
                  :label="`${highlighted.title}, practice per day`"
                  data-testid="picker-song-chart"
                />
              </div>
              <hr class="divider" />
              <div
                v-if="entryStats && selectedEntry"
                class="stats"
                data-testid="picker-entry-stats"
              >
                <div>
                  <h4
                    class="entry-name"
                    :title="selectedEntry.name"
                    data-testid="picker-entry-name"
                  >
                    {{ selectedEntry.name }}
                  </h4>
                  <p
                    v-if="!selectedEntry.autoName"
                    class="entry-summary"
                    :title="entryStats.summary"
                    data-testid="picker-entry-summary"
                  >
                    {{ entryStats.summary }}
                  </p>
                </div>
                <StatsTriple :items="entryStats.items" />
                <PracticeChart
                  :minutes="entryStats.chart"
                  :label="`${selectedEntry.name}, practice per day`"
                  data-testid="picker-entry-chart"
                />
                <p v-if="otherSetupsLine" class="other-setups" data-testid="picker-other-setups">
                  {{ otherSetupsLine }}
                </p>
              </div>
            </template>
          </section>

          <section
            v-show="!phone || phoneStep === 'load' || (!upright && phoneStep === 'songs')"
            class="load"
            aria-label="Load"
          >
            <div v-if="phone" class="phone-load-head">
              <button
                v-if="upright"
                type="button"
                class="phone-back"
                aria-label="Back to the songs"
                data-testid="picker-load-back"
                @click="phoneStep = 'songs'"
              >
                <AppIcon name="chevronLeft" :size="22" />
              </button>
              <span class="section-caps phone-load-title"
                >{{ highlighted?.title ?? '' }} · Bookmarks</span
              >
              <button
                type="button"
                class="details-link"
                data-testid="picker-details-open"
                @click="phoneStep = 'details'"
              >
                Details ›
              </button>
            </div>
            <div v-else class="list-head">
              <span class="section-caps">Load</span>
              <SortableHeader
                v-for="s in LOAD_SORTS"
                :key="s.field"
                :label="s.label"
                :active="loadSort === s.field"
                :direction="loadDirection"
                align="end"
                plain
                :data-testid="`picker-load-sort-${s.field}`"
                @sort="sortLoad(s.field)"
              />
            </div>
            <ul
              ref="loadList"
              class="list"
              :class="{ 'in-use': inUse === 'load' }"
              data-page-focus
              role="listbox"
              tabindex="0"
              aria-label="What to load"
              @focusin="inUse = 'load'"
              :aria-activedescendant="selectedEntry ? `load-${selectedEntry.id}` : undefined"
            >
              <template v-for="(item, index) in entries" :key="item.id">
                <li
                  :id="`load-${item.id}`"
                  role="option"
                  class="entry"
                  :class="{ selected: item.id === selectedEntry?.id }"
                  :aria-selected="item.id === selectedEntry?.id"
                  :data-testid="item.bookmarkId === null ? 'picker-full-song' : 'picker-bookmark'"
                  @click="selectedEntryId = item.id"
                  @dblclick="((selectedEntryId = item.id), load())"
                >
                  <span class="entry-main">
                    <span class="entry-head">
                      <span class="entry-title" :title="item.name">{{ item.name }}</span>
                      <span class="entry-range">{{
                        item.range.startBar === item.range.endBar
                          ? item.range.startBar
                          : `${item.range.startBar}–${item.range.endBar}`
                      }}</span>
                    </span>
                    <RangeBar
                      :start="item.range.startBar"
                      :end="item.range.endBar"
                      :total="highlighted ? lastBar(highlighted) : 1"
                      :soft="item.bookmarkId === null"
                    />
                  </span>
                  <template v-if="phone">
                    <span class="phone-times">
                      <span>{{ formatPracticeTime(item.totals.playedMs) }}</span>
                      <span class="muted">{{
                        formatLastPracticed(item.totals.lastPlayedAt, stats.now)
                      }}</span>
                    </span>
                  </template>
                  <template v-else>
                    <span class="num">{{ formatPlays(item.totals.plays) }}</span>
                    <span class="num">{{ formatPracticeTime(item.totals.playedMs) }}</span>
                    <span class="num last">{{
                      formatLastPracticed(item.totals.lastPlayedAt, stats.now)
                    }}</span>
                  </template>
                </li>
                <li v-if="index === 0" class="separator" role="presentation" />
              </template>
              <li v-if="highlighted && entries.length === 1" class="empty" role="presentation">
                No bookmarks yet. Set up the loop, tempo and hands you want and press
                <span class="inline-icon" role="img" aria-label="Save as bookmark"
                  ><AppIcon name="bookmarkAdd" :size="15" /></span
                >or B.
              </li>
            </ul>
          </section>
        </div>

        <template #footer>
          <div class="foot">
            <AppButton
              v-if="!upright || phoneStep === 'songs'"
              :variant="phone ? 'outline' : 'text'"
              data-testid="open-library"
              @click="emit('openLibrary')"
            >
              {{ phone ? 'Library' : 'Library…' }}
            </AppButton>
            <span class="spacer" />
            <AddToPlaylistMenu
              v-if="highlighted && (!upright || phoneStep !== 'songs')"
              :song-id="highlighted.songId"
              @done="open = false"
            />
            <!-- Upright the × closes it: room for + Playlist and Load beside each other. -->
            <AppButton v-if="!upright" @click="open = false">Cancel</AppButton>
            <AppButton
              v-if="!upright || phoneStep !== 'songs'"
              variant="primary"
              :disabled="highlighted === null"
              data-testid="picker-load"
              @click="load"
            >
              {{ selectedEntry?.bookmarkId ? 'Load bookmark' : 'Load full song' }}
            </AppButton>
          </div>
        </template>
      </PageLayout>
    </div>
  </AppPage>
</template>

<style scoped>
.picker {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.columns {
  display: flex;
  flex: 1;
  min-height: 0;
  border-top: 1px solid var(--divider);
}

.songs,
.load {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  min-height: 0;
}

.songs {
  --song-columns: minmax(0, 1fr) 36px 50px 66px 74px;
  width: 440px;
  border-right: 1px solid var(--divider);
}

.load {
  --load-columns: minmax(0, 1fr) 36px 66px 66px;
  width: 380px;
  border-left: 1px solid var(--divider);
}

.load .list-head {
  grid-template-columns: var(--load-columns);
  gap: 8px;
}

.list-head {
  display: grid;
  grid-template-columns: var(--song-columns, 1fr);
  align-items: center;
  gap: 10px;
  min-height: 41px;
  padding: 12px 16px 8px;
  border-bottom: 1px solid var(--divider-soft);
}

.load .list-head {
  padding: 12px 14px 8px;
}

.last {
  white-space: nowrap;
}

.title-sorts {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dot {
  color: var(--text-4);
}

.list {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 4px 0;
  overflow-y: auto;
  list-style: none;
}

.list:focus-visible {
  outline: none;
}

/* The list ↑/↓ move: a bar along its selected row, and the other list's selection fainter. */
.list.in-use :deep([aria-selected='true']) {
  box-shadow: inset 3px 0 0 var(--primary);
}

.list:not(.in-use) :deep([aria-selected='true']) {
  background: rgb(var(--primary-rgb) / 7%);
}

.empty {
  padding: var(--space-4);
  color: var(--text-3);
  font-size: var(--text-sm);
}

.inline-icon {
  display: inline-grid;
  margin: 0 2px;
  color: var(--text-1);
  vertical-align: -3px;
}

.details {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  padding: 16px 18px;
  overflow-y: auto;
}

.detail-title {
  margin: 0;
  font-size: 19px;
  font-weight: var(--weight-medium);
  letter-spacing: -0.01em;
}

.detail-sub {
  margin: 2px 0 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

.facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
  font-size: var(--text-sm);
}

.facts .wide {
  grid-column: span 2;
}

dt {
  color: var(--text-4);
  font-size: var(--text-2xs);
}

dd {
  margin: 0;
}

.nowrap {
  white-space: nowrap;
}

.entry {
  display: grid;
  grid-template-columns: var(--load-columns);
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  font-size: var(--text-md);
  cursor: pointer;
}

.entry:hover {
  background: rgb(255 255 255 / 4%);
}

.entry.selected {
  background: rgb(var(--primary-rgb) / 14%);
}

.entry-main {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.entry .num {
  white-space: nowrap;
  color: var(--text-2);
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.separator {
  height: 1px;
  margin: 4px 14px;
  background: var(--divider-soft);
}

.stats {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.divider {
  width: 100%;
  margin: 2px 0;
  border: 0;
  border-top: 1px solid var(--divider);
}

.entry-name {
  margin: 0;
  font-size: var(--text-md);
  font-weight: var(--weight-medium);
}

.other-setups {
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

.entry-summary {
  margin: 2px 0 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

.entry-head {
  display: flex;
  justify-content: space-between;
  gap: var(--space-2);
}

.entry-title {
  overflow: hidden;
  font-weight: var(--weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-range {
  flex-shrink: 0;
  color: var(--text-3);
  white-space: nowrap;
  font-size: var(--text-xs);
}

.foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 22px;
}

.spacer {
  flex: 1;
}

/* Narrower windows (1024 px): the side columns shrink before the details do. */
@media (width < 1220px) {
  .songs {
    width: 400px;
  }

  .songs {
    --song-columns: minmax(0, 1fr) 26px 34px 62px 62px;
  }

  .load {
    --load-columns: minmax(0, 1fr) 28px 62px 60px;
    width: 300px;
  }
}

/* Milestone 13, a phone (board phone-picker). */
:root[data-columns='one'] .songs,
:root[data-columns='one'] .load,
:root[data-columns='one'] .details {
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  border: 0;
}

:root[data-columns='one']:not([data-form='phone-portrait']) .songs {
  border-right: 1px solid var(--divider);
}

:root[data-columns='one'] .songs {
  --song-columns: minmax(0, 1fr) 44px;
}

:root[data-columns='one'] .songs .list-head > :not(.title-sorts) {
  display: none;
}

:root[data-columns='one'] .load {
  --load-columns: minmax(0, 1fr) auto;
}

.phone-load-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--target-min);
  padding: 4px 14px;
}

.phone-load-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.details-link {
  min-width: var(--target-min);
  min-height: var(--target-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--primary);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.phone-back {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-width: var(--target-min);
  min-height: var(--target-min);
  padding: 0;
  border: 0;
  background: none;
  color: var(--text-3);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.phone-times {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
}

:root[data-columns='one'] .entry {
  min-height: max(52px, var(--target-min));
}

:root[data-columns='one'] .foot {
  flex-wrap: nowrap;
  gap: var(--space-2);
}

:root[data-columns='one'] .foot .spacer {
  flex: 1;
}

:root[data-form='phone-portrait'] .foot > :not(.spacer) {
  flex: 1;
}

:root[data-form='phone-portrait'] .foot .spacer {
  display: none;
}
</style>
