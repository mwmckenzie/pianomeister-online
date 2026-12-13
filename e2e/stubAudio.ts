import { type Page } from '@playwright/test'

/**
 * Playwright's WebKit on Windows has no Web Audio (AudioContext is undefined; Safari on iOS and
 * Playwright's WebKit on macOS and Linux have it). The app's clock is an AudioContext, so without
 * one no song loads. Where it's missing, this puts in a silent stand-in: a clock that runs from
 * performance.now and nodes that accept every call. Only the touch layout is under test there, never
 * sound or timing (milestone 13, the webkit-touch project).
 */
export async function stubMissingAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    if (typeof w.AudioContext === 'function') return
    const param = (): object => {
      const p: Record<string, unknown> = {
        value: 1,
        defaultValue: 1,
        minValue: -1e9,
        maxValue: 1e9,
      }
      for (const m of [
        'setValueAtTime',
        'linearRampToValueAtTime',
        'exponentialRampToValueAtTime',
        'setTargetAtTime',
        'setValueCurveAtTime',
        'cancelScheduledValues',
        'cancelAndHoldAtTime',
      ])
        p[m] = () => p
      return p
    }
    // A node: any method is a no-op (connect returns its argument, so chains hold), any
    // AudioParam-like property a param.
    const node = (ctx: object): object => {
      const params = new Map<PropertyKey, object>()
      const self: object = new Proxy(
        { context: ctx, numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2 },
        {
          get(target, key) {
            if (key in target) return (target as Record<PropertyKey, unknown>)[key]
            if (key === 'then') return undefined
            if (key === 'connect') return (dest: unknown) => dest
            if (
              typeof key === 'string' &&
              /^(gain|frequency|detune|Q|pan|playbackRate|offset|delayTime|threshold|knee|ratio|attack|release)$/.test(
                key,
              )
            ) {
              if (!params.has(key)) params.set(key, param())
              return params.get(key)
            }
            if (key === 'buffer' || key === 'onended') return null
            return () => undefined
          },
          set(target, key, value) {
            ;(target as Record<PropertyKey, unknown>)[key] = value
            return true
          },
        },
      )
      return self
    }
    const buffer = (channels: number, length: number, sampleRate: number): object => {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (i: number) => data[i],
        copyFromChannel: () => undefined,
        copyToChannel: () => undefined,
      }
    }
    class SilentAudioContext extends EventTarget {
      readonly sampleRate = 44100
      readonly baseLatency = 0
      readonly outputLatency = 0
      state = 'suspended'
      private readonly start = performance.now()
      readonly destination = node(this)
      readonly listener = node(this)
      get currentTime(): number {
        return this.state === 'running' ? (performance.now() - this.start) / 1000 : 0
      }
      resume(): Promise<void> {
        this.state = 'running'
        this.dispatchEvent(new Event('statechange'))
        return Promise.resolve()
      }
      suspend(): Promise<void> {
        return Promise.resolve()
      }
      close(): Promise<void> {
        this.state = 'closed'
        return Promise.resolve()
      }
      getOutputTimestamp(): object {
        return { contextTime: this.currentTime, performanceTime: performance.now() }
      }
      createBuffer(channels: number, length: number, sampleRate: number): object {
        return buffer(channels, length, sampleRate)
      }
      decodeAudioData(_data: ArrayBuffer): Promise<object> {
        return Promise.resolve(buffer(2, 2205, this.sampleRate))
      }
    }
    for (const m of [
      'createGain',
      'createBufferSource',
      'createOscillator',
      'createBiquadFilter',
      'createDynamicsCompressor',
      'createStereoPanner',
      'createConvolver',
      'createDelay',
      'createChannelMerger',
      'createChannelSplitter',
      'createConstantSource',
      'createAnalyser',
      'createWaveShaper',
    ])
      (SilentAudioContext.prototype as unknown as Record<string, unknown>)[m] = function (
        this: object,
      ) {
        return node(this)
      }
    w.AudioContext = SilentAudioContext
    w.AudioBuffer = function AudioBuffer() {}
  })
}
