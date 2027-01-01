import { createRouter, createWebHashHistory, START_LOCATION } from 'vue-router'

import { useSettingsStore } from '../stores/settingsStore'
import EmptyRoute from '../views/EmptyRoute.vue'
import PlayerView from '../views/PlayerView.vue'

/**
 * Opened at the site root (no hash: a bookmark, the home-screen icon), the app starts on the
 * "Start on" page (m7-7 decision 1). An explicit `#/` link — or a reload of the player — stays on
 * the player.
 */
const openedAtRoot = window.location.hash === '' || window.location.hash === '#'

// Hash history: GitHub Pages can't rewrite deep links to index.html.
const history = createWebHashHistory(import.meta.env.BASE_URL)

export const router = createRouter({
  history,
  routes: [
    {
      // The player stays mounted under Welcome: its scene is Welcome's backdrop, loaded and
      // paused where you left off, so Resume is instant (m7-7 decision 12).
      path: '/',
      component: PlayerView,
      children: [
        { path: '', name: 'player', component: EmptyRoute },
        // Lazy: Welcome's cards and charts aren't needed to play.
        { path: 'welcome', name: 'welcome', component: () => import('../views/WelcomeView.vue') },
        // The loop editor keeps the player playing underneath (brief decision 106).
        { path: 'editor', name: 'editor', component: () => import('../views/LoopEditorView.vue') },
        // A time through from the analysis page, in place of the song (milestone 20).
        { path: 'listen/:songId/:takeId/:pass/:bar', name: 'listen', component: EmptyRoute },
        // The benchmark (milestone 11) runs the real player.
        { path: 'bench', name: 'bench', component: () => import('../views/BenchView.vue') },
      ],
    },
    // Lazy: the library UI isn't needed to play.
    { path: '/library', name: 'library', component: () => import('../views/LibraryView.vue') },
    // Lazy: reached from a song's details in the library.
    {
      path: '/hands/:songId',
      name: 'hands',
      component: () => import('../views/ReviewHandsView.vue'),
    },
    {
      path: '/bookmarks',
      name: 'bookmarks',
      component: () => import('../views/BookmarkManagerView.vue'),
    },
    {
      path: '/playlists',
      name: 'playlists',
      component: () => import('../views/PlaylistsView.vue'),
    },
    { path: '/stats', name: 'stats', component: () => import('../views/StatsView.vue') },
    // The practice analysis (milestone 18): from the song's details, Stats and the player's menu.
    {
      path: '/analysis/:songId',
      name: 'analysis',
      component: () => import('../views/AnalysisView.vue'),
    },
    // Developer tool, deliberately not linked from the player. Lazy so it stays out of the main bundle.
    { path: '/debug', name: 'debug', component: () => import('../views/DebugView.vue') },
  ],
})

router.beforeEach((to, from) => {
  if (from !== START_LOCATION || to.name !== 'player' || !openedAtRoot) return true
  return useSettingsStore().settings.appearance.startOn === 'welcome' ? { name: 'welcome' } : true
})

// The router follows the address only once its first page is up, and then puts that page's address
// back: an address typed, or Back or Forward, while that page was still loading was ignored
// (issue #82). Until then it's followed here. `replace`, as the browser has already moved.
const stopFollowing = history.listen((to) => void router.replace(to))
void router.isReady().then(stopFollowing, stopFollowing)
