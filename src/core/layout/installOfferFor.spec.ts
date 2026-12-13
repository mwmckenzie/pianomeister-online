import { describe, expect, it } from 'vitest'

import { installOfferFor, type InstallContext } from './installOfferFor'

const TAB: InstallContext = {
  touchDevice: true,
  standalone: false,
  canPrompt: false,
  iosSafari: false,
  dismissed: false,
}

describe('installOfferFor', () => {
  it("offers Chrome's prompt on a phone or tablet in a tab", () => {
    expect(installOfferFor({ ...TAB, canPrompt: true })).toBe('prompt')
  })

  it("offers Safari's way on an iPhone or iPad", () => {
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

  it('offers nothing on the desktop, even when Chrome offers its prompt', () => {
    expect(installOfferFor({ ...TAB, touchDevice: false, canPrompt: true })).toBeNull()
    expect(installOfferFor({ ...TAB, touchDevice: false, iosSafari: true })).toBeNull()
  })
})
