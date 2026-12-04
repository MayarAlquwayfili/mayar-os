import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useHintLadder } from '../hooks/useHintLadder'
import { useDesktopHint } from '../utils/desktopHints'
import { useDevDesktopTest } from '../utils/devEggs'
import { FLIP_ANNOUNCE, FLIP_HINT, FLIP_LINE } from '../utils/eggHints'
import { PENDING_AT_LOAD, flipDesktop, restoreDesktop, useFlip } from '../utils/flip'

/** The turn itself; reduced motion crossfades instead. */
const TURN_MS = 1100
const FADE_MS = 500
/** How long "Side A's over…" stays up. */
const LINE_MS = 3400
/** Idle time before the hint next to the rotate button (dev toolbar tests: quicker). */
const HINT_DELAYS_MS = [5000]
const DEV_HINT_DELAYS_MS = [1500]

const rand = (a, b) => a + Math.random() * (b - a)

function typingInField() {
  const el = document.activeElement
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

/**
 * Plays a due flip at a good moment: never mid-press or mid-drag, never while typing, never while the
 * shared-folders sequence is running (`due` already accounts for the lock screen and that sequence).
 * Just after the catch it's a short beat; a flip left over from an earlier visit waits, like the ball,
 * until the visitor has been exploring a while and is between actions.
 */
function useFlipTrigger(due, devPending) {
  // Is a pointer held down (a press, a drag)? Tracked all along: a drag may have started before the flip was due.
  const pressing = useRef(false)
  useEffect(() => {
    const down = () => {
      pressing.current = true
    }
    const up = () => {
      pressing.current = false
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
      window.removeEventListener('blur', up)
    }
  }, [])

  useEffect(() => {
    if (!due) return undefined
    const calm = !devPending && PENDING_AT_LOAD
    const wait = devPending ? 1000 : calm ? rand(15_000, 25_000) : rand(1500, 2500)
    const needBursts = calm ? 2 : 0
    let visibleMs = 0
    let bursts = 0
    let lastAct = -Infinity
    let lastKey = -Infinity
    let lastTick = performance.now()

    const onActivity = (e) => {
      const now = performance.now()
      if (now - lastAct > 1000) bursts += 1
      lastAct = now
      if (e.type === 'keydown') lastKey = now
    }
    const poll = setInterval(() => {
      const now = performance.now()
      if (document.visibilityState === 'visible') visibleMs += Math.min(1000, now - lastTick)
      lastTick = now
      if (visibleMs < wait || bursts < needBursts || pressing.current) return
      if (calm && (now - lastAct > 10_000 || now - lastAct < 800)) return
      if (now - lastKey < 1500 || typingInField()) return
      clearInterval(poll)
      flipDesktop()
    }, 250)

    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    events.forEach((ev) => window.addEventListener(ev, onActivity, { capture: true, passive: true }))
    return () => {
      clearInterval(poll)
      events.forEach((ev) => window.removeEventListener(ev, onActivity, { capture: true }))
    }
  }, [due, devPending])
}

/**
 * Animates the turning layer whenever `flipped` changes (its resting transform comes from App's style).
 * The record dips as it turns over; reduced motion crossfades. Pointer input waits until it's done.
 */
function useTurnAnimation(flipped, reduceMotion) {
  const prev = useRef(flipped)
  useLayoutEffect(() => {
    if (prev.current === flipped) return undefined
    prev.current = flipped
    const root = document.querySelector('[data-flip-root]')
    if (!root?.animate) return undefined
    const [from, mid, to] = flipped ? [0, 90, 180] : [180, 270, 360]
    const anim = reduceMotion
      ? root.animate(
          [
            { opacity: 1, transform: `rotate(${from}deg)` },
            { opacity: 0, transform: `rotate(${from}deg)`, offset: 0.5 },
            { opacity: 0, transform: `rotate(${to}deg)`, offset: 0.5 },
            { opacity: 1, transform: `rotate(${to}deg)` },
          ],
          { duration: FADE_MS, easing: 'ease-in-out' },
        )
      : root.animate(
          [
            { transform: `rotate(${from}deg) scale(1)` },
            { transform: `rotate(${mid}deg) scale(0.84)` },
            { transform: `rotate(${to}deg) scale(1)` },
          ],
          { duration: TURN_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
        )
    root.style.pointerEvents = 'none'
    const settle = () => {
      root.style.pointerEvents = ''
    }
    anim.onfinish = settle
    anim.oncancel = settle
    return undefined
  }, [flipped, reduceMotion])
}

/**
 * Upside Down — after GOTCHA is caught, the whole desktop (menu bar, icons, windows, Dock) turns over.
 * These controls stay upright, outside the turning layer: the "Side A's over" line, a rotate button
 * bottom-right with one hint, and a screen-reader announcement. Escape or the button turns it back
 * (that's also B-SIDE step 1). `busy` is true while the shared-folders sequence is running.
 */
export default function FlipControls({ theme = 'light', active = true, busy = false }) {
  const { flipped, pending, devPending } = useFlip()
  const reduceMotion = useReducedMotion()
  useFlipTrigger(active && !busy && !flipped && (pending || devPending), devPending)
  useTurnAnimation(flipped, reduceMotion)
  if (!active || !flipped) return null
  return <UpsideDown isDark={theme === 'dark'} reduceMotion={reduceMotion} />
}

function UpsideDown({ isDark, reduceMotion }) {
  const dev = useDevDesktopTest()
  const fastHints = import.meta.env.DEV && !!dev.test
  const [showLine, setShowLine] = useState(true)
  const [ready, setReady] = useState(false) // the turn has finished: button, hint and announcement

  useEffect(() => {
    const ids = [
      setTimeout(() => setReady(true), reduceMotion ? FADE_MS : TURN_MS),
      setTimeout(() => setShowLine(false), LINE_MS),
    ]
    return () => ids.forEach(clearTimeout)
  }, [reduceMotion])

  // Escape turns it back — unless something on top (a PDF viewer, the lock screen) is using Escape.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const modalOnTop = [...document.querySelectorAll('[aria-modal="true"]')].some((el) => !el.closest('[data-flip-root]'))
      if (modalOnTop) return
      restoreDesktop()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const { level } = useHintLadder({ active: ready, resetKey: 'flip', delays: fastHints ? DEV_HINT_DELAYS_MS : HINT_DELAYS_MS })
  const showHint = useDesktopHint('flip', ready && level > 0)

  const bubbleCls = isDark
    ? 'border-white/12 bg-[#2E3137] text-[#F9F9F7] shadow-[0_10px_26px_rgba(0,0,0,0.35)]'
    : 'border-[#23262D]/12 bg-white text-[#23262D] shadow-[0_10px_26px_rgba(35,38,45,0.16)]'
  const tailCls = isDark ? 'border-white/12 bg-[#2E3137]' : 'border-[#23262D]/12 bg-white'
  const captionCls = isDark
    ? 'border-white/10 bg-[#2E3137]/90 text-[#F9F9F7]/80'
    : 'border-[#23262D]/10 bg-white/90 text-[#23262D]/70'
  const buttonCls = isDark
    ? 'border-white/12 bg-[#2E3137] text-[#F9F9F7] shadow-[0_10px_26px_rgba(0,0,0,0.35)] hover:bg-[#3A3D44]'
    : 'border-[#23262D]/12 bg-white text-[#23262D] shadow-[0_10px_26px_rgba(35,38,45,0.16)] hover:bg-[#F4F4F1]'

  return (
    <>
      {/* "Side A's over" — the same corner (and voice) as the ball's last words. */}
      <div className="pointer-events-none fixed bottom-12 left-5 z-[9500]">
        <AnimatePresence>
          {showLine ? (
            <motion.div
              aria-hidden
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, rotate: -4, y: 6 }}
              animate={{ opacity: 1, scale: 1, rotate: -1.5, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={reduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 520, damping: 22 }}
              style={{ transformOrigin: '0% 100%' }}
              className="relative mb-2"
            >
              <span
                className={`relative z-[1] block whitespace-nowrap rounded-[20px] rounded-bl-md border px-4 py-2.5 text-[15px] font-medium leading-snug ${bubbleCls}`}
              >
                {FLIP_LINE}
              </span>
              <span
                aria-hidden
                className={`absolute -bottom-[6px] left-[5px] h-3 w-3 rotate-45 border-b border-r ${tailCls}`}
                style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Rotate button bottom-right (just above the menu bar, which is now along the bottom), hint beside it. */}
      <div className="fixed bottom-12 right-5 z-[9500] flex items-center gap-3">
        <AnimatePresence>
          {showHint ? (
            <motion.p
              aria-hidden
              initial={{ opacity: 0, x: reduceMotion ? 0 : 4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-none whitespace-nowrap rounded-md border px-2 py-1 text-[12px] leading-none backdrop-blur-sm ${captionCls}`}
            >
              {FLIP_HINT}
            </motion.p>
          ) : null}
        </AnimatePresence>
        <AnimatePresence>
          {ready ? (
            <motion.button
              type="button"
              onClick={restoreDesktop}
              aria-label="Rotate the desktop back"
              title="Rotate back"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -90 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={reduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 20 }}
              whileHover={reduceMotion ? undefined : { rotate: -35 }}
              whileTap={reduceMotion ? undefined : { scale: 0.92 }}
              className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7BF7] ${buttonCls}`}
            >
              <RotateCcw size={20} strokeWidth={2} aria-hidden />
            </motion.button>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Screen readers: what happened, and the way back (and the hint, once it shows). */}
      <span role="status" aria-live="polite" className="sr-only">
        {ready ? FLIP_ANNOUNCE : ''}
        {showHint ? ` ${FLIP_HINT}` : ''}
      </span>
    </>
  )
}
