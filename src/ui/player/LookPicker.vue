<script setup lang="ts">
import { computed, ref } from 'vue'

import { BUILT_IN_LOOKS } from '@/core/looks/BUILT_IN_LOOKS'
import { isCustomised } from '@/core/looks/effectiveLook'
import type { Look } from '@/core/looks/Look'
import { lookFileName } from '@/core/looks/lookFileName'
import { allLooks, captureLook, isDefaultLook, nextLookName } from '@/core/looks/lookValues'
import { toLookFile } from '@/core/looks/toLookFile'
import { withSavedColours } from '@/core/looks/withSavedColours'

import AppButton from '../components/AppButton.vue'
import { useFormFactor } from '../layout/useFormFactor'
import { useListeningStore } from '../stores/listeningStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useToastStore } from '../stores/toastStore'
import SavedPicker from './SavedPicker.vue'
import { useLooks } from './useLooks'

/**
 * Looks (brief decisions 121 and 135): pick a built-in or saved look — every look setting,
 * never the stage or device cost — with Undo; see "· modified" when the screen differs from it
 * (Revert to ⟨Look⟩ puts it back) and "· customised" for a built-in that "Set for all looks"
 * changed (Reset to original); save, save as new, rename, delete; copy, paste, export and import
 * `.pmlook.json` files. Built-ins can't be changed, only saved as new.
 */
const settings = useSettingsStore()
const toasts = useToastStore()
const listening = useListeningStore()
const { active, modified, apply, importText, importFile, exportLooks } = useLooks()

/**
 * While listening, the playlist's saved look the song shows (milestone 9.5 C): "Update playlist
 * look" saves the panel's changes over it, so they outlast leaving listening.
 */
const playlistLook = computed(() =>
  listening.active && listening.playlistLook !== null
    ? (settings.looks.saved.find((l) => l.id === listening.playlistLook) ?? null)
    : null,
)

/** The select's value when no look is picked. */
const NONE = 'none'
const overrides = computed(() => settings.looks.overrides ?? {})
const customised = computed(
  () => active.value !== null && isCustomised(active.value, overrides.value),
)

const options = computed(() => [
  ...(active.value === null
    ? [
        {
          value: NONE,
          label: isDefaultLook(settings.settings, settings.deviceClass) ? 'Defaults' : 'Custom',
        },
      ]
    : []),
  ...BUILT_IN_LOOKS.map((look) => ({
    value: look.id,
    label: isCustomised(look, overrides.value) ? `${look.name} · customised` : look.name,
  })),
  ...settings.looks.saved.map((look) => ({ value: look.id, label: look.name, group: 'My looks' })),
])
/** After the picked look's name in the select: "· customised", "· modified". */
const suffix = computed(() => [
  ...(customised.value ? ['customised'] : []),
  ...(active.value !== null && modified.value ? ['modified'] : []),
])
const saved = computed(() => (active.value !== null && !active.value.builtIn ? active.value : null))

const naming = ref<'new' | 'rename' | null>(null)
const name = ref('')
const menuOpen = ref(false)
/** On a phone, Save current look… and Copy look move into ⋯ (board phone-land-playfield). */
const form = useFormFactor()
const inMenu = computed(() => form.value === 'phone-landscape' || form.value === 'phone-portrait')
const saveLabel = computed(() =>
  active.value !== null && modified.value ? 'Save as new…' : 'Save current look…',
)
function fromMenu(run: () => void): void {
  menuOpen.value = false
  run()
}
const picker = ref<InstanceType<typeof SavedPicker> | null>(null)

const now = () => new Date().toISOString()

/** What's on screen as a look, with its colour set's colours as they are now. */
function capture(...args: [id: string, name: string, now?: string, createdAt?: string]): Look {
  return withSavedColours(captureLook(settings.settings, ...args), settings.noteColourSets)
}

function updatePlaylistLook(): void {
  const look = playlistLook.value
  if (look === null) return
  const before = settings.looks
  const updated = capture(look.id, look.name, now(), look.createdAt)
  settings.setLooks({ ...before, saved: before.saved.map((l) => (l.id === look.id ? updated : l)) })
  toasts.showUndo(`Updated playlist look "${look.name}"`, () => settings.setLooks(before))
}

/** Saves the current settings over the picked (saved) look. */
function save(): void {
  const look = saved.value
  if (look === null) return
  const updated = capture(look.id, look.name, now(), look.createdAt)
  settings.setLooks({
    ...settings.looks,
    saved: settings.looks.saved.map((l) => (l.id === look.id ? updated : l)),
  })
  toasts.show(`Saved "${look.name}"`)
}

/** Revert to ⟨Look⟩: applies the picked look again (with Undo). */
function revert(): void {
  if (active.value !== null) apply(active.value.id)
}

function startNaming(mode: 'new' | 'rename'): void {
  menuOpen.value = false
  name.value = mode === 'rename' ? (saved.value?.name ?? '') : nextLookName(settings.looks)
  naming.value = mode
}

/** True when another look (built-in or saved) already has this name. */
function nameTaken(candidate: string, except: string | null): boolean {
  const lower = candidate.toLowerCase()
  return allLooks(settings.looks).some(
    (look) => look.id !== except && look.name.toLowerCase() === lower,
  )
}

function submitName(trimmed: string): void {
  if (trimmed === '') return
  const renaming = naming.value === 'rename' ? saved.value : null
  if (nameTaken(trimmed, renaming?.id ?? null)) {
    toasts.show(`There's already a look called "${trimmed}"`, 'error')
    return
  }
  if (renaming !== null) {
    const renamed: Look = { ...renaming, name: trimmed, updatedAt: now() }
    const before = settings.looks
    settings.setLooks({
      ...before,
      saved: before.saved.map((l) => (l.id === renaming.id ? renamed : l)),
    })
    toasts.showUndo(`Renamed to "${trimmed}"`, () => settings.setLooks(before))
  } else {
    const look = capture(crypto.randomUUID(), trimmed)
    settings.setLooks({
      ...settings.looks,
      active: look.id,
      saved: [...settings.looks.saved, look],
    })
    toasts.show(`Saved look "${trimmed}"`)
  }
  naming.value = null
}

/**
 * What's on screen as a look: unchanged, the picked look itself (its id and name); changed (or
 * none picked) a new look "⟨Name⟩ (modified)", so importing it never clashes with the original.
 */
function currentLook(): Look {
  const picked = active.value
  if (picked !== null && !modified.value) return picked
  const label = picked === null ? 'My look' : `${picked.name} (modified)`
  return capture(crypto.randomUUID(), label)
}

async function copy(): Promise<void> {
  const look = currentLook()
  try {
    await navigator.clipboard.writeText(
      JSON.stringify(toLookFile([look], settings.noteColourSets), null, 2),
    )
    toasts.show(`Copied look "${look.name}"`)
  } catch {
    toasts.show("Couldn't copy to the clipboard", 'error')
  }
}

async function paste(): Promise<void> {
  menuOpen.value = false
  let text: string
  try {
    text = await navigator.clipboard.readText()
  } catch {
    toasts.show("Couldn't read the clipboard", 'error')
    return
  }
  if (text.trim() === '') toasts.show('The clipboard has no look', 'error')
  else importText(text)
}

/** Export look: the picked look as saved (a built-in too, with its overrides). */
function exportPicked(): void {
  menuOpen.value = false
  if (active.value !== null) exportLooks([active.value], lookFileName(active.value.name))
}

/** Export current settings: what's on screen, as "⟨Name⟩ (modified)" with a new id. */
function exportCurrent(): void {
  menuOpen.value = false
  const look = currentLook()
  exportLooks([look], lookFileName(look.name))
}

function exportAll(): void {
  menuOpen.value = false
  exportLooks(settings.looks.saved, 'pianomeister-looks.pmlook.json')
}

async function onFiles(files: readonly File[]): Promise<void> {
  for (const file of files) await importFile(file)
}

/** Reset to original: a customised built-in without its overrides (with Undo). */
function resetOriginal(): void {
  menuOpen.value = false
  const look = active.value
  if (look === null || !customised.value) return
  const undo = settings.resetLookToOriginal(look.id)
  toasts.showUndo(`"${look.name}" reset to original`, () => settings.undoSetForAll(undo))
}

function remove(): void {
  menuOpen.value = false
  const look = saved.value
  if (look === null) return
  const before = settings.looks
  settings.setLooks({
    ...before,
    active: null,
    saved: before.saved.filter((l) => l.id !== look.id),
  })
  toasts.showUndo(`Deleted look "${look.name}"`, () => settings.setLooks(before))
}
</script>

<template>
  <SavedPicker
    ref="picker"
    v-model:naming="naming"
    v-model:name="name"
    v-model:menu-open="menuOpen"
    label="Look"
    prefix="look"
    :model-value="active?.id ?? NONE"
    :options="options"
    :suffix="suffix"
    accept=".pmlook.json,.json,application/json"
    @update:model-value="apply"
    @submit-name="submitName"
    @files="onFiles"
  >
    <template #menu>
      <template v-if="inMenu">
        <li>
          <button
            type="button"
            class="item"
            data-testid="look-save-new"
            @click="fromMenu(() => startNaming('new'))"
          >
            {{ saveLabel }}
          </button>
        </li>
        <li>
          <button type="button" class="item" data-testid="look-copy" @click="fromMenu(copy)">
            Copy look
          </button>
        </li>
        <li class="divider" role="separator" />
      </template>
      <li v-if="saved !== null">
        <button type="button" class="item" data-testid="look-rename" @click="startNaming('rename')">
          Rename…
        </button>
      </li>
      <li v-if="customised">
        <button type="button" class="item" data-testid="look-reset-original" @click="resetOriginal">
          Reset to original
        </button>
      </li>
      <li v-if="active !== null">
        <button type="button" class="item" data-testid="look-export" @click="exportPicked">
          Export look
        </button>
      </li>
      <li v-if="modified || active === null">
        <button type="button" class="item" data-testid="look-export-current" @click="exportCurrent">
          Export current settings
        </button>
      </li>
      <li v-if="settings.looks.saved.length > 0">
        <button type="button" class="item" data-testid="look-export-all" @click="exportAll">
          Export all my looks
        </button>
      </li>
      <li class="divider" role="separator" />
      <li>
        <button type="button" class="item" data-testid="look-import" @click="picker?.chooseFile()">
          Import…
        </button>
      </li>
      <li>
        <button type="button" class="item" data-testid="look-paste" @click="paste">
          Paste look
        </button>
      </li>
      <template v-if="saved !== null">
        <li class="divider" role="separator" />
        <li>
          <button type="button" class="item danger" data-testid="look-delete" @click="remove">
            Delete
          </button>
        </li>
      </template>
    </template>
    <template #left>
      <AppButton v-if="saved !== null && modified" size="sm" data-testid="look-save" @click="save">
        Save
      </AppButton>
      <AppButton
        v-if="playlistLook !== null"
        size="sm"
        data-testid="look-update-playlist"
        @click="updatePlaylistLook"
      >
        Update playlist look
      </AppButton>
      <template v-if="!inMenu">
        <AppButton
          size="sm"
          variant="text"
          data-testid="look-save-new"
          @click="startNaming('new')"
        >
          {{ saveLabel }}
        </AppButton>
        <AppButton size="sm" variant="text" data-testid="look-copy" @click="copy">
          Copy look
        </AppButton>
      </template>
    </template>
    <template #right>
      <AppButton
        v-if="active !== null && modified"
        size="sm"
        variant="text"
        icon="reset"
        data-testid="look-revert"
        @click="revert"
      >
        Revert to {{ active.name }}
      </AppButton>
    </template>
  </SavedPicker>
</template>
