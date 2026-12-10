import {
  AdditiveBlending,
  DoubleSide,
  type InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
} from 'three'

import { TIME_GLSL } from '../timeGlsl'
import type { HeadLayer } from './HeadLayer'
import { NOTE_FILL_GLSL } from './NOTE_FILL_GLSL'

/** How far the glow spreads past a head's footprint, in world units. */
const SPREAD = 0.6

const VERTEX = /* glsl */ `
${TIME_GLSL}
uniform float uLift;
uniform float uHeight;
uniform float uSpread;
attribute vec2 aLane;
attribute vec3 aTicks;
attribute vec3 aColor;
attribute float aVelocity;
attribute float aDeck;

varying vec2 vLocal;
varying vec2 vHalf;
varying vec3 vColor;
varying float vTick;
varying float vStart;
varying float vEnd;
varying float vVelocity;
varying float vBand;

// The first two triangles of each instance make the quad; the rest of the head's template
// collapses to nothing, so the glow shares the head's buffers and window.
const vec2 CORNERS[6] = vec2[6](
  vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(1.0, 1.0),
  vec2(-1.0, -1.0), vec2(1.0, 1.0), vec2(-1.0, 1.0)
);

void main() {
  if (gl_VertexID >= 6) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  vBand = bandStrength(aDeck, aTicks.x);
  // The head's visible span, as HeadLayer draws it.
  float lo = max(aTicks.x, uTick);
  float hi = max(lo, min(min(aTicks.z, uTick + 1.5 * uLookAheadTicks), uClipHi));
  hi = mix(lo, hi, step(uClipLo, aTicks.x));
  float zNear = tickToZ(lo);
  float zFar = tickToZ(hi);
  float shown = step(1e-4, zNear - zFar);
  vHalf = vec2(aLane.y, zNear - zFar) * 0.5;
  vec2 corner = CORNERS[gl_VertexID];
  vLocal = corner * (vHalf + uSpread) * shown;
  vec3 center = vec3(aLane.x + vHalf.x, uLift + 0.002, zFar + vHalf.y);
  vec3 world = center + vec3(vLocal.x, 0.0, vLocal.y);
  vColor = aColor;
  vTick = zToTick(world.z);
  vStart = aTicks.x;
  vEnd = aTicks.y;
  vVelocity = aVelocity;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`

const FRAGMENT = /* glsl */ `
${TIME_GLSL}
${NOTE_FILL_GLSL}
uniform float uSpread;
uniform float uStrength;
varying vec2 vLocal;
varying vec2 vHalf;
varying vec3 vColor;
varying float vTick;
varying float vStart;
varying float vEnd;
varying float vVelocity;
varying float vBand;

void main() {
  // What bloom would have spread from this head: its rim, a Neon tube, sounding and the pulse.
  float neon = (isFill(uHeadFill, FILL_NEON) || isFill(uHeadFill, FILL_NEON_FLAT)) ? 0.9 : 0.0;
  float glow = uEdgeOn * uEdgeIntensity + neon + noteSounding(vStart, vEnd) + notePulse(vStart, vVelocity);
  if (glow <= 0.0) discard;
  // Soft falloff from the footprint's edge (a rounded-rectangle distance).
  vec2 q = abs(vLocal) - vHalf;
  float d = length(max(q, 0.0));
  float soft = exp(-pow(d / (uSpread * 0.5), 2.0));
  float a = soft * glow * uStrength * hazeAlpha(vTick) * (1.0 - loopDim(vTick)) * vBand;
  if (a <= 0.002) discard;
  gl_FragColor = vec4(fullBright(vColor) * a, 1.0);
}
`

/**
 * Lite's glow (milestone 11 Phase 3): instead of the bloom passes, a soft additive quad under
 * each glowing head, drawn in one call per head layer from that layer's own instance buffers (it
 * follows the head layer's window). The heads, drawn before it and writing depth, hide its middle,
 * so it shows as a halo on the highway around them.
 */
export class FakeGlow {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>

  constructor(heads: HeadLayer, renderOrder: number) {
    const u = heads.mesh.material.uniforms
    this.mesh = new Mesh(
      heads.mesh.geometry,
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        // The head layer's uniforms (time, style, lift, height) by reference, plus its own.
        uniforms: { ...u, uSpread: { value: SPREAD }, uStrength: { value: 1 } },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: AdditiveBlending,
        // A flat quad seen from above; its winding doesn't matter.
        side: DoubleSide,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = renderOrder
    this.mesh.visible = false
    heads.window.follow(this.mesh)
  }

  /** On at Lite, while the heads show; strength from the look's bloom strength. */
  set(on: boolean, strength: number): void {
    this.mesh.visible = on
    const u = this.mesh.material.uniforms.uStrength
    if (u) u.value = strength
  }

  dispose(): void {
    // The geometry belongs to the head layer.
    this.mesh.material.dispose()
  }
}
