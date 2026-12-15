import { createApp } from 'vue'
import { createPinia } from 'pinia'

import './ui/theme/fonts.css'
import './ui/theme/tokens.css'
import './ui/theme/base.css'

import { probe } from './core/probe/probe'
import App from './ui/App.vue'
import { sampleOptions } from './ui/playback/sampleOptions'
import { sharedSession } from './ui/playback/sharedSession'
import { router } from './ui/router/router'
import { watchInstallPrompt } from './ui/welcome/installPrompt'

// ?stats=1 (milestone 15): the task probe on from the start, read with pianomeisterProbe.take().
if (sampleOptions().countStarts) {
  probe.enable(true)
  Object.assign(window, { pianomeisterProbe: { take: () => probe.take() } })
}

// Before the app mounts: Chrome offers its install prompt once, early.
watchInstallPrompt()

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

// The piano's first pass from the start (milestone 14, brief decision 141): it is ready right
// after the song opens, which costs the song itself 0.05–0.2 s but makes it playable sooner.
// The second pass waits for a song to open.
sharedSession()
