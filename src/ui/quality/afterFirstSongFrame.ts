/** Runs `then` once the page's first frame with a song is drawn (the 'pm-first-frame' mark). */
export function afterFirstSongFrame(then: () => void): void {
  if (performance.getEntriesByName('pm-first-frame').length > 0) {
    then()
    return
  }
  const observer = new PerformanceObserver((list) => {
    if (list.getEntriesByName('pm-first-frame').length === 0) return
    observer.disconnect()
    then()
  })
  observer.observe({ type: 'mark' })
}
