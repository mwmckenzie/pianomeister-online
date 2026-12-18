<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { greeting } from '@/core/insights/greeting'
import { pickHighlights } from '@/core/insights/pickHighlights'
import { pickSuggestions } from '@/core/insights/pickSuggestions'
import { oneColumn } from '@/core/layout/formFactorOf'

import { pageListCommand } from '../input/pageListCommand'
import { usePracticeStore } from '../stores/practiceStore'
import { useBookmarkStore } from '../stores/bookmarkStore'
import { useLibraryStore } from '../stores/libraryStore'
import { useProfileStore } from '../stores/profileStore'
import { useSettingsStore } from '../stores/settingsStore'
import { usePracticeDays } from '../stats/usePracticeDays'
import CalendarCard from '../welcome/CalendarCard.vue'
import ListenCard from '../welcome/ListenCard.vue'
import HighlightRotator from '../welcome/HighlightRotator.vue'
import { useFormFactor } from '../layout/useFormFactor'
import ProfileChip from '../welcome/ProfileChip.vue'
import ResumeCard from '../welcome/ResumeCard.vue'
import InstallCard from '../welcome/InstallCard.vue'
import UpdateCard from '../welcome/UpdateCard.vue'
import SuggestionChips from '../welcome/SuggestionChips.vue'
import WeekCard from '../welcome/WeekCard.vue'

/**
 * The Welcome screen (docs/design/m7-7/source/QGWelcomeA, m7-7 decisions 5–13), shown over the
 * player's paused scene: the greeting, "Pick up where you left off", this week, the last 12
 * weeks, a rotating highlight and "Maybe next". Enter resumes ("Open the selection").
 */
const profiles = useProfileStore()
const library = useLibraryStore()
const bookmarks = useBookmarkStore()
const settings = useSettingsStore()
const practice = usePracticeStore()
const { stats, weekStart } = usePracticeDays()
const resumeCard = useTemplateRef<InstanceType<typeof ResumeCard>>('resumeCard')

const hello = computed(() => greeting(new Date(stats.now).getHours(), profiles.active.name))
const date = computed(() =>
  new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(
    stats.now,
  ),
)
const songTitle = (songId: string) =>
  library.entries.find((e) => e.songId === songId)?.title ?? 'A removed song'
// None until the library has loaded: before that every song would read "A removed song".
const highlights = computed(() =>
  !library.loaded
    ? []
    : pickHighlights({
        records: stats.records,
        bookmarks: bookmarks.bookmarks,
        songTitle,
        now: stats.now,
        weekStart,
        gapMs: stats.gapMs,
      }),
)
const suggestions = computed(() =>
  pickSuggestions({
    records: stats.records,
    bookmarks: bookmarks.bookmarks,
    songs: library.entries,
    now: stats.now,
    // The song loaded behind Welcome is the resume card's: not a suggestion too.
    exceptSongId: practice.songId ?? undefined,
  }),
)

function onKeyDown(event: KeyboardEvent): void {
  if (pageListCommand(event, settings.bindings) !== 'listOpen') return
  event.preventDefault()
  resumeCard.value?.resume()
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  void bookmarks.refresh()
  if (!library.loaded) void library.refresh()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))

/*
 * A phone (milestone 13, board phone-home): one scrolling column, ☰ (the player's) at the top
 * left and the profile chip at the top right; the twelve-week calendar and the highlight stay
 * on the larger screens.
 */
const form = useFormFactor()
/** One column (rule 7): phones and, from round 8, tablets upright. */
const phone = computed(() => oneColumn(form.value))
</script>

<template>
  <div :key="profiles.activeId" class="welcome" data-testid="welcome">
    <section class="greeting">
      <p class="date" data-testid="welcome-date">{{ date }}</p>
      <h1 class="hello" data-testid="greeting">
        {{ hello.text
        }}<template v-if="hello.name"
          >, <span class="name">{{ hello.name }}</span></template
        >
      </h1>
    </section>
    <div class="profile">
      <ProfileChip />
    </div>
    <InstallCard v-if="phone" />
    <div class="resume">
      <ResumeCard ref="resumeCard" />
    </div>
    <div class="cards">
      <UpdateCard class="update" />
      <InstallCard v-if="!phone" class="install" />
      <WeekCard />
      <CalendarCard v-if="!phone" />
      <ListenCard />
    </div>
    <!-- Stacked, not placed apart: chips on two lines no longer reach the highlight (m18). -->
    <div class="bottom">
      <HighlightRotator v-if="!phone" :highlights="highlights" />
      <SuggestionChips :suggestions="suggestions" :now="stats.now" />
    </div>
  </div>
</template>

<style scoped>
/*
 * Positions and sizes from QGWelcomeA (1280 × 720), aligned to the page frame since milestone
 * 11 Phase 1e: the left column starts at a page's content edge (clear of the icon menu), the
 * right one ends at it, the profile chip sits where a page's × is. No cards: the right column
 * is parted from the scene by a divider, its sections by dividers.
 */
.welcome {
  --welcome-left: max(96px, var(--page-frame-x) + 22px);
  --welcome-right: calc(var(--page-frame-x) + 22px);

  position: absolute;
  inset: 0;
  overflow: hidden;
  color: var(--text-1);
  pointer-events: none;
}

.welcome > * {
  position: absolute;
  pointer-events: auto;
}

.greeting {
  top: 70px;
  left: var(--welcome-left);
  text-shadow: 0 1px 10px rgb(0 0 0 / 85%);
}

.date {
  margin: 0;
  color: var(--text-2);
  font-size: 15px;
}

.hello {
  margin: 4px 0 0;
  font-size: 46px;
  font-weight: 300;
  letter-spacing: -0.01em;
}

.name {
  color: var(--secondary);
}

.profile {
  top: calc(var(--page-frame-y) + 18px);
  right: var(--welcome-right);
}

.resume {
  top: 200px;
  left: var(--welcome-left);
}

.cards {
  top: 100px;
  right: var(--welcome-right);
  bottom: var(--page-frame-y);
  display: flex;
  flex-direction: column;
  padding-left: 24px;
  box-shadow: inset 1px 0 0 var(--divider);
}

/* On a tablet the install card heads the right column, as wide as its cards (round 8). */
.cards > .install,
.cards > .update {
  width: 300px;
}

.cards > :deep(* + *) {
  border-top: 1px solid var(--divider);
}

.bottom {
  right: calc(var(--welcome-right) + 300px + 48px);
  bottom: 48px;
  left: var(--welcome-left);
  display: flex;
  flex-direction: column;
  gap: 24px;
}

:root[data-columns='one'] .welcome {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 72px 16px 24px;
  overflow-y: auto;
}

:root[data-columns='one'] .welcome > * {
  position: static;
}

:root[data-columns='one'] .welcome > .profile {
  position: absolute;
  top: 12px;
  right: 16px;
}

:root[data-columns='one'] .hello {
  font-size: 34px;
}

:root[data-columns='one'] .cards {
  padding-left: 0;
  box-shadow: none;
}

/* A tablet upright keeps the desktop's icon column at the left: the column starts clear of it. */
:root[data-form='tablet-portrait'] .welcome {
  padding-right: calc(32px + var(--safe-right));
  padding-left: calc(96px + var(--safe-left));
}
</style>
