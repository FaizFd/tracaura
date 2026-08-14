import { useMemo } from 'react'
import { motion } from 'motion/react'

type Point = [number, number]

const ANGLE_COUNT = 14
const RADIUS_FRACTIONS = [0, 0.09, 0.2, 0.34, 0.55, 1]
const BURST_EASE = [0.16, 1, 0.3, 1] as const
const FALL_EASE = [0.55, 0, 1, 0.45] as const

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

type Shard = {
  clipPath: string
  // Precomputed full `transform` strings per keyframe stop, so Motion can
  // hand this off to the compositor instead of driving x/y/rotate/scale as
  // separate motion values on the main thread every frame.
  transformKeyframes: [string, string, string]
  delay: number
  duration: number
}

function transformString(x: number, y: number, rx: number, ry: number, rz: number, scale: number) {
  return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg) scale(${scale.toFixed(3)})`
}

/**
 * Builds an irregular radial fracture pattern radiating from the impact
 * point (spider-web cracks + rings, like real glass) instead of a uniform
 * grid, then works out a burst-then-fall trajectory for each shard.
 */
function buildShards(width: number, height: number, originXPct: number, originYPct: number): Shard[] {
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

  const shards: Shard[] = []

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
      const dirX = awayX / dist
      const dirY = awayY / dist
      const energy = 0.55 + Math.random() * 0.5
      const dx = dirX * (30 + dist * 0.5) * energy
      const dy = dirY * (30 + dist * 0.5) * energy
      const rotateZ = (Math.random() - 0.5) * 300
      const rotateX = (Math.random() - 0.5) * 100
      const rotateY = (Math.random() - 0.5) * 100
      const fallX = dx + dy * 0.08
      const fallY = dy + 90 + Math.random() * 60

      shards.push({
        clipPath: `polygon(${clipped.map(([x, y]) => `${(x / width) * 100}% ${(y / height) * 100}%`).join(', ')})`,
        transformKeyframes: [
          transformString(0, 0, 0, 0, 0, 1),
          transformString(dx * 0.85, dy * 0.7, rotateX * 0.6, rotateY * 0.6, rotateZ * 0.5, 0.98),
          transformString(fallX, fallY, rotateX, rotateY, rotateZ, 0.82),
        ],
        delay: ring * 0.02 + Math.random() * 0.03,
        duration: 0.75 + Math.random() * 0.35,
      })
    }
  }

  return shards
}

export function GlassShatter({
  width,
  height,
  originXPct,
  originYPct,
  background,
  onComplete,
}: {
  width: number
  height: number
  originXPct: number
  originYPct: number
  background: string
  onComplete: () => void
}) {
  const shards = useMemo(
    () => buildShards(width, height, originXPct, originYPct),
    [width, height, originXPct, originYPct],
  )

  const lastIndex = shards.length - 1

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-visible"
      style={{ width, height, perspective: 900 }}
      aria-hidden="true"
    >
      <motion.div
        className="absolute rounded-full"
        style={{
          left: `${originXPct}%`,
          top: `${originYPct}%`,
          width: 24,
          height: 24,
          marginLeft: -12,
          marginTop: -12,
          background: 'radial-gradient(circle, rgba(255,255,255,0.9), rgba(255,255,255,0) 70%)',
        }}
        initial={{ transform: 'scale(0)', opacity: 0.9 }}
        animate={{ transform: `scale(${(Math.min(width, height) * 0.55) / 24})`, opacity: 0 }}
        transition={{ duration: 0.3, ease: BURST_EASE }}
      />

      {shards.map((shard, i) => (
        <motion.div
          key={i}
          className="absolute inset-0"
          style={{
            background,
            clipPath: shard.clipPath,
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.2), 0 6px 16px -4px rgba(0,0,0,0.5)',
            transformStyle: 'preserve-3d',
          }}
          initial={{ transform: shard.transformKeyframes[0], opacity: 1 }}
          animate={{
            transform: shard.transformKeyframes,
            opacity: [1, 1, 0],
          }}
          transition={{
            default: {
              duration: shard.duration,
              delay: shard.delay,
              times: [0, 0.4, 1],
              ease: [BURST_EASE, FALL_EASE],
            },
            opacity: {
              duration: shard.duration,
              delay: shard.delay,
              times: [0, 0.55, 1],
              ease: BURST_EASE,
            },
          }}
          onAnimationComplete={i === lastIndex ? onComplete : undefined}
        />
      ))}
    </div>
  )
}
