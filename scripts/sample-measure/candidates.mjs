// The first-pass candidates (milestone 14) with their files and sizes, for the measuring page.
// The same choices as the app's firstPassPreset (src/audio): candidates.spec.ts holds them equal.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pianoToPreset } from 'smplr'

const SAMPLES = fileURLToPath(
  new URL('../../public/samples/splendid-grand-piano/', import.meta.url),
)
const file = (s) => s.replace(/#/g, 's').replace(/ /g, '_')
const size = (s, ext) => fs.statSync(`${SAMPLES}${file(s)}.${ext}`).size

/** [pitch, sample] of the full preset's group starting at `velocity`, in pitch order. */
function layer(preset, velocity) {
  const group = preset.groups.find((g) => g.velRange[0] === velocity)
  return group.regions.map((r) => [r.pitch, r.sample]).sort((a, b) => a[0] - b[0])
}

/** The sample nearest each pitch every `step` semitones from A0 to C8. */
function every(samples, step) {
  const out = new Map()
  for (let t = 21; t < 108 + step; t += step) {
    const target = Math.min(t, 108)
    let best = samples[0]
    for (const s of samples) if (Math.abs(s[0] - target) < Math.abs(best[0] - target)) best = s
    out.set(best[1], best)
  }
  return [...out.values()]
}

/** The farthest any key 21–108 lies from the nearest sample. */
const maxStretch = (list) => {
  let worst = 0
  for (let k = 21; k <= 108; k++)
    worst = Math.max(worst, Math.min(...list.map(([p]) => Math.abs(p - k))))
  return worst
}

/** Every candidate: id, files, MB per format, the largest stretch, its sample names. */
export function candidates() {
  const preset = pianoToPreset({ baseUrl: '', decayTime: 0.5, detune: 0 })
  const all = [...new Set(preset.groups.flatMap((g) => g.regions.map((r) => r.sample)))]
  const pick = (velocity, step) =>
    step === null ? layer(preset, velocity) : every(layer(preset, velocity), step)
  const list = [
    ['full', 'the full piano (today)', all.map((s) => [0, s]), null],
    ['mf3', '1 layer, every 3 semitones (Mf)', pick(85, 3)],
    ['mf4', '1 layer, every 4 semitones (Mf)', pick(85, 4)],
    ['mf6', '1 layer, every 6 semitones (Mf)', pick(85, 6)],
    ['mp3', '1 layer, every 3 semitones (Mp)', pick(68, 3)],
    ['mf-all', '1 layer, every sample (Mf, velocity 85–100)', pick(85, null)],
    ['mp-all', '1 layer, every sample (Mp, velocity 68–84)', pick(68, null)],
    [
      'pp-mf4',
      '2 layers, every 4 semitones (PP + Mf)',
      [...pick(41, 4), ...pick(85, 4)],
      pick(41, 4),
    ],
    [
      'pp-mf6',
      '2 layers, every 6 semitones (PP + Mf)',
      [...pick(41, 6), ...pick(85, 6)],
      pick(41, 6),
    ],
  ]
  return list.map(([id, name, samples, stretchOf]) => {
    const names = [...new Set(samples.map(([, s]) => s))]
    const mb = (ext) => +(names.reduce((a, s) => a + size(s, ext), 0) / 1048576).toFixed(2)
    return {
      id,
      name,
      files: names.length,
      oggMB: mb('ogg'),
      m4aMB: mb('m4a'),
      maxStretch: id === 'full' ? null : maxStretch(stretchOf ?? samples),
      samples: names,
    }
  })
}
