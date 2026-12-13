import { shallowRef } from 'vue'

/** Chrome's install prompt event (not in TypeScript's DOM types). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>
}

/**
 * Chrome's install prompt, kept from the moment it's offered (brief decision 140): it fires once,
 * early, before Home may be showing, so it's caught from the start (`main.ts`) and kept here
 * for Home's install card. Gone once used or installed.
 */
const offered = shallowRef<BeforeInstallPromptEvent | null>(null)
/** Installed during this visit (appinstalled): the card goes. */
const installed = shallowRef(false)

export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Our own card offers it, on a phone only; not Chrome's bar.
    event.preventDefault()
    offered.value = event as BeforeInstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    offered.value = null
    installed.value = true
  })
}

/** Whether the page runs installed: display-mode standalone, or iOS's home-screen app. */
export function runsStandalone(): boolean {
  const ios = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return ios || installed.value || window.matchMedia('(display-mode: standalone)').matches
}

/** Safari on an iPhone (not Chrome, Firefox or Edge there, whose menus differ). */
export function onIosSafari(): boolean {
  const ua = navigator.userAgent
  return /iPhone|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
}

export function useInstallPrompt() {
  return {
    offered,
    installed,
    /** Shows Chrome's prompt; true if the app was installed. */
    async prompt(): Promise<boolean> {
      const event = offered.value
      if (event === null) return false
      offered.value = null
      await event.prompt()
      const { outcome } = await event.userChoice
      if (outcome === 'accepted') installed.value = true
      return outcome === 'accepted'
    },
  }
}
