import type { FormFactor } from './FormFactor'
import type { InstallOffer } from './InstallOffer'

/** What the page knows about where it runs. */
export interface InstallContext {
  readonly form: FormFactor
  /** Installed already: display-mode standalone, or iOS's navigator.standalone. */
  readonly standalone: boolean
  /** Chrome has offered its install prompt (a beforeinstallprompt kept for later). */
  readonly canPrompt: boolean
  /** Safari on an iPhone, where installing is Share → Add to Home Screen. */
  readonly iosSafari: boolean
  /** The card was dismissed once: never again (UI state). */
  readonly dismissed: boolean
}

/**
 * Home's install card (milestone 13, round 7; brief decision 140): the app is designed for its
 * installed form, so a phone in a browser tab is offered it once. Never on a tablet or the
 * desktop, never once installed or dismissed; Chrome's prompt where it's been offered, else
 * Safari's way on an iPhone.
 */
export function installOfferFor(c: InstallContext): InstallOffer {
  if (c.standalone || c.dismissed) return null
  if (c.form !== 'phone-portrait' && c.form !== 'phone-landscape') return null
  if (c.canPrompt) return 'prompt'
  return c.iosSafari ? 'ios' : null
}
