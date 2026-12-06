import { shallowRef } from 'vue'

/** Which docked panel is open (DockedPanel): one at a time at the player's right edge. */
export const dockedPanelOwner = shallowRef<symbol | null>(null)
