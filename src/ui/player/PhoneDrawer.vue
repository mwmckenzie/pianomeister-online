<script setup lang="ts">
import GlassPanel from '../components/GlassPanel.vue'
import type { IconName } from '../components/IconName'
import HudRoundButton from './HudRoundButton.vue'

/**
 * A phone's HUD drawer (milestone 13, decision 3; boards phone-land-menu and phone-land-tools):
 * one desktop icon column opened from its edge as a labelled glass card, its round button in the
 * header's outer corner to close it again. It doesn't pause playback, and taps outside leave it
 * open (the player is still playing under it); its rows close it when they leave the player.
 */
defineProps<{
  readonly side: 'left' | 'right'
  readonly title: string
  readonly icon: IconName
  readonly closeLabel: string
}>()
const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <Transition :name="`drawer-${side}`">
    <GlassPanel v-if="open" as="aside" class="phone-drawer" :class="side" :aria-label="title">
      <header class="head">
        <h2 class="title">{{ title }}</h2>
        <HudRoundButton
          :icon="icon"
          :label="closeLabel"
          :expanded="true"
          class="close"
          data-testid="drawer-close"
          @click="open = false"
        />
      </header>
      <div class="rows">
        <slot />
      </div>
    </GlassPanel>
  </Transition>
</template>

<style scoped>
.phone-drawer {
  position: fixed;
  z-index: 3;
  /* 4 px from the edges, the header the round button's height: seven 44 px rows fit a 360 px
     phone exactly (the tools); more scroll (the app drawer's nine). */
  top: 4px;
  bottom: 4px;
  display: flex;
  width: min(280px, 46vw);
  flex-direction: column;
  padding: 0 6px;
}

.phone-drawer.left {
  left: 4px;
}

.phone-drawer.right {
  right: 4px;
}

.head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding-left: 10px;
}

.right .head {
  padding-right: 0;
}

.title {
  margin: 0;
  overflow: hidden;
  color: var(--text-3);
  font-size: var(--text-md);
  font-weight: var(--weight-regular);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* The rows scroll if the viewport is too short for them all (a 360 px phone with 9 rows). */
.rows {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.drawer-left-enter-active,
.drawer-left-leave-active,
.drawer-right-enter-active,
.drawer-right-leave-active {
  transition:
    transform var(--dur-slow) var(--ease-out),
    opacity var(--dur-slow) var(--ease-out);
}

.drawer-left-enter-from,
.drawer-left-leave-to {
  opacity: 0;
  transform: translateX(calc(var(--move) * -24px));
}

.drawer-right-enter-from,
.drawer-right-leave-to {
  opacity: 0;
  transform: translateX(calc(var(--move) * 24px));
}
</style>
