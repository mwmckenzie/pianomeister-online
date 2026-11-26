// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { createTimeUniforms } from '../createTimeUniforms'
import { NoteColors } from '../NoteColors'
import { HeadLayer } from './HeadLayer'
import { createNoteStyleUniforms } from './noteStyle'

const layer = (ridge = false) =>
  new HeadLayer([], createTimeUniforms(), createNoteStyleUniforms(), 0, new NoteColors(), ridge)
const triangles = (l: HeadLayer) => l.mesh.geometry.getAttribute('position').count / 3

describe('HeadLayer', () => {
  it('draws a rounded head with 2 bevel segments: 300 triangles (milestone 11, Phase 1b)', () => {
    expect(triangles(layer())).toBe(300)
  })

  it('switches between rounded and square heads', () => {
    const l = layer()
    l.setShape(0.35, false)
    expect(triangles(l)).toBe(12)
    l.setShape(0.35, true)
    expect(triangles(l)).toBe(300)
  })

  it('keeps ridges square', () => {
    const l = layer(true)
    l.setShape(0.2, false)
    expect(triangles(l)).toBe(12)
  })
})
