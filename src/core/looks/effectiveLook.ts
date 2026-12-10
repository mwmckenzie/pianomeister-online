import type { Look } from './Look'
import type { LookOverrides } from './LookOverrides'

/**
 * A look as it's used: a built-in with its overrides on top (milestone 11.6, "Set for all
 * looks"); any other look as it is. Pickers, playlists and exports see this; the benchmark keeps
 * the original built-ins.
 */
export function effectiveLook(look: Look, overrides: LookOverrides = {}): Look {
  const own = look.builtIn ? overrides[look.id] : undefined
  if (own === undefined || Object.keys(own).length === 0) return look
  return { ...look, values: { ...look.values, ...own } }
}

/** True for a built-in with overrides: "⟨Name⟩ · customised" (milestone 11.6). */
export function isCustomised(look: Look, overrides: LookOverrides = {}): boolean {
  const own = look.builtIn ? overrides[look.id] : undefined
  return own !== undefined && Object.keys(own).length > 0
}
