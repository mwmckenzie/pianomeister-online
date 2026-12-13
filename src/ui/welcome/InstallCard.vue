<script setup lang="ts">
import { computed } from 'vue'

import { installOfferFor } from '@/core/layout/installOfferFor'

import AppButton from '../components/AppButton.vue'
import AppIcon from '../components/AppIcon.vue'
import IconButton from '../components/IconButton.vue'
import { useFormFactor } from '../layout/useFormFactor'
import { useUiStateStore } from '../stores/uiStateStore'
import { onIosSafari, runsStandalone, useInstallPrompt } from './installPrompt'

/**
 * Home's install card (milestone 13, round 7; brief decision 140): the app is designed for its
 * installed form, so on a phone in a browser tab Home offers it, once. Chrome's own prompt on
 * Android; Safari's way on an iPhone. × dismisses it for good.
 */
const form = useFormFactor()
const ui = useUiStateStore()
const install = useInstallPrompt()
const standalone = runsStandalone()
const iosSafari = onIosSafari()

const offer = computed(() =>
  installOfferFor({
    form: form.value,
    standalone: standalone || install.installed.value,
    canPrompt: install.offered.value !== null,
    iosSafari,
    dismissed: ui.installDismissed,
  }),
)

async function installNow(): Promise<void> {
  await install.prompt()
}
</script>

<template>
  <section
    v-if="offer !== null"
    class="card"
    aria-labelledby="install-heading"
    data-testid="install-card"
  >
    <header class="head">
      <h2 id="install-heading" class="section-caps">Full screen</h2>
      <IconButton
        icon="close"
        label="Don’t show again"
        size="sm"
        data-testid="install-dismiss"
        @click="ui.installDismissed = true"
      />
    </header>
    <template v-if="offer === 'prompt'">
      <p class="text">Install PianoMeister for full screen.</p>
      <AppButton variant="primary" data-testid="install-now" @click="installNow">Install</AppButton>
    </template>
    <p v-else class="text" data-testid="install-ios">
      To install: <AppIcon name="share" :size="16" class="share" /> Share, then Add to Home Screen.
    </p>
  </section>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 18px 0;
}

.head {
  display: flex;
  align-self: stretch;
  align-items: center;
  justify-content: space-between;
}

.head .section-caps {
  margin: 0;
}

.text {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.share {
  display: inline-block;
  vertical-align: -3px;
  color: var(--text-1);
}
</style>
