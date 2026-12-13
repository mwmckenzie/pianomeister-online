import { describe, expect, it } from 'vitest'

import { installOfferFor, type InstallContext } from './installOfferFor'

const TAB: InstallContext = {
  form: 'phone-portrait',
  standalone: false,
  canPrompt: false,
  iosSafari: false,
  dismissed: false,
}

describe('installOfferFor', () => {
  it("offers Chrome's prompt on a phone in a tab, either way round", () => {
    expect(installOfferFor({ ...TAB, canPrompt: true })).toBe('prompt')
    expect(installOfferFor({ ...TAB, form: 'phone-landscape', canPrompt: true })).toBe('prompt')
  })

  it("offers Safari's way on an iPhone", () => {
    expect(installOfferFor({ ...TAB, iosSafari: true })).toBe('ios')
  })

  it('offers nothing where Chrome has no prompt and it isn’t Safari', () => {
    expect(installOfferFor(TAB)).toBeNull()
  })

  it('offers nothing once installed or dismissed', () => {
    expect(installOfferFor({ ...TAB, canPrompt: true, standalone: true })).toBeNull()
    expect(installOfferFor({ ...TAB, iosSafari: true, standalone: true })).toBeNull()
    expect(installOfferFor({ ...TAB, canPrompt: true, dismissed: true })).toBeNull()
  })

  it('offers nothing on a tablet or the desktop', () => {
    for (const form of ['tablet-portrait', 'desktop'] as const) {
      expect(installOfferFor({ ...TAB, form, canPrompt: true, iosSafari: true })).toBeNull()
    }
  })
})
