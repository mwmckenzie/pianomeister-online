<script setup lang="ts">
import DrawerRow from './DrawerRow.vue'
import PhoneDrawer from './PhoneDrawer.vue'
import type { AppDrawerItem } from './AppDrawerItem'

/**
 * The phone's app drawer (milestone 13, decision 3; board phone-land-menu): the desktop app
 * menu from the left edge, every item named. It keeps playing; picking an item closes it.
 */
defineProps<{
  readonly profileName: string
  readonly playfieldOpen: boolean
  /** The song has an analysis to open (`useHasAnalysis`); without one, no entry. */
  readonly hasAnalysis: boolean
}>()
const emit = defineEmits<{ go: [item: AppDrawerItem] }>()
const open = defineModel<boolean>('open', { required: true })

function go(item: AppDrawerItem): void {
  open.value = false
  emit('go', item)
}
</script>

<template>
  <PhoneDrawer
    v-model:open="open"
    side="left"
    title="Menu · keeps playing"
    icon="list"
    close-label="Close menu"
    data-testid="app-drawer"
  >
    <DrawerRow icon="home" label="Home" data-testid="drawer-home" @click="go('home')" />
    <DrawerRow icon="song" label="Change song" data-testid="drawer-picker" @click="go('picker')" />
    <DrawerRow icon="library" label="Library" data-testid="drawer-library" @click="go('library')" />
    <DrawerRow
      icon="bookmark"
      label="Bookmarks"
      data-testid="drawer-bookmarks"
      @click="go('bookmarks')"
    />
    <DrawerRow
      icon="playlist"
      label="Playlists"
      data-testid="drawer-playlists"
      @click="go('playlists')"
    />
    <DrawerRow icon="stats" label="Stats" data-testid="drawer-stats" @click="go('stats')" />
    <DrawerRow
      v-if="hasAnalysis"
      icon="analysis"
      label="Practice analysis"
      data-testid="drawer-analysis"
      @click="go('analysis')"
    />
    <DrawerRow
      icon="sliders"
      label="Playfield"
      :on="playfieldOpen"
      data-testid="drawer-playfield"
      @click="go('playfield')"
    />
    <DrawerRow
      icon="settings"
      label="Settings"
      data-testid="drawer-settings"
      @click="go('settings')"
    />
    <DrawerRow
      icon="person"
      :label="`${profileName} · switch`"
      data-testid="drawer-profile"
      @click="go('profile')"
    />
  </PhoneDrawer>
</template>
