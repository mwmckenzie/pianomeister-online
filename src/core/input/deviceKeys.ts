interface Port {
  readonly manufacturer: string | null
  readonly name: string | null
}

/**
 * A key per device that survives a replug and a restart: manufacturer and name, since the port
 * id changes. Identical devices get a suffix in the order they're listed ("#2").
 */
export function deviceKeys(ports: readonly Port[]): string[] {
  const seen = new Map<string, number>()
  return ports.map((port) => {
    const base = `${(port.manufacturer ?? '').trim()}|${(port.name ?? '').trim()}`
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1 ? base : `${base}#${count}`
  })
}
