import {
  BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  KeepStencilOp,
  Mesh,
  NotEqualStencilFunc,
  ShaderMaterial,
  Vector2,
  Vector4,
} from 'three'

import { GlowTwin } from '../GlowTwin'
import { cageQuads } from '../model/cageQuads'
import type { CageRegion } from '../model/CageRegion'
import { FILL_ID } from '../notes/noteStyle'
import { NOTE_FILL_GLSL } from '../notes/NOTE_FILL_GLSL'
import { NOTE_STENCIL } from '../notes/NoteMask'
import type { NoteStyleUniforms } from '../notes/NoteStyleUniforms'
import { EMISSIVE_FILLS } from '../notes/noteStyle'
import { writeStripes } from '../notes/writeStripes'
import { srgb } from '../srgb'
import { TIME_GLSL } from '../timeGlsl'
import type { TimeUniforms } from '../TimeUniforms'
import type { CageStyle } from './CageStyle'

const VERTEX = /* glsl */ `
${TIME_GLSL}
uniform float uY;
uniform float uBorderOn;
uniform float uBorderWidth;
attribute vec4 aRect;  // x0, x1, start tick, end tick
attribute vec2 aOpen;  // start open, end open
attribute vec2 aSpan;  // the region's start and end ticks (pieces of one region share it)
attribute vec2 aKind;  // carried (0/1), deck
varying float vX;
varying float vWidth;
varying float vTick;
varying float vStart;
varying float vEnd;
varying float vStartEdge;
varying float vEndEdge;
varying float vCarried;
varying float vDeck;
void main() {
  // The border is centred on the outline (milestone 11 Phase 1d fix): the quad reaches half its
  // width beyond every closed edge, so the outer half has somewhere to draw.
  float pad = 0.5 * uBorderWidth * uBorderOn;
  float padTicks = pad / max(uUnitsPerTick, 1e-6);
  float lo = max(max(aRect.z - padTicks * (1.0 - aOpen.x), uTick), uClipLo);
  float hi = max(lo, min(min(aRect.w + padTicks * (1.0 - aOpen.y), uTick + 1.5 * uLookAheadTicks), uClipHi));
  float tick = mix(lo, hi, position.y);
  float x = mix(aRect.x - pad, aRect.y + pad, position.x);
  vX = x - aRect.x;
  vWidth = aRect.y - aRect.x;
  vTick = tick;
  vStart = aSpan.x;
  vEnd = aSpan.y;
  vCarried = aKind.x;
  vDeck = aKind.y;
  // No border where the cage is cut at the now line or joins the next region.
  vStartEdge = (1.0 - aOpen.x) * step(uTick, aRect.z);
  vEndEdge = 1.0 - aOpen.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(x, uY, tickToZ(tick), 1.0);
}
`

const FRAGMENT = /* glsl */ `
${TIME_GLSL}
${NOTE_FILL_GLSL}
uniform float uCageFill;
uniform vec3 uFillColor;
uniform float uFillOpacity;
uniform float uBorderOn;
uniform vec3 uBorderColor;
uniform float uBorderWidth;
uniform float uBorderGlow;
uniform float uRadius;
uniform vec4 uStripeA;
uniform vec4 uStripeB;
uniform vec2 uStripeOpacity;
uniform vec4 uStripeShape;
uniform float uCarried;
varying float vX;
varying float vWidth;
varying float vTick;
varying float vStart;
varying float vEnd;
varying float vStartEdge;
varying float vEndEdge;
varying float vCarried;
varying float vDeck;
void main() {
  // Rest bars at the "Carried bars" strength; the ending song fades through a playlist crossfade.
  float strength = mix(1.0, uCarried, vCarried) * bandStrength(vDeck, vTick);
  float haze = hazeAlpha(vTick) * (1.0 - loopDim(vTick)) * strength;
  float along = (vTick - vStart) * uUnitsPerTick;
  float len = (vEnd - vStart) * uUnitsPerTick;
  // Signed distance inside the cage's outline (world units; negative outside), rounded at the
  // corners.
  float dx = min(vX, vWidth - vX);
  float dz = min(mix(1e3, along, vStartEdge), mix(1e3, len - along, vEndEdge));
  float inside = min(dx, dz);
  if (uRadius > 0.0 && dx < uRadius && dz < uRadius) {
    inside = uRadius - length(vec2(uRadius - dx, uRadius - dz));
  }
  float pixel = max(fwidth(inside), 1e-5);
  // The border is centred on the outline: half outside, half inside, so notes over the cage
  // can't hide it. The shape ends at its outer edge; the fill at the outline.
  float halfWidth = 0.5 * uBorderWidth * uBorderOn;
  float shape = smoothstep(-halfWidth - pixel, -halfWidth + pixel, inside);
  float within = smoothstep(-pixel, pixel, inside);
  float border = 0.0;
  if (uBorderOn > 0.5) {
    border = 1.0 - smoothstep(halfWidth - pixel, halfWidth + pixel, abs(inside));
  }
  float u = vX / max(vWidth, 1e-4) * 2.0 - 1.0;
  Stripes st = Stripes(uStripeA, uStripeB, uStripeOpacity, uStripeShape);
  Fill f = noteFill(uCageFill, uFillColor, u, 0.5 * vWidth, along, len, 0.0, max(inside, 0.0), st);
  float fillAlpha = mix(uFillOpacity, 1.0, f.keep) * f.alpha * within;
#ifdef GLOW_PASS
  float glow = (border * uBorderGlow + f.emission * fillAlpha) * shape * haze;
  if (glow <= 0.002) discard;
  gl_FragColor = vec4(mix(glowColor(f), uBorderColor, border) * glow, 1.0);
#else
  vec3 color = mix(f.color, uBorderColor, border);
  float alpha = max(fillAlpha, border) * shape;
  alpha *= haze;
  if (alpha <= 0.002) discard;
  gl_FragColor = vec4(color, alpha);
#endif
}
`

/**
 * Regions on the highway with a border and a fill (brief decision 115), drawn just above the
 * surface and under the lines and notes: the pedal cage now, milestone 10's hand cages later
 * (one layer per hand, regions replaced per song or setting with setRegions).
 */
export class CageLayer {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>
  readonly twin: GlowTwin<InstancedBufferGeometry>

  constructor(
    regions: readonly CageRegion[],
    time: TimeUniforms,
    style: NoteStyleUniforms,
    options: { readonly y: number; readonly renderOrder: number },
  ) {
    this.mesh = new Mesh(
      geometry(regions),
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          ...time,
          ...style,
          uY: { value: options.y },
          uCageFill: { value: 0 },
          uFillColor: { value: srgb('#4A5468') },
          uFillOpacity: { value: 0.22 },
          uBorderOn: { value: 0 },
          uBorderColor: { value: srgb('#FFFFFF') },
          uBorderWidth: { value: 0.06 },
          uBorderGlow: { value: 0 },
          uRadius: { value: 0 },
          uStripeA: { value: new Vector4(1, 1, 1, 2) },
          uStripeB: { value: new Vector4(0, 0, 0, 2) },
          uStripeOpacity: { value: new Vector2(1, 1) },
          uStripeShape: { value: new Vector4(1, 0.5, Math.PI / 4, 0) },
          uCarried: { value: 0.5 },
        },
        transparent: true,
        depthWrite: false,
        // Never under a note (NoteMask): notes show the highway through them, not the cage.
        stencilWrite: true,
        stencilWriteMask: 0,
        stencilRef: NOTE_STENCIL,
        stencilFunc: NotEqualStencilFunc,
        stencilFail: KeepStencilOp,
        stencilZFail: KeepStencilOp,
        stencilZPass: KeepStencilOp,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = options.renderOrder
    this.twin = new GlowTwin(this.mesh, 'emitter')
  }

  /** Replaces the regions (cheap: one instance buffer). */
  setRegions(regions: readonly CageRegion[]): void {
    const old = this.mesh.geometry
    this.mesh.geometry = geometry(regions)
    old.dispose()
  }

  /** Strength of carried (rest) bars, 0–1: a uniform, so the setting never rebuilds. */
  setCarried(strength: number): void {
    const u = this.mesh.material.uniforms.uCarried
    if (u) u.value = strength
  }

  setStyle(style: CageStyle): void {
    const u = this.mesh.material.uniforms
    const set = (name: string, value: unknown) => {
      const uniform = u[name]
      if (uniform) uniform.value = value
    }
    set('uCageFill', FILL_ID[style.fill])
    set('uFillColor', srgb(style.fillColor))
    set('uFillOpacity', style.fillOpacity)
    set('uBorderOn', style.border ? 1 : 0)
    set('uBorderColor', srgb(style.borderColor))
    set('uBorderWidth', style.borderWidth)
    set('uBorderGlow', style.borderGlow)
    set('uRadius', style.cornerRadius)
    writeStripes(u, 'uStripe', style.stripes)
    this.twin.enabled = (style.border && style.borderGlow > 0) || EMISSIVE_FILLS.has(style.fill)
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.twin.dispose()
  }
}

function geometry(regions: readonly CageRegion[]): InstancedBufferGeometry {
  const quads = cageQuads(regions)
  const g = new InstancedBufferGeometry()
  g.setAttribute(
    'position',
    new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3),
  )
  g.setIndex([0, 1, 2, 0, 2, 3])
  g.setAttribute(
    'aRect',
    new InstancedBufferAttribute(
      new Float32Array(quads.flatMap((q) => [q.x0, q.x1, q.startTick, q.endTick])),
      4,
    ),
  )
  g.setAttribute(
    'aOpen',
    new InstancedBufferAttribute(
      new Float32Array(quads.flatMap((q) => [q.openStart ? 1 : 0, q.openEnd ? 1 : 0])),
      2,
    ),
  )
  g.setAttribute(
    'aSpan',
    new InstancedBufferAttribute(
      new Float32Array(quads.flatMap((q) => [q.spanStart, q.spanEnd])),
      2,
    ),
  )
  g.setAttribute(
    'aKind',
    new InstancedBufferAttribute(
      new Float32Array(quads.flatMap((q) => [q.carried ? 1 : 0, q.deck])),
      2,
    ),
  )
  g.instanceCount = quads.length
  return g
}
