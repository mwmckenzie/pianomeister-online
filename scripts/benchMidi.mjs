/**
 * Run in the page before the app (bench-render's --midi, milestone 17): a fake MIDI keyboard,
 * picked before, that plays a dense passage for as long as the page is open: a chord of four six
 * times a second, each held a quarter of a second, and the pedal twice a second. No device, and no
 * sound: local echo stays off. `window.benchMidi.sent` counts its messages.
 */
export function benchMidi() {
  if (location.protocol === 'about:') return
  const name = 'Bench'
  const key = `PianoMeister|${name}`
  localStorage.setItem(
    'pianomeister.midi',
    JSON.stringify({ picked: { key, name }, answered: [key] }),
  )
  const port = {
    name,
    manufacturer: 'PianoMeister',
    state: 'connected',
    onmidimessage: null,
    close: () => Promise.resolve(),
  }
  const access = { inputs: { values: () => [port].values() }, onstatechange: null }
  Object.defineProperty(navigator, 'requestMIDIAccess', {
    configurable: true,
    value: () => Promise.resolve(access),
  })
  const query = navigator.permissions.query.bind(navigator.permissions)
  navigator.permissions.query = (d) =>
    d.name === 'midi' ? Promise.resolve({ state: 'granted' }) : query(d)
  const state = { sent: 0 }
  window.benchMidi = state
  const send = (...bytes) => {
    if (port.onmidimessage === null) return
    state.sent++
    port.onmidimessage({ data: Uint8Array.from(bytes), timeStamp: performance.now() })
  }
  let step = 0
  setInterval(() => {
    // Up and down the keyboard, black keys too.
    const root = 36 + ((step * 7) % 48)
    const chord = [root, root + 4, root + 7, root + 12]
    for (const midi of chord) send(0x90, midi, 60 + (step % 5) * 12)
    setTimeout(() => {
      for (const midi of chord) send(0x80, midi, 0)
    }, 250)
    if (step % 3 === 0) send(0xb0, 64, step % 2 === 0 ? 127 : 0)
    step++
  }, 1000 / 6)
}
