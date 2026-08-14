import { useMemo } from 'react'
import { motion } from 'motion/react'

const ROWS = 5
const COLS = 4

type Shard = {
  clipPath: string
  dx: number
  dy: number
  rotate: number
  delay: number
}

/**
 * Splits a rectangle into a triangular shard mesh (2 triangles per grid
 * cell, alternating diagonal) so the break reads as glass rather than tiles,
 * then bursts each shard outward from the point that was clicked.
 */
function buildShards(originXPct: number, originYPct: number): Shard[] {
  const shards: Shard[] = []

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const left = (col / COLS) * 100
      const right = ((col + 1) / COLS) * 100
      const top = (row / ROWS) * 100
      const bottom = ((row + 1) / ROWS) * 100
      const flip = (row + col) % 2 === 0

      const triangles = flip
        ? [
            [
              [left, top],
              [right, top],
              [left, bottom],
            ],
            [
              [right, top],
              [right, bottom],
              [left, bottom],
            ],
          ]
        : [
            [
              [left, top],
              [right, top],
              [right, bottom],
            ],
            [
              [left, top],
              [right, bottom],
              [left, bottom],
            ],
          ]

      for (const tri of triangles) {
        const centerX = (tri[0][0] + tri[1][0] + tri[2][0]) / 3
        const centerY = (tri[0][1] + tri[1][1] + tri[2][1]) / 3
        const awayX = centerX - originXPct
        const awayY = centerY - originYPct
        const distance = Math.hypot(awayX, awayY) || 1
        const jitter = 0.6 + Math.random() * 0.8

        shards.push({
          clipPath: `polygon(${tri.map(([x, y]) => `${x}% ${y}%`).join(', ')})`,
          dx: (awayX / distance) * (60 + Math.random() * 90) * jitter,
          dy: (awayY / distance) * (60 + Math.random() * 90) * jitter + 40,
          rotate: (Math.random() - 0.5) * 140,
          delay: (distance / 140) * 0.12 + Math.random() * 0.05,
        })
      }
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
  const shards = useMemo(() => buildShards(originXPct, originYPct), [originXPct, originYPct])

  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{ width, height }}
      aria-hidden="true"
    >
      {shards.map((shard, i) => (
        <motion.div
          key={i}
          className="absolute inset-0 rounded-3xl"
          style={{
            background,
            clipPath: shard.clipPath,
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.15)',
          }}
          initial={{ transform: 'translate(0px, 0px) rotate(0deg)', opacity: 1 }}
          animate={{
            transform: `translate(${shard.dx}px, ${shard.dy}px) rotate(${shard.rotate}deg)`,
            opacity: 0,
          }}
          transition={{
            duration: 0.7,
            delay: shard.delay,
            ease: [0.22, 0.61, 0.36, 1],
          }}
          onAnimationComplete={i === shards.length - 1 ? onComplete : undefined}
        />
      ))}
    </div>
  )
}
