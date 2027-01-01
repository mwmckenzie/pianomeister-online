/** "1 time through", "12 measured times through"; without a loop they are phrases. */
export function timesThrough(count: number, phrases: boolean, kind: '' | 'measured' = ''): string {
  const one = count === 1
  const word = phrases ? (one ? 'phrase' : 'phrases') : one ? 'time through' : 'times through'
  return `${count} ${kind === '' ? '' : `${kind} `}${word}`
}
