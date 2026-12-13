import type { ProtectedZone, ScreenPoint } from './ProtectedZone'

/**
 * The zone with everything above `top` (screen y, CSS px) taken out: the highway's trapezoid cut
 * at that height, its far corners moved down its sides; the keyboard's box is kept. A phone held
 * sideways keeps its top band out of the zone at any look-ahead (brief decision 139).
 */
export function zoneBelow(zone: ProtectedZone, top: number): ProtectedZone {
  const [nearLeft, nearRight, farRight, farLeft] = zone.highway
  if (farLeft.y >= top && farRight.y >= top) return zone
  const cut = (near: ScreenPoint, far: ScreenPoint): ScreenPoint => {
    if (far.y >= top) return far
    if (near.y <= top) return { x: near.x, y: near.y }
    const t = (near.y - top) / (near.y - far.y)
    return { x: near.x + (far.x - near.x) * t, y: top }
  }
  return {
    highway: [nearLeft, nearRight, cut(nearRight, farRight), cut(nearLeft, farLeft)],
    keyboard: zone.keyboard,
  }
}
