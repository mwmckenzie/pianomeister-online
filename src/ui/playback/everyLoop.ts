const STORAGE_KEY = 'pianomeister.everyLoop'

/**
 * The developer switch on the debug page (milestone 18): takes keep the input of every loop, also
 * below the minimum, to tune the thresholds on real playing. Off by default, this browser's only.
 */
export const everyLoop = {
  get on(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'on'
    } catch {
      return false
    }
  },
  set on(value: boolean) {
    if (value) localStorage.setItem(STORAGE_KEY, 'on')
    else localStorage.removeItem(STORAGE_KEY)
  },
}
