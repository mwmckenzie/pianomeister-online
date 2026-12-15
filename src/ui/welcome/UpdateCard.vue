<script setup lang="ts">
import AppButton from '../components/AppButton.vue'
import { useOfflineStore } from '../stores/offlineStore'

/**
 * Home's update card (milestone 16): a new version is installed and waits. Reload switches to it
 * now; without it, it starts the next time the app opens. Never a reload on its own, and never
 * on the player (brief decision 131).
 */
const offline = useOfflineStore()
</script>

<template>
  <section
    v-if="offline.updateReady"
    class="card"
    aria-labelledby="update-heading"
    data-testid="update-card"
  >
    <h2 id="update-heading" class="section-caps">Update ready</h2>
    <p class="text">A new version is ready. Reload now, or it starts next time.</p>
    <AppButton data-testid="update-reload" @click="offline.reload()">Reload</AppButton>
  </section>
</template>

<style scoped>
/* As the install card (milestone 13): heading, one line, its button. */
.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 18px 0;
}

.section-caps {
  margin: 0;
}

.text {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}
</style>
