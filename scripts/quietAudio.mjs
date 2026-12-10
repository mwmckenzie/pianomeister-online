// Real audio output that nobody hears (milestone 11 Phase 4, the audio clock). Playwright starts
// Chrome with --mute-audio, and Chrome's muted output keeps time differently from a real one; so
// measurements of the audio clock run unmuted, with everything the page sends to the speakers
// routed through one gain at about -90 dB (every connection to the speakers is redirected). A
// guard on that output suspends the audio at once if it ever reaches -60 dB.
//
//   import { QUIET_LAUNCH, quietAudio } from './quietAudio.mjs'
//   chromium.launch({ ...QUIET_LAUNCH, args })   then   await context.addInitScript(quietAudio)

/** Launch options for a real (unmuted) audio output. */
export const QUIET_LAUNCH = { ignoreDefaultArgs: ['--mute-audio'] }

/** The quiet gain: 3e-5 is -90.5 dB. */
export const QUIET_GAIN = 3e-5

/** Runs in the page before its own scripts. */
export function quietAudio(gain = 3e-5) {
  const connect = AudioNode.prototype.connect
  const quiet = new WeakMap()
  /** One quiet gain and a guard per context, between the page and the speakers. */
  const quietFor = (context) => {
    let node = quiet.get(context)
    if (node !== undefined) return node
    node = context.createGain()
    node.gain.value = gain
    connect.call(node, context.destination)
    // The guard reads what reaches the speakers: anything above -60 dB stops the audio.
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    connect.call(node, analyser)
    const data = new Float32Array(analyser.fftSize)
    // One record for the page, across every context it makes (the player replaces its context
    // at times): the loudest reading so far, whether the guard fired, the latest context.
    const state = (globalThis.pianomeisterAudio ??= {
      context,
      peak: 0,
      stopped: false,
      contexts: 0,
    })
    state.context = context
    state.contexts++
    setInterval(() => {
      analyser.getFloatTimeDomainData(data)
      let peak = 0
      for (const v of data) peak = Math.max(peak, Math.abs(v))
      state.peak = Math.max(state.peak, peak)
      if (peak > 1e-3 && context.state !== 'closed') {
        state.stopped = true
        void context.suspend()
      }
    }, 20)
    quiet.set(context, node)
    return node
  }
  AudioNode.prototype.connect = function (destination, ...rest) {
    if (destination instanceof AudioDestinationNode) {
      return connect.call(this, quietFor(destination.context), ...rest)
    }
    return connect.call(this, destination, ...rest)
  }
}
