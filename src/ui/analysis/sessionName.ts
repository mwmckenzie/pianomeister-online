const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const DAY_TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/** A session by its date: "19 Dec", with the time where another of them was that day. */
export function sessionName(at: number, sessions: readonly { readonly at: number }[]): string {
  const day = DAY.format(at)
  const sameDay = sessions.filter((s) => DAY.format(s.at) === day)
  return sameDay.length > 1 ? DAY_TIME.format(at) : day
}
