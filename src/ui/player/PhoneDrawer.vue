<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

import GlassPanel from '../components/GlassPanel.vue'
import type { IconName } from '../components/IconName'
import HudRoundButton from './HudRoundButton.vue'

/**
 * A phone's HUD drawer (milestone 13, decision 3; boards phone-land-menu and phone-land-tools):
 * one desktop icon column opened from its edge as a labelled glass card, its round button in the
 * header's outer corner to close it again. It doesn't pause playback. A tap outside it closes it
 * (round 4) and still does what it does there; its rows close it when they leave the player.
 */
defineProps<{
  readonly side: 'left' | 'right'
  readonly title: string
  readonly icon: IconName
  readonly closeLabel: string
}>()
const open = defineModel<boolean>('open', { required: true })

/*
 * Rows stay 44 px, so on a short phone the drawer scrolls (round 3); while more rows sit below,
 * its bottom edge fades out to say so.
 */
const rows = ref<HTMLElement | null>(null)
const more = ref(false)
function measure(): void {
  const el = rows.value
  more.value = el !== null && el.scrollHeight - el.scrollTop - el.clientHeight > 1
}
const observer = new ResizeObserver(measure)
watch(rows, (el, before) => {
  if (before) observer.unobserve(before)
  if (el) observer.observe(el)
  measure()
})
/** A press outside the drawer closes it; not on a round button, which toggles it itself. */
function onPressOutside(event: PointerEvent): void {
  const target = event.target
  if (!(target instanceof Element)) return
  if (target.closest('[data-drawer-toggle]') !== null) return
  if (rows.value?.closest('.phone-drawer')?.contains(target) === true) return
  open.value = false
}
watch(
  open,
  (isOpen) => {
    if (isOpen) document.addEventListener('pointerdown', onPressOutside, true)
    else document.removeEventListener('pointerdown', onPressOutside, true)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  observer.disconnect()
  document.removeEventListener('pointerdown', onPressOutside, true)
})
</script>

<template>
  <Transition :name="`drawer-${side}`">
    <GlassPanel v-if="open" as="aside" class="phone-drawer" :class="`edge-${side}`" :aria-label="title">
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
      <div
        ref="rows"
        class="rows"
        :class="{ more }"
        :data-more="more ? 'yes' : 'no'"
        data-testid="drawer-rows"
        @scroll.passive="measure"
      >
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
  top: calc(4px + var(--safe-top));
  bottom: calc(4px + var(--safe-bottom));
  display: flex;
  width: min(280px, 46vw);
  flex-direction: column;
  padding: 0 6px;
}

/* edge-, not left/right: the player's HUD columns are .left and .right, and its rules would match. */
.phone-drawer.edge-left {
  left: calc(4px + var(--safe-left));
}

.phone-drawer.edge-right {
  right: calc(4px + var(--safe-right));
}

.head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding-left: 10px;
}

.edge-right .head {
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

.rows.more {
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), transparent);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), transparent);
}

/* Upright, the drawer takes most of the width (46 % of 360 px is too narrow for its names). */
:root[data-form='phone-portrait'] .phone-drawer {
  bottom: auto;
  width: min(300px, calc(100vw - 48px));
  max-height: calc(100% - 8px);
}

/* Upright, only as tall as its rows (round 4), scrolling if they don't fit. */
:root[data-form='phone-portrait'] .rows {
  flex: 0 1 auto;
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
