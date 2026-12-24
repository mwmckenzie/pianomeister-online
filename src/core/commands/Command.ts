import type { Binding } from './Binding'
import type { CommandScope } from './CommandScope'

/** One keyboard command (brief decision 80): what it is, its default keys and where they work. */
export interface Command {
  readonly id: string
  readonly label: string
  /** One line for the cheat sheet. */
  readonly description: string
  /** One or two default bindings. A default gives way to a user's own binding (decision 88). */
  readonly keys: readonly Binding[]
  readonly scope: CommandScope
  /** Listed but not rebindable (Esc closes dialogs; it's reserved). */
  readonly fixed?: boolean
}
