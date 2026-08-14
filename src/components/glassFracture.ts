export type Point = [number, number]

export type FractureShard = {
  points: Point[]
  cx: number
  cy: number
  dist: number
  dirX: number
  dirY: number
}

const ANGLE_COUNT = 16
const RADIUS_FRACTIONS = [0, 0.05, 0.1, 0.18, 0.3, 0.48, 0.72, 1]

// Sutherland-Hodgman: clip a (possibly non-convex) polygon against one
// axis-aligned half-plane, keeping the side where `inside` is true.
function clipEdge(poly: Point[], inside: (p: Point) => boolean, intersect: (a: Point, b: Point) => Point) {
  const out: Point[] = []
  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i]
    const prev = poly[(i - 1 + poly.length) % poly.length]
    const currIn = inside(curr)
    const prevIn = inside(prev)
    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr))
      out.push(curr)
    } else if (prevIn) {
      out.push(intersect(prev, curr))
    }
  }
  return out
}

function clipToRect(poly: Point[], width: number, height: number): Point[] {
  const lerpX = (a: Point, b: Point, x: number): Point => [x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])]
  const lerpY = (a: Point, b: Point, y: number): Point => [a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), y]

  let p = poly
  p = clipEdge(p, ([x]) => x >= 0, (a, b) => lerpX(a, b, 0))
  p = clipEdge(p, ([x]) => x <= width, (a, b) => lerpX(a, b, width))
  p = clipEdge(p, ([, y]) => y >= 0, (a, b) => lerpY(a, b, 0))
  p = clipEdge(p, ([, y]) => y <= height, (a, b) => lerpY(a, b, height))
  return p
}

/**
 * Builds an irregular radial fracture pattern radiating from the impact
 * point (spider-web cracks + rings, like real glass) instead of a uniform
 * grid. Pure geometry only — no DOM/canvas-specific rendering.
 */
export function buildFracture(width: number, height: number, originXPct: number, originYPct: number) {
  const originX = (originXPct / 100) * width
  const originY = (originYPct / 100) * height

  const maxDist =
    Math.max(
      Math.hypot(originX, originY),
      Math.hypot(width - originX, originY),
      Math.hypot(originX, height - originY),
      Math.hypot(width - originX, height - originY),
    ) * 1.2

  const radii = RADIUS_FRACTIONS.map((f) => f * maxDist)
  const angleStep = (Math.PI * 2) / ANGLE_COUNT
  const angles = Array.from(
    { length: ANGLE_COUNT },
    (_, i) => i * angleStep + (Math.random() - 0.5) * angleStep * 0.7,
  )

  const polar = (angle: number, r: number): Point => [originX + Math.cos(angle) * r, originY + Math.sin(angle) * r]

  const shards: FractureShard[] = []

  for (let ring = 0; ring < radii.length - 1; ring++) {
    const r0 = radii[ring]
    const r1 = radii[ring + 1]

    for (let a = 0; a < ANGLE_COUNT; a++) {
      const a0 = angles[a]
      const a1 = a === ANGLE_COUNT - 1 ? angles[0] + Math.PI * 2 : angles[a + 1]
      const r0j = r0 * (0.88 + Math.random() * 0.24)
      const r1j = r1 * (0.9 + Math.random() * 0.18)

      const wedge: Point[] = [polar(a0, r0j), polar(a1, r0j), polar(a1, r1j), polar(a0, r1j)]
      const clipped = clipToRect(wedge, width, height)
      if (clipped.length < 3) continue

      const cx = clipped.reduce((s, p) => s + p[0], 0) / clipped.length
      const cy = clipped.reduce((s, p) => s + p[1], 0) / clipped.length
      const awayX = cx - originX
      const awayY = cy - originY
      const dist = Math.hypot(awayX, awayY) || 1

      shards.push({ points: clipped, cx, cy, dist, dirX: awayX / dist, dirY: awayY / dist })
    }
  }

  return { shards, maxDist, originX, originY }
}
