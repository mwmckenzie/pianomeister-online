import type { RouteLocationRaw, Router } from 'vue-router'

/**
 * A page's × and Esc (milestone 11 Phase 1e): back to where you came from, e.g. Stats opened
 * from Welcome returns to Welcome. Opened straight from a link (no earlier page in the app), it
 * goes to `fallback`, the player by default. The Library's tabs replace each other in history,
 * so they count as one page.
 */
export function goBack(router: Router, fallback: RouteLocationRaw = { name: 'player' }): void {
  if (typeof router.options.history.state.back === 'string') router.back()
  else void router.push(fallback)
}
