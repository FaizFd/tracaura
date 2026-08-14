import { useRef, useState } from 'react'
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { GlassShatter } from './GlassShatter'

type Phase = 'form' | 'shattering' | 'done'

const GLASS_BACKGROUND =
  'linear-gradient(135deg, rgba(255,255,255,0.16), rgba(255,255,255,0.04))'

export function SignupWindow() {
  const [phase, setPhase] = useState<Phase>('form')
  const [rect, setRect] = useState({ width: 0, height: 0 })
  const cardRef = useRef<HTMLDivElement>(null)
  const originRef = useRef({ x: 50, y: 80 })
  const prefersReducedMotion = useReducedMotion()

  function recordOrigin(e: ReactPointerEvent<HTMLButtonElement>) {
    const cardBox = cardRef.current?.getBoundingClientRect()
    if (!cardBox) return
    originRef.current = {
      x: ((e.clientX - cardBox.left) / cardBox.width) * 100,
      y: ((e.clientY - cardBox.top) / cardBox.height) * 100,
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const cardBox = cardRef.current?.getBoundingClientRect()
    if (!cardBox) return

    if (prefersReducedMotion) {
      setPhase('done')
      return
    }

    setRect({ width: cardBox.width, height: cardBox.height })
    setPhase('shattering')
  }

  return (
    <div
      className="relative mx-auto w-full max-w-md"
      style={phase === 'shattering' ? { width: rect.width, height: rect.height } : undefined}
    >
      <AnimatePresence mode="wait">
        {phase === 'form' && (
          <motion.div
            key="card"
            ref={cardRef}
            className="rounded-3xl border border-white/15 p-8 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            style={{ background: GLASS_BACKGROUND }}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            <p className="text-balance text-neutral-200">
              Sign up to get the latest news and launch from Tracaura.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3 sm:flex-row">
              <input
                type="email"
                required
                placeholder="you@example.com"
                aria-label="Email address"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/20 px-4 py-3 text-white placeholder:text-neutral-500 outline-none transition-[border-color,box-shadow] duration-150 ease-out focus:border-purple-400/60 focus:ring-2 focus:ring-purple-400/20"
              />
              <button
                type="submit"
                onPointerDown={recordOrigin}
                className="shrink-0 rounded-xl bg-white px-5 py-3 font-medium text-neutral-900 transition-transform duration-150 ease-out active:scale-[0.97]"
              >
                Notify me
              </button>
            </form>
          </motion.div>
        )}

        {phase === 'shattering' && (
          <div key="shatter" className="absolute inset-0">
            <GlassShatter
              width={rect.width}
              height={rect.height}
              originXPct={originRef.current.x}
              originYPct={originRef.current.y}
              background={GLASS_BACKGROUND}
              onComplete={() => setPhase('done')}
            />
          </div>
        )}

        {phase === 'done' && (
          <motion.div
            key="done"
            className="flex flex-col items-center py-8 text-center"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            <h2 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Coming Soon
            </h2>
            <p className="mt-3 text-neutral-400">You&apos;re on the list. We&apos;ll be in touch.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
