import { useEffect, useMemo, useRef } from 'react'
import { buildFracture, type FractureShard } from './glassFracture'

const GRAVITY = 950 // px/s^2
const DRAG = 0.7 // exponential horizontal-velocity damping per second
// The canvas element clips its own drawing to its pixel buffer -- unlike
// DOM/CSS there's no overflow:visible escape hatch -- so it has to be sized
// well past the card's own rect or every shard gets hard-cut the instant it
// flies past the card's original bounds, regardless of any fade timing.
const PAD_X = 260
const PAD_TOP = 80
const PAD_BOTTOM = 480
const CRACK_HOLD = 0.15 // seconds the whole web sits static before any piece moves
const STAGGER = 0.32 // seconds of extra delay spread from center to rim
const LAUNCH_RAMP = 0.16 // seconds to ease a shard from rest into full velocity, instead of snapping
// The whole scene fades out together at this absolute moment (seconds since
// click), rather than each shard fading a fixed duration after its own
// launch. A per-shard relative fade lets a late, far-flung outlier push the
// group's worst-case finish time out by a second while being too sparse to
// actually notice on screen -- onComplete still waits for it, reading as a
// dead freeze. An absolute, shared fade point bounds the total duration
// deterministically regardless of per-shard randomness.
const FADE_START_ABS = 1.35
const FADE_DURATION = 0.45

function smoothstep(t: number) {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

const CARD_BASE = 'rgb(46, 44, 54)'
const STREAK_COLOR = '210, 230, 255'
const EDGE_COLOR = 'rgba(225, 240, 255, 0.9)'

type ShardState = FractureShard & {
  delay: number
  vx0: number
  vy0: number
  angularVelocity: number
  flipSpeed: number
  flipPhase: number
  streakAngle: number
  streakStrength: number
  fadeStart: number
  fadeDuration: number
  // mutable simulation state
  x: number
  y: number
  rotation: number
  opacity: number
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function GlassShatterCanvas({
  width,
  height,
  originXPct,
  originYPct,
  cornerRadius = 24,
  onComplete,
}: {
  width: number
  height: number
  originXPct: number
  originYPct: number
  cornerRadius?: number
  onComplete: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const completedRef = useRef(false)

  const { shards, originX, originY } = useMemo(() => {
    const { shards: raw, originX, originY, maxDist } = buildFracture(width, height, originXPct, originYPct)
    const shards: ShardState[] = raw.map((s) => {
      const energy = 0.6 + Math.random() * 0.55
      const speed = (55 + s.dist * 0.75) * energy
      const delay = CRACK_HOLD + (s.dist / maxDist) * STAGGER + Math.random() * 0.05
      return {
        ...s,
        delay,
        vx0: s.dirX * speed,
        vy0: s.dirY * speed - 20, // slight initial upward kick, like a real impact
        angularVelocity: (Math.random() - 0.5) * 5,
        flipSpeed: 2.2 + Math.random() * 4.5,
        flipPhase: Math.random() * Math.PI * 2,
        streakAngle: Math.random() * Math.PI * 2,
        streakStrength: 0.2 + Math.random() * 0.4,
        // Every shard fades starting at the same absolute moment, so a
        // late-launching shard just gets a shorter (never negative) visible
        // window instead of pushing the group's finish time out further.
        fadeStart: Math.max(0.3, FADE_START_ABS - delay),
        fadeDuration: FADE_DURATION,
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 1,
      }
    })
    return { shards, originX, originY, maxDist }
  }, [width, height, originXPct, originYPct])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const canvasW = width + PAD_X * 2
    const canvasH = height + PAD_TOP + PAD_BOTTOM

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = canvasW * dpr
    canvas.height = canvasH * dpr
    canvas.style.width = `${canvasW}px`
    canvas.style.height = `${canvasH}px`
    canvas.style.position = 'absolute'
    canvas.style.left = `${-PAD_X}px`
    canvas.style.top = `${-PAD_TOP}px`
    ctx.scale(dpr, dpr)
    // Everything below draws in card-local coordinates (0,0 = card's own
    // top-left); this offset places that into the padded canvas correctly.
    ctx.translate(PAD_X, PAD_TOP)

    const finishAt = Math.max(...shards.map((s) => s.delay + s.fadeStart + s.fadeDuration)) + 0.05

    let raf = 0
    let last = performance.now()
    let elapsed = 0

    function drawIntact(t: number) {
      if (!ctx) return
      const flash = Math.max(0, 1 - t / 0.35)
      roundRectPath(ctx, 0.5, 0.5, width - 1, height - 1, cornerRadius)
      const grad = ctx.createLinearGradient(0, 0, width, height)
      grad.addColorStop(0, 'rgba(255,255,255,0.16)')
      grad.addColorStop(1, 'rgba(255,255,255,0.04)')
      ctx.fillStyle = CARD_BASE
      ctx.fill()
      ctx.fillStyle = grad
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.15)'
      ctx.lineWidth = 1
      ctx.stroke()

      if (flash > 0) {
        const r = Math.max(width, height) * 0.6 * (t / 0.35)
        const g = ctx.createRadialGradient(originX, originY, 0, originX, originY, r)
        g.addColorStop(0, `rgba(255,255,255,${0.9 * flash})`)
        g.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.save()
        roundRectPath(ctx, 0.5, 0.5, width - 1, height - 1, cornerRadius)
        ctx.clip()
        ctx.fillStyle = g
        ctx.fillRect(0, 0, width, height)
        ctx.restore()
      }
    }

    function drawShard(s: ShardState) {
      if (!ctx || s.opacity <= 0.003) return
      ctx.save()
      ctx.globalAlpha = s.opacity
      ctx.translate(s.cx + s.x, s.cy + s.y)
      ctx.rotate(s.rotation)
      ctx.scale(1, Math.cos(s.flipPhase))

      ctx.beginPath()
      s.points.forEach(([px, py], i) => {
        const lx = px - s.cx
        const ly = py - s.cy
        if (i === 0) ctx.moveTo(lx, ly)
        else ctx.lineTo(lx, ly)
      })
      ctx.closePath()

      const grad = ctx.createLinearGradient(-40, -40, 40, 40)
      grad.addColorStop(0, `rgba(${STREAK_COLOR}, ${s.streakStrength})`)
      grad.addColorStop(0.5, 'rgba(255,255,255,0.05)')
      grad.addColorStop(1, `rgba(${STREAK_COLOR}, ${s.streakStrength * 0.5})`)

      ctx.fillStyle = CARD_BASE
      ctx.fill()
      ctx.fillStyle = grad
      ctx.fill()

      // brighten near edge-on flip (fake specular glint as the piece tumbles)
      const glint = Math.max(0, Math.abs(Math.cos(s.flipPhase)) < 0.25 ? 1 - Math.abs(Math.cos(s.flipPhase)) / 0.25 : 0)
      ctx.strokeStyle = EDGE_COLOR
      ctx.lineWidth = 1
      ctx.stroke()
      if (glint > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * glint})`
        ctx.lineWidth = 2
        ctx.stroke()
      }

      ctx.restore()
    }

    function frame(now: number) {
      const dt = Math.min((now - last) / 1000, 1 / 30)
      last = now
      elapsed += dt

      // Context is translated by (PAD_X, PAD_TOP), so the full padded
      // canvas spans (-PAD_X, -PAD_TOP) to (-PAD_X + canvasW, -PAD_TOP +
      // canvasH) in the current (card-local) coordinate space.
      ctx!.clearRect(-PAD_X, -PAD_TOP, canvasW, canvasH)

      if (elapsed < CRACK_HOLD) {
        drawIntact(elapsed)
      } else {
        for (const s of shards) {
          const sinceLaunch = elapsed - s.delay
          if (sinceLaunch > 0) {
            s.vy0 += GRAVITY * dt
            const dragFactor = Math.exp(-DRAG * dt)
            s.vx0 *= dragFactor
            // Ease a shard's displayed motion in over LAUNCH_RAMP instead of
            // snapping straight to full velocity the instant its delay
            // elapses -- a piece easing away from its neighbors reads as
            // smoother than every piece jerking into motion at once.
            const ramp = smoothstep(sinceLaunch / LAUNCH_RAMP)
            s.x += s.vx0 * dt * ramp
            s.y += s.vy0 * dt * ramp
            s.rotation += s.angularVelocity * dt * ramp
            s.flipPhase += s.flipSpeed * dt * ramp
            if (sinceLaunch > s.fadeStart) {
              s.opacity = Math.max(0, 1 - (sinceLaunch - s.fadeStart) / s.fadeDuration)
            }
          }
          drawShard(s)
        }
      }

      if (elapsed >= finishAt) {
        if (!completedRef.current) {
          completedRef.current = true
          onComplete()
        }
        return
      }
      raf = requestAnimationFrame(frame)
    }

    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shards, width, height, originX, originY, cornerRadius])

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute" />
    </div>
  )
}
