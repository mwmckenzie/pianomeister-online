const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

/** "31 Dec 15:06". */
export function dayTime(at: number): string {
  return `${DAY.format(at)} ${TIME.format(at)}`
}
