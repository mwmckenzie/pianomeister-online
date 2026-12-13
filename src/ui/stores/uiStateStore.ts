import { defineStore } from 'pinia'
import { ref, watch } from 'vue'

import type { NoteColourSetId } from '@/core/settings/NoteColourSetId'
import type { SidebarTabId } from '@/core/settings/SettingHome'

const STORAGE_KEY = 'pianomeister.ui'

interface UiState {
  sidebarOpen: boolean
  /** The playfield sidebar's open tab (milestone 11.6). */
  sidebarTab: SidebarTabId
  /** The playfield sidebar's open section (one at a time), or none. */
  sidebarSection: string | null
  /** The overview strip under the timeline (brief decision 105). */
  overviewOpen: boolean
  /** The loop editor's hand visibility toggles (view only, brief decision 106). */
  editorHands: { right: boolean; left: boolean }
  /** A phone held upright shows all 88 keys instead of the song's octaves (milestone 13, rule 8). */
  full88: boolean
  /** Home's install card was dismissed: it never shows again (milestone 13, round 7). */
  installDismissed: boolean
}

const DEFAULTS: UiState = {
  sidebarOpen: false,
  sidebarTab: 'look',
  sidebarSection: null,
  overviewOpen: false,
  editorHands: { right: true, left: true },
  full88: false,
  installDismissed: false,
}

function readHands(raw: unknown): UiState['editorHands'] {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULTS.editorHands }
  const r = raw as Partial<Record<'right' | 'left', unknown>>
  return {
    right: typeof r.right === 'boolean' ? r.right : true,
    left: typeof r.left === 'boolean' ? r.left : true,
  }
}

/** The open section; state stored before the one-open accordion kept a list: its first. */
function readSection(section: unknown, oldList: unknown): string | null {
  if (typeof section === 'string') return section
  if (section === null) return null
  if (Array.isArray(oldList)) return oldList.find((s): s is string => typeof s === 'string') ?? null
  return DEFAULTS.sidebarSection
}

function readTab(tab: unknown): SidebarTabId {
  return tab === 'stage' || tab === 'look' || tab === 'device' ? tab : DEFAULTS.sidebarTab
}

function read(): UiState {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return { ...DEFAULTS }
    const r = raw as Partial<Record<keyof UiState | 'sidebarSections', unknown>>
    return {
      sidebarOpen: typeof r.sidebarOpen === 'boolean' ? r.sidebarOpen : DEFAULTS.sidebarOpen,
      sidebarTab: readTab(r.sidebarTab),
      sidebarSection: readSection(r.sidebarSection, r.sidebarSections),
      overviewOpen: typeof r.overviewOpen === 'boolean' ? r.overviewOpen : DEFAULTS.overviewOpen,
      editorHands: readHands(r.editorHands),
      full88: typeof r.full88 === 'boolean' ? r.full88 : DEFAULTS.full88,
      installDismissed:
        typeof r.installDismissed === 'boolean' ? r.installDismissed : DEFAULTS.installDismissed,
    }
  } catch {
    return { ...DEFAULTS }
  }
}

/**
 * UI state that should survive a reload but isn't a setting (no reset, decision 63): whether
 * the playfield sidebar is open and which of its sections is expanded, and whether the
 * overview strip is open, and which hands the loop editor shows.
 */
export const useUiStateStore = defineStore('uiState', () => {
  const initial = read()
  const sidebarOpen = ref(initial.sidebarOpen)
  const sidebarTab = ref<SidebarTabId>(initial.sidebarTab)
  const sidebarSection = ref<string | null>(initial.sidebarSection)
  const overviewOpen = ref(initial.overviewOpen)
  const editorHands = ref(initial.editorHands)
  const full88 = ref(initial.full88)
  const installDismissed = ref(initial.installDismissed)

  watch(
    [sidebarOpen, sidebarTab, sidebarSection, overviewOpen, editorHands, full88, installDismissed],
    () => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            sidebarOpen: sidebarOpen.value,
            sidebarTab: sidebarTab.value,
            sidebarSection: sidebarSection.value,
            overviewOpen: overviewOpen.value,
            editorHands: editorHands.value,
            full88: full88.value,
            installDismissed: installDismissed.value,
          }),
        )
      } catch {
        // Storage blocked: the state still applies for this session.
      }
    },
    { deep: true },
  )

  /** The keyboard shortcuts cheat sheet (decision 89); not kept across reloads. */
  const shortcutsOpen = ref(false)
  /** A settings tab to open when the player next can (e.g. "Change shortcuts…" elsewhere). */
  const settingsTabRequest = ref<string | null>(null)
  /** A section of the requested tab to scroll to (the Device tab's "Motion settings…"). */
  const settingsSectionRequest = ref<string | null>(null)
  /** Settings' phone profile row asks the Profiles tab to rename or delete the active profile. */
  const profileAction = ref<'rename' | 'delete' | null>(null)
  /** The colour set to edit when Settings opens on Appearance ("Edit colours…"). */
  const colourSetRequest = ref<NoteColourSetId | null>(null)
  /**
   * Unsaved work open now (a bookmark draft, …), by name: Home on a new session waits for the
   * next one instead of interrupting it (milestone 9.2 D).
   */
  const unsavedWork = ref<ReadonlySet<string>>(new Set())
  function setUnsaved(name: string, on: boolean): void {
    const next = new Set(unsavedWork.value)
    if (on) next.add(name)
    else next.delete(name)
    unsavedWork.value = next
  }
  /** Bumped to close plain menus, dialogs and the settings window (before Home opens). */
  const closeOverlays = ref(0)
  /**
   * Full pages open now (`AppPage`: Settings, the song picker, the shortcuts sheet), by name.
   * The player freezes its scene under them, as under the loop editor (milestone 11 Phase 1d).
   */
  const openPages = ref<ReadonlySet<string>>(new Set())
  function setPageOpen(name: string, on: boolean): void {
    if (openPages.value.has(name) === on) return
    const next = new Set(openPages.value)
    if (on) next.add(name)
    else next.delete(name)
    openPages.value = next
  }

  return {
    sidebarOpen,
    sidebarTab,
    sidebarSection,
    overviewOpen,
    editorHands,
    full88,
    installDismissed,
    shortcutsOpen,
    settingsTabRequest,
    settingsSectionRequest,
    profileAction,
    colourSetRequest,
    unsavedWork,
    setUnsaved,
    closeOverlays,
    openPages,
    setPageOpen,
  }
})
