import type { LookOverrides } from './LookOverrides'

/**
 * A backup's built-in look overrides beside this device's (milestone 11.6, the colour sets'
 * rule of decision 129): a built-in's overrides come along only when that built-in isn't
 * changed here; this device's stay as they are.
 */
export function mergeLookOverrides(local: LookOverrides, incoming: LookOverrides): LookOverrides {
  const changedHere = (id: string) => Object.keys(local[id] ?? {}).length > 0
  return {
    ...Object.fromEntries(Object.entries(incoming).filter(([id]) => !changedHere(id))),
    ...Object.fromEntries(Object.entries(local).filter(([id]) => changedHere(id))),
  }
}
