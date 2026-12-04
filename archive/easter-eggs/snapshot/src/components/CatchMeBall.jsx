import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useHintLadder } from '../hooks/useHintLadder'
import { DEV_HINT_DELAYS_MS, GOTCHA_CAUGHT, GOTCHA_MISSES, HINT_DELAYS_MS, catchMeHints } from '../utils/eggHints'
import { useDesktopHint } from '../utils/desktopHints'
import { devFlipNow, requestFlip } from '../utils/flip'
import { saveKey, useKeys } from '../utils/keyring'
import { useDevDesktopTest } from '../utils/devEggs'

const HIT = 44 // the focusable button around the 20px ball
const R = HIT / 2
const MENU_BAR = 28

/* ── Personality ───────────────────────────────────────────────────────────
 * The ball idles (bouncing in place), wanders off now and then, and keeps an eye on the pointer:
 *   within AWARE_R it stops and notices (sometimes it teases, sitting still a little longer),
 *   then flees directly away from the pointer, faster the closer it is;
 *   once the pointer is past CALM_R it slows, settles and goes back to playing.
 * Misses (~15% each) and tiredness (over ~20s) slow everything; 5 misses or 30s and it naps.
 */
const WANDER_SPEED = 170 // px/s
const FLEE_MIN = 240
const FLEE_MAX = 680
const LAUNCH_SPEED = 560 // popping out from under the Dock
const AWARE_R = 200 // notices the pointer
const PANIC_R = 80 // too close: no pause, it just goes
const TEASE_PANIC_R = 45 // while teasing it lets you get closer
const FLEE_R = 260 // urgency scale: 0 at this distance, 1 on top of it
const CALM_R = 290 // pointer this far away: settle down
const WALL_AVOID = 140 // walls start steering it from this far
const MISS_SLOW = 0.85
const TIRE_MS = 20000
const MIN_TIRED = 0.3
const NAP_MISSES = 5
const NAP_MS = 30000

/* ── Catching ──────────────────────────────────────────────────────────────
 * A catch means the press is genuinely on the ball: within CATCH_R of where it is now.
 * Positions from the last TRAIL_MS (a few frames) get a smaller allowance, only to cover the
 * ball moving between the frame you saw and the press. Touch gets a little more room for the finger.
 */
const CATCH_R = 20 // ball radius is 10: up to ~10px off its edge
const TRAIL_R = 14
const TOUCH_EXTRA = 10
const TRAIL_MS = 60
const NEAR_MISS_PX = 120 // a press this close that didn't catch counts as a miss

/*
 * When it appears: not on arrival. After a random 25–45s of the desktop being on screen, and only once
 * the visitor has been exploring (a few separate clicks / scrolls / keys / tab returns), it waits for a
 * quiet moment — recently active, but not mid-press, mid-drag or typing — and then shows up.
 * A visitor who has gone idle isn't interrupted: it waits until they're back.
 */
const APPEAR_MIN_MS = 25000
const APPEAR_MAX_MS = 45000
const MIN_BURSTS = 3 // separate bursts of activity before it's allowed to appear
const RECENT_MS = 10000 // last activity at most this long ago…
const QUIET_MS = 800 // …and at least this long ago
const TYPING_QUIET_MS = 2500
const DEV_APPEAR_MIN_MS = 2500 // dev toolbar test: quick, after one interaction
const DEV_APPEAR_MAX_MS = 4000
const DEV_MIN_BURSTS = 1
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart']
const Z_BEHIND_DOCK = 4990 // Dock is 5000
const Z_FRONT = 9000

/** Reduced motion: fixed spots it hops between (fading), as fractions of the play area. */
const RM_SPOTS = [
  [0.2, 0.3],
  [0.78, 0.25],
  [0.5, 0.55],
  [0.14, 0.62],
  [0.86, 0.72],
  [0.4, 0.18],
  [0.64, 0.78],
  [0.3, 0.85],
]

/* ── Little moves (Web Animations keyframes on the ball itself) ─────────── */
const kf = (...frames) => frames.map(([transform, offset]) => (offset == null ? { transform } : { transform, offset }))
const MOVES = {
  hop: [
    kf(
      ['translateY(0) scale(1,1)'],
      ['translateY(1px) scale(1.12,0.88)', 0.15],
      ['translateY(-7px) scale(0.95,1.05)', 0.5],
      ['translateY(0) scale(1.08,0.92)', 0.85],
      ['translateY(0) scale(1,1)'],
    ),
    460,
  ],
  bigHop: [
    kf(
      ['translateY(0) scale(1,1)'],
      ['translateY(2px) scale(1.18,0.84)', 0.15],
      ['translateY(-16px) scale(0.92,1.08)', 0.5],
      ['translateY(0) scale(1.12,0.88)', 0.85],
      ['translateY(0) scale(1,1)'],
    ),
    640,
  ],
  doubleHop: [
    kf(
      ['translateY(0)'],
      ['translateY(-8px)', 0.22],
      ['translateY(0) scale(1.1,0.9)', 0.45],
      ['translateY(-5px)', 0.68],
      ['translateY(0) scale(1.06,0.94)', 0.88],
      ['translateY(0)'],
    ),
    720,
  ],
  squish: [kf(['scale(1,1)'], ['scale(1.24,0.78)', 0.35], ['scale(0.9,1.12)', 0.7], ['scale(1,1)']), 420],
  sway: [
    kf(['translateX(0)'], ['translateX(-3px)', 0.25], ['translateX(3px)', 0.6], ['translateX(-1px)', 0.85], ['translateX(0)']),
    560,
  ],
  look: [
    kf(['translateX(0)'], ['translateX(4px) scale(0.96,1.04)', 0.2], ['translateX(4px) scale(0.96,1.04)', 0.75], ['translateX(0)']),
    900,
  ],
  startle: [
    kf(
      ['translateY(0) scale(1,1)'],
      ['translateY(-5px) scale(0.82,1.22)', 0.35],
      ['translateY(0) scale(1.1,0.9)', 0.7],
      ['translateY(0) scale(1,1)'],
    ),
    260,
  ],
  tease: [
    kf(
      ['translateX(0)'],
      ['translateX(-3px)', 0.12],
      ['translateX(3px)', 0.3],
      ['translateX(-3px)', 0.48],
      ['translateX(3px)', 0.66],
      ['translateY(-4px)', 0.82],
      ['translateX(0)'],
    ),
    820,
  ],
  stride: [
    kf(
      ['translateY(0) scale(1,1)'],
      ['translateY(-8px) scale(0.96,1.04)', 0.45],
      ['translateY(0) scale(1.08,0.92)', 0.9],
      ['translateY(0) scale(1,1)'],
    ),
    240,
  ],
  land: [kf(['scale(1,1)'], ['scale(1.2,0.82)', 0.4], ['scale(1,1)']), 260],
}
const IDLE_MOVES = ['hop', 'hop', 'doubleHop', 'squish', 'sway', 'look', 'bigHop']

/** Speech bubble: fixed bottom-left; each line stays up long enough to read. */
const readMs = (text) => Math.max(2000, 1100 + text.length * 60)

const rand = (a, b) => a + Math.random() * (b - a)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const clamp01 = (v) => Math.min(1, Math.max(0, v))

/** Where it can go: the whole desktop below the menu bar. */
function arena() {
  return { minX: R + 8, maxX: window.innerWidth - R - 8, minY: MENU_BAR + R + 8, maxY: window.innerHeight - R - 8 }
}

/** Home: the Dock's top edge, near its right end (where it pops out). */
function measureHome() {
  const dock = document.querySelector('[data-dock]')
  if (!dock) return null
  const r = dock.getBoundingClientRect()
  return { x: Math.round(r.right - 30), y: Math.round(r.top - 10), dockTop: r.top }
}

/** Unit vector away from (mx, my), bent away from nearby walls so it doesn't run itself into a corner. */
function escapeDir(p, mx, my) {
  const a = arena()
  const d = Math.hypot(p.x - mx, p.y - my) || 1
  const ax = (p.x - mx) / d
  const ay = (p.y - my) / d
  const push = (dist) => 1.6 * clamp01(1 - dist / WALL_AVOID)
  const dx = ax + push(p.x - a.minX) - push(a.maxX - p.x)
  const dy = ay + push(p.y - a.minY) - push(a.maxY - p.y)
  const n = Math.hypot(dx, dy)
  // Cornered head-on: slip out sideways.
  if (n < 0.15) return { x: -ay, y: ax }
  return { x: dx / n, y: dy / n }
}

/** Open desktop windows (topmost first). */
function desktopWindows() {
  return [...document.querySelectorAll('[data-desktop-window]')]
    .map((el) => ({ r: el.getBoundingClientRect(), z: Number(getComputedStyle(el).zIndex) || 0 }))
    .filter((w) => w.r.width > 120 && w.r.height > 120)
    .sort((a, b) => b.z - a.z)
}

const inRect = (r, x, y, pad = 0) => x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad

/** Over an open window (so it doesn't settle on top of what someone is reading)? */
function overWindow(x, y) {
  return desktopWindows().some((w) => inRect(w.r, x, y, 12))
}

/**
 * A place to peek out from behind an open window: one of its sides (or its top edge), at a point no
 * other window covers, with open desktop to hop down onto. Prefers the topmost window — the one being
 * read. Returns null when nothing suits (no windows, or one filling the screen): then it's the Dock.
 */
function findWindowSpot() {
  const a = arena()
  const wins = desktopWindows()
  const onDesktop = (p) => p.x >= a.minX && p.x <= a.maxX && p.y >= a.minY && p.y <= a.maxY
  const free = (p) => onDesktop(p) && !wins.some((w) => inRect(w.r, p.x, p.y, 16))
  for (const w of wins) {
    const r = w.r
    const covered = (p) => wins.some((o) => o.z > w.z && inRect(o.r, p.x, p.y, 4))
    const sides = (Math.random() < 0.5 ? ['right', 'left'] : ['left', 'right']).concat('top')
    for (const side of sides) {
      for (let i = 0; i < 6; i++) {
        let s
        if (side === 'top') {
          const x = r.left + r.width * rand(0.35, 0.85) // clear of the title bar's buttons
          s = {
            hidden: { x, y: r.top + 14 },
            peek: { x, y: r.top - 2 },
            peek2: { x, y: r.top - 7 },
            land: { x: x + rand(-60, 60), y: r.top - rand(70, 110) },
          }
        } else {
          const out = side === 'right' ? 1 : -1
          const edge = side === 'right' ? r.right : r.left
          const y = r.top + Math.max(70, Math.min(r.height - 30, r.height * rand(0.3, 0.75)))
          s = {
            hidden: { x: edge - out * 14, y },
            peek: { x: edge + out * 2, y },
            peek2: { x: edge + out * 7, y },
            land: { x: edge + out * rand(70, 130), y: y + rand(30, 80) },
          }
        }
        if (onDesktop(s.peek2) && !covered(s.peek2) && free(s.land)) return { ...s, side, z: Math.max(1, w.z - 1), rect: r }
      }
    }
  }
  return null
}

/** Is someone typing into a field right now? */
function typingInField() {
  const el = document.activeElement
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

const easeOut = (t) => 1 - (1 - t) ** 3
const easeOutBack = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2

/**
 * GOTCHA — Catch Me If You Can.
 * It turns up as a surprise mid-browsing (25–45s in, once the visitor is exploring, never mid-click or
 * mid-typing): peeking out from behind an open window, then hopping down onto the desktop — or, with no
 * suitable window, from under the Dock. Every visit until it's caught. Once loose it plays; it notices the
 * pointer and runs from it. Catch it (press right on it, or Tab to it + Enter) for the gotcha key —
 * after the GOTCHA lines it's gone for good. Everything it says appears in a speech bubble fixed in the
 * bottom-left corner. Reduced motion: no travelling; it fades between fixed spots, away from the pointer.
 * `active` is false while the lock screen is up.
 */
export default function CatchMeBall({ theme = 'light', active = true }) {
  const keys = useKeys()
  const dev = useDevDesktopTest()
  const devTest = import.meta.env.DEV && dev.test === 'gotcha'
  if (!active) return null
  return (
    <Ball
      key={dev.nonce}
      isDark={theme === 'dark'}
      earned={keys.includes('gotcha') && !devTest}
      devTest={devTest}
      hintKey={dev.nonce}
    />
  )
}

/**
 * The ball's lines, one at a time, each up for `readMs`. At most one line waits; a newer one replaces it.
 * `now` cuts in straight away; a `sticky` line ("zzz") stays until something else is said.
 */
function createSpeaker(setLine) {
  let queue = []
  let busy = false
  let timer = 0
  let count = 0
  function next() {
    clearTimeout(timer)
    const item = queue.shift()
    if (!item) {
      busy = false
      setLine(null)
      return
    }
    count += 1
    setLine({ text: item.text, n: count })
    item.onShow?.()
    busy = !item.sticky
    if (!item.sticky) timer = setTimeout(next, readMs(item.text))
  }
  return {
    say(text, { now = false, sticky = false, onShow } = {}) {
      queue = [{ text, sticky, onShow }]
      if (now || !busy) next()
    },
    stop() {
      clearTimeout(timer)
    },
  }
}

function useSpeech() {
  const [line, setLine] = useState(null) // { text, n }
  const [speaker] = useState(() => createSpeaker(setLine))
  useEffect(() => () => speaker.stop(), [speaker])
  return { line, say: speaker.say }
}

function Ball({ isDark, earned, devTest, hintKey }) {
  const reduceMotion = useReducedMotion()
  const [home, setHome] = useState(null)
  /** hidden → emerge → loose → nap → caught → gone. An already-earned ball starts (and stays) gone. */
  const [phase, setPhase] = useState(earned ? 'gone' : 'hidden')
  const { line, say } = useSpeech()
  const wrapRef = useRef(null)
  const ballRef = useRef(null)
  const pos = useRef({ x: -100, y: -100 })
  const trail = useRef([]) // recent { t, x, y }
  /** Behaviour state, read and written by the animation loop and the press handler. */
  const game = useRef(null)
  const pointer = useRef(null) // last known pointer { x, y }; null once it has left the window
  const homeRef = useRef(null)
  const phaseRef = useRef(phase)
  const gliding = useRef(false)
  const glideRaf = useRef(0)
  const moveAnim = useRef(null)
  /** While appearing: the z-index to sit at (behind its window / the Dock), and the window it peeks from. */
  const [emergeZ, setEmergeZ] = useState(Z_BEHIND_DOCK)
  const emergeRect = useRef(null)
  const appearing = useRef(false)

  useLayoutEffect(() => {
    phaseRef.current = phase
  }, [phase])

  /* ── Helpers (refs only) ─────────────────────────────────────────────────── */

  const place = useCallback((x, y) => {
    pos.current.x = x
    pos.current.y = y
    const t = performance.now()
    const tr = trail.current
    tr.push({ t, x, y })
    while (tr.length > 2 && tr[0].t < t - TRAIL_MS) tr.shift()
    if (wrapRef.current) wrapRef.current.style.transform = `translate3d(${x - R}px, ${y - R}px, 0)`
  }, [])

  /** Plays one of MOVES on the ball (replacing the previous one). Reduced motion: a soft pulse at most. */
  const move = useCallback(
    (name) => {
      const el = ballRef.current
      if (!el) return
      moveAnim.current?.cancel()
      if (reduceMotion) {
        moveAnim.current = el.animate([{ opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], { duration: 600 })
        return
      }
      const [frames, duration] = MOVES[name]
      moveAnim.current = el.animate(frames, { duration, easing: 'ease-out' })
    },
    [reduceMotion],
  )

  const fadeIn = useCallback(() => {
    wrapRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
  }, [])

  /** Moves the ball smoothly to (x, y); reduced motion: there at once, with a fade. */
  const glide = useCallback(
    (x, y, ms, then, ease = easeOut) => {
      cancelAnimationFrame(glideRaf.current)
      if (reduceMotion || ms <= 0) {
        place(x, y)
        fadeIn()
        then?.()
        return
      }
      gliding.current = true
      const from = { x: pos.current.x, y: pos.current.y }
      const start = performance.now()
      const step = (now) => {
        const t = Math.min(1, (now - start) / ms)
        const k = ease(t)
        place(from.x + (x - from.x) * k, from.y + (y - from.y) * k)
        if (t < 1) {
          glideRaf.current = requestAnimationFrame(step)
        } else {
          gliding.current = false
          then?.()
        }
      }
      glideRaf.current = requestAnimationFrame(step)
    },
    [reduceMotion, place, fadeIn],
  )

  /* ── Home on the Dock ───────────────────────────────────────────────────── */

  useEffect(() => {
    let raf = 0
    const update = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const h = measureHome()
        if (!h) return
        homeRef.current = h
        setHome((prev) => (prev && prev.x === h.x && prev.y === h.y ? prev : h))
      })
    }
    update()
    const dock = document.querySelector('[data-dock]')
    const ro = dock && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(dock)
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  /** Hidden: tucked below the screen, under the Dock. */
  useLayoutEffect(() => {
    if (phase === 'hidden' && home && !gliding.current && !appearing.current) place(home.x, window.innerHeight + R + 4)
  }, [phase, home, place])

  useEffect(() => () => cancelAnimationFrame(glideRaf.current), [])

  /* ── Where the pointer is (mouse and pen hover; touch only while a finger is down) ── */

  useEffect(() => {
    if (phase === 'gone' || phase === 'caught') return undefined
    let touchClear = 0
    const onMove = (e) => {
      clearTimeout(touchClear)
      pointer.current = { x: e.clientX, y: e.clientY }
    }
    const onUp = (e) => {
      if (e.pointerType !== 'touch') return
      touchClear = setTimeout(() => {
        pointer.current = null
      }, 500)
    }
    const onOut = (e) => {
      if (!e.relatedTarget) pointer.current = null
    }
    const onBlur = () => {
      pointer.current = null
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    window.addEventListener('pointercancel', onUp, { passive: true })
    window.addEventListener('pointerout', onOut, { passive: true })
    window.addEventListener('blur', onBlur)
    return () => {
      clearTimeout(touchClear)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('pointerout', onOut)
      window.removeEventListener('blur', onBlur)
    }
  }, [phase])

  /* ── First appearance: later, mid-browsing — from behind a window, or from under the Dock ── */

  /** Waiting to appear, or mid-appearance (the sequence below runs across both). */
  const waiting = phase === 'hidden' || phase === 'emerge'
  const hasHome = !!home

  useEffect(() => {
    if (!waiting || !hasHome) return undefined
    const ids = []
    const later = (ms, fn) => ids.push(setTimeout(fn, ms))
    const delay = devTest ? rand(DEV_APPEAR_MIN_MS, DEV_APPEAR_MAX_MS) : rand(APPEAR_MIN_MS, APPEAR_MAX_MS)
    const needBursts = devTest ? DEV_MIN_BURSTS : MIN_BURSTS

    const launch = (vx, vy) => {
      game.current = {
        misses: 0,
        elapsed: 0,
        mode: 'settle', // skids to a stop, then starts playing
        vx,
        vy,
        until: 0,
        nextMove: 0,
        target: null,
        tease: false,
        dart: null, // a press to run from (set by a miss or a nearby tap)
      }
      emergeRect.current = null
      appearing.current = false
      setEmergeZ(Z_FRONT)
      setPhase('loose')
    }

    /** Peeks from under the Dock (a blurry glimpse behind it), then pops out over the top. */
    const fromDock = () => {
      const h = homeRef.current
      setEmergeZ(Z_BEHIND_DOCK)
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6 // up and away, off the Dock
      const go = () => launch(Math.cos(angle) * LAUNCH_SPEED, Math.sin(angle) * LAUNCH_SPEED)
      if (reduceMotion) {
        later(30, () => {
          setPhase('emerge')
          say('Catch me if you can.')
          glide(h.x, h.y - 50, 0, go)
        })
        return
      }
      later(30, () => {
        glide(h.x, h.dockTop + 26, 260, () => later(160, () => glide(h.x, window.innerHeight + R + 4, 240)))
      })
      later(1700, () => {
        setPhase('emerge')
        say('Catch me if you can.')
        place(h.x, window.innerHeight + R + 4)
        glide(
          h.x,
          h.y - 48,
          460,
          () => {
            move('land')
            go()
          },
          easeOutBack,
        )
      })
    }

    /** Peeks out from behind a window's edge — twice — then hops down onto the desktop. */
    const fromWindow = (s) => {
      emergeRect.current = s.rect
      setEmergeZ(s.z) // just behind that window
      setPhase('emerge')
      const dx = s.land.x - s.peek.x
      const dy = s.land.y - s.peek.y
      const d = Math.hypot(dx, dy) || 1
      const go = () => launch((dx / d) * 200, (dy / d) * 200)
      if (reduceMotion) {
        later(30, () => {
          setEmergeZ(Z_FRONT)
          say('Catch me if you can.')
          glide(s.land.x, s.land.y, 0, go)
        })
        return
      }
      // Wait a beat for it to be behind the window before moving it there.
      later(60, () => {
        place(s.hidden.x, s.hidden.y)
        glide(s.peek.x, s.peek.y, 300, () => {
          move('look')
          later(650, () =>
            glide(s.hidden.x, s.hidden.y, 220, () =>
              later(600, () =>
                glide(s.peek2.x, s.peek2.y, 200, () => {
                  move('startle')
                  later(380, () => {
                    setEmergeZ(Z_FRONT) // out from behind it now
                    say('Catch me if you can.')
                    move('bigHop')
                    glide(s.land.x, s.land.y, 520, () => {
                      move('land')
                      go()
                    })
                  })
                }),
              ),
            ),
          )
        })
      })
    }

    const appear = () => {
      appearing.current = true
      const spot = findWindowSpot()
      if (spot) fromWindow(spot)
      else fromDock()
    }

    // Activity: separate bursts of clicking, scrolling, typing or coming back to the tab.
    let visibleMs = 0
    let bursts = 0
    let lastAct = -Infinity
    let lastKey = -Infinity
    let pressing = false
    let lastTick = performance.now()
    const onActivity = (e) => {
      const now = performance.now()
      if (now - lastAct > 1000) bursts += 1
      lastAct = now
      if (e.type === 'keydown') lastKey = now
      if (e.type === 'pointerdown') pressing = true
    }
    const onRelease = () => {
      pressing = false
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onActivity({ type: 'visible' })
    }
    const poll = setInterval(() => {
      const now = performance.now()
      if (document.visibilityState === 'visible') visibleMs += Math.min(1000, now - lastTick)
      lastTick = now
      if (visibleMs < delay || bursts < needBursts) return
      const since = now - lastAct
      // Idle → wait for them to come back. Busy right now (pressing, dragging, typing) → wait a moment.
      if (since > RECENT_MS || since < QUIET_MS || pressing) return
      if (now - lastKey < TYPING_QUIET_MS || typingInField()) return
      clearInterval(poll)
      appear()
    }, 400)

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { capture: true, passive: true }))
    window.addEventListener('pointerup', onRelease, true)
    window.addEventListener('pointercancel', onRelease, true)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearInterval(poll)
      ids.forEach(clearTimeout)
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity, { capture: true }))
      window.removeEventListener('pointerup', onRelease, true)
      window.removeEventListener('pointercancel', onRelease, true)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [waiting, hasHome, devTest, reduceMotion, glide, place, say, move])

  /* ── Loose on the desktop ───────────────────────────────────────────────── */

  useEffect(() => {
    if (phase !== 'loose') return undefined
    const g = game.current
    const p = pos.current
    let raf = 0
    let last = performance.now()

    const startIdle = (now) => {
      // Never settles on top of an open window: hops off to open desktop instead.
      if (overWindow(p.x, p.y)) {
        startWander(now)
        return
      }
      g.mode = 'idle'
      // Now and then it just sits there a while, daring you.
      g.until = now + (Math.random() < 0.25 ? rand(2200, 3400) : rand(900, 2000))
      g.nextMove = now + rand(150, 500)
    }
    const startWander = (now) => {
      const a = arena()
      let t
      // Somewhere a little way off, on open desktop (not over a window) when there is any.
      for (let i = 0; i < 14; i++) {
        t = { x: rand(a.minX + 40, a.maxX - 40), y: rand(a.minY + 40, a.maxY - 40) }
        if (Math.hypot(t.x - p.x, t.y - p.y) > 180 && !overWindow(t.x, t.y)) break
      }
      g.mode = 'wander'
      g.target = t
      g.nextMove = now
    }
    const notice = (now, d, factor) => {
      g.mode = 'notice'
      g.tease = d > 110 && Math.random() < 0.35
      // Tired / slowed down: a little slower on the uptake too.
      const slack = 1 + (1 - factor) * 0.8
      g.until = now + (d < PANIC_R ? 60 : g.tease ? rand(650, 1100) : rand(160, 340)) * slack
      move(g.tease ? 'tease' : 'startle')
    }
    const flee = () => {
      g.mode = 'flee'
      g.nextMove = 0
    }
    const steer = (dx, dy, speed, dt, k) => {
      const blend = Math.min(1, k * dt)
      g.vx += (dx * speed - g.vx) * blend
      g.vy += (dy * speed - g.vy) * blend
    }
    const damp = (dt, k) => {
      const f = Math.exp(-k * dt)
      g.vx *= f
      g.vy *= f
    }

    /** Reduced motion: fade to the spot furthest from `from` (or any other spot). */
    const hopAway = (from) => {
      const a = arena()
      const spots = RM_SPOTS.map(([fx, fy]) => ({
        x: a.minX + (a.maxX - a.minX) * fx,
        y: a.minY + (a.maxY - a.minY) * fy,
      })).filter((s) => Math.hypot(s.x - p.x, s.y - p.y) > 60)
      const far = (s) => Math.hypot(s.x - from.x, s.y - from.y)
      const s = from ? spots.reduce((best, s2) => (far(s2) > far(best) ? s2 : best)) : pick(spots)
      place(s.x, s.y)
      fadeIn()
    }

    /** Naps in the nearest corner, except bottom-left, where the speech bubble lives. */
    const nap = () => {
      const a = arena()
      const corners = [
        [a.minX + 16, a.minY + 16],
        [a.maxX - 16, a.minY + 16],
        [a.maxX - 16, a.maxY - 16],
      ]
      const [x, y] = corners.reduce((best, c) =>
        Math.hypot(c[0] - p.x, c[1] - p.y) < Math.hypot(best[0] - p.x, best[1] - p.y) ? c : best,
      )
      setPhase('nap')
      glide(x, y, 900, () => {
        move('land')
        say('zzz', { sticky: true })
      })
    }

    const tickReduced = (now, d, m, factor) => {
      if (g.dart) {
        hopAway(g.dart)
        g.dart = null
        g.mode = 'idle'
        g.until = now + 700
        return
      }
      if (m && d < AWARE_R) {
        if (g.mode !== 'notice') {
          g.mode = 'notice'
          g.until = now + rand(250, 500) * (1 + (1 - factor))
          move('startle')
        } else if (now >= g.until) {
          hopAway(m)
          g.mode = 'idle'
          g.until = now + rand(5000, 8000)
        }
        return
      }
      if (g.mode !== 'idle') {
        g.mode = 'idle'
        g.until = now + rand(5000, 8000)
      }
      if (now >= g.nextMove) {
        move('hop')
        g.nextMove = now + rand(1500, 3000)
      }
      if (now >= g.until) {
        hopAway(null)
        g.until = now + rand(5000, 8000)
      }
    }

    const tickMoving = (now, dt, d, m, factor) => {
      if (g.dart) {
        // A miss / a tap nearby: dart straight away from it.
        const dir = escapeDir(p, g.dart.x, g.dart.y)
        g.vx = dir.x * FLEE_MAX * factor
        g.vy = dir.y * FLEE_MAX * factor
        g.dart = null
        flee()
        move('stride')
      }
      switch (g.mode) {
        case 'idle':
        case 'wander':
          if (m && d < AWARE_R) {
            notice(now, d, factor)
            break
          }
          if (g.mode === 'idle') {
            damp(dt, 10)
            if (now >= g.nextMove) {
              move(pick(IDLE_MOVES))
              g.nextMove = now + rand(450, 1300)
            }
            if (now >= g.until) startWander(now)
          } else {
            const dx = g.target.x - p.x
            const dy = g.target.y - p.y
            const dist = Math.hypot(dx, dy) || 1
            steer(dx / dist, dy / dist, WANDER_SPEED * Math.max(0.5, factor), dt, 4)
            if (now >= g.nextMove) {
              move('stride')
              g.nextMove = now + rand(280, 400)
            }
            if (dist < 24) startIdle(now)
          }
          break
        case 'notice':
          damp(dt, 14)
          if (!m || d > CALM_R) {
            move('hop')
            startIdle(now)
          } else if (d < (g.tease ? TEASE_PANIC_R : PANIC_R) || now >= g.until) {
            flee()
          }
          break
        case 'flee': {
          if (!m || d > CALM_R) {
            g.mode = 'settle'
            break
          }
          const urgency = clamp01(1 - d / FLEE_R)
          const dir = escapeDir(p, m.x, m.y)
          steer(dir.x, dir.y, (FLEE_MIN + (FLEE_MAX - FLEE_MIN) * urgency) * factor, dt, 9)
          if (now >= g.nextMove) {
            move('stride')
            g.nextMove = now + rand(200, 280)
          }
          break
        }
        case 'settle':
        default:
          if (m && d < AWARE_R) {
            if (d < PANIC_R) flee()
            else notice(now, d, factor)
            break
          }
          damp(dt, 3)
          if (Math.hypot(g.vx, g.vy) < 25) {
            move('land')
            startIdle(now)
          }
      }

      // Move, bouncing softly off the edges of the desktop.
      const a = arena()
      let x = p.x + g.vx * dt
      let y = p.y + g.vy * dt
      if (x < a.minX || x > a.maxX) {
        x = Math.min(a.maxX, Math.max(a.minX, x))
        if (Math.abs(g.vx) > 150) move('squish')
        g.vx = (x <= a.minX ? 1 : -1) * Math.abs(g.vx) * 0.6
      }
      if (y < a.minY || y > a.maxY) {
        y = Math.min(a.maxY, Math.max(a.minY, y))
        if (Math.abs(g.vy) > 150) move('squish')
        g.vy = (y <= a.minY ? 1 : -1) * Math.abs(g.vy) * 0.6
      }
      place(x, y)
    }

    const tick = (now) => {
      const dt = Math.min(50, now - last) / 1000
      last = now
      g.elapsed += dt * 1000
      if (g.misses >= NAP_MISSES || g.elapsed >= NAP_MS) {
        nap()
        return
      }
      const tired = Math.max(MIN_TIRED, 1 - ((1 - MIN_TIRED) * g.elapsed) / TIRE_MS)
      const factor = MISS_SLOW ** g.misses * tired
      const m = pointer.current
      const d = m ? Math.hypot(p.x - m.x, p.y - m.y) : Infinity
      if (reduceMotion) tickReduced(now, d, m, factor)
      else tickMoving(now, dt, d, m, factor)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, reduceMotion, place, fadeIn, glide, say, move])

  /* ── Catching ───────────────────────────────────────────────────────────── */

  /** The GOTCHA sequence. When "gotcha." appears the key is saved and the ball pops out of existence. */
  const catchIt = useCallback(() => {
    if (!['emerge', 'loose', 'nap'].includes(phaseRef.current)) return
    cancelAnimationFrame(glideRaf.current)
    gliding.current = false
    phaseRef.current = 'caught'
    setPhase('caught')
    moveAnim.current?.cancel()
    if (!reduceMotion) {
      ballRef.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }], {
        duration: 320,
        easing: 'ease-out',
      })
    }
    say(GOTCHA_CAUGHT[0], { now: true })
    say(GOTCHA_CAUGHT[1], {
      onShow: () => {
        saveKey('gotcha')
        const el = ballRef.current
        const vanish = el?.animate(
          reduceMotion
            ? [{ opacity: 1 }, { opacity: 0 }]
            : [
                { opacity: 1, transform: 'scale(1)' },
                { opacity: 1, transform: 'scale(1.3)', offset: 0.35 },
                { opacity: 0, transform: 'scale(0)' },
              ],
          { duration: reduceMotion ? 200 : 320, easing: 'ease-in', fill: 'forwards' },
        )
        // Gone — and Side A is over: the desktop flips next (the dev test flips every time).
        const done = () => {
          setPhase('gone')
          if (devTest) devFlipNow()
          else requestFlip()
        }
        if (vanish) vanish.onfinish = done
        else done()
      },
    })
  }, [reduceMotion, say, devTest])

  /**
   * One listener for every press while it's catchable (mouse, pen and touch all arrive as pointer
   * events). A catch needs the press right on the ball; otherwise a press nearby is a miss, and a
   * tap a little further off still makes it run. A catching press doesn't click what's underneath.
   */
  useEffect(() => {
    if (phase !== 'emerge' && phase !== 'loose' && phase !== 'nap') return undefined
    const onDown = (e) => {
      if (e.button > 0) return
      // Peeking from behind a window: presses on that window (its edge, its resize handle) are the window's.
      if (phaseRef.current === 'emerge' && emergeRect.current && inRect(emergeRect.current, e.clientX, e.clientY)) return
      const touchy = e.pointerType === 'touch' || e.pointerType === 'pen'
      const extra = touchy ? TOUCH_EXTRA + Math.min(6, (e.width || 0) / 6) : 0
      const now = performance.now()
      const p = pos.current
      const here = Math.hypot(e.clientX - p.x, e.clientY - p.y)
      let hit = here <= CATCH_R + extra
      if (!hit) {
        hit = trail.current.some(
          (s) => s.t >= now - TRAIL_MS && Math.hypot(e.clientX - s.x, e.clientY - s.y) <= TRAIL_R + extra,
        )
      }
      if (hit) {
        e.preventDefault()
        e.stopPropagation()
        // Swallow the click that follows this press so nothing underneath opens.
        const swallow = (ev) => {
          ev.preventDefault()
          ev.stopPropagation()
        }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 600)
        catchIt()
        return
      }
      const g = game.current
      if (phaseRef.current !== 'loose' || !g) return
      if (here <= NEAR_MISS_PX) {
        g.misses += 1
        say(GOTCHA_MISSES[(g.misses - 1) % GOTCHA_MISSES.length])
        g.dart = { x: e.clientX, y: e.clientY }
      } else if (touchy && here <= AWARE_R) {
        g.dart = { x: e.clientX, y: e.clientY } // touch can't hover: a tap nearby is how it notices you
      }
    }
    window.addEventListener('pointerdown', onDown, true)
    return () => window.removeEventListener('pointerdown', onDown, true)
  }, [phase, catchIt, say])

  /** Keyboard / assistive tech: Enter or Space on the focused ball catches it (pointer presses are handled above). */
  const onClick = (e) => {
    if (e.detail === 0) catchIt()
  }

  /* ── Hints: a caption above the Dock until it's caught ──────────────────── */

  const playing = phase !== 'gone' && phase !== 'caught'
  const { level } = useHintLadder({
    active: (phase === 'loose' || phase === 'nap') && !!home, // only once it has shown up
    resetKey: hintKey,
    delays: devTest ? DEV_HINT_DELAYS_MS : HINT_DELAYS_MS,
  })
  const hintSlot = useDesktopHint('ball', playing && level > 0) // only one desktop hint shows at a time
  const hint = hintSlot ? catchMeHints()[level - 1] : null

  if (!home || (phase === 'gone' && !line)) return null

  const hidden = phase === 'hidden'
  const label = phase === 'nap' ? 'Sleeping ball. Press to catch it.' : 'Bouncing ball. Press to catch it.'

  const bubbleCls = isDark
    ? 'border-white/12 bg-[#2E3137] text-[#F9F9F7] shadow-[0_10px_26px_rgba(0,0,0,0.35)]'
    : 'border-[#23262D]/12 bg-white text-[#23262D] shadow-[0_10px_26px_rgba(35,38,45,0.16)]'
  const tailCls = isDark ? 'border-white/12 bg-[#2E3137]' : 'border-[#23262D]/12 bg-white'
  const captionCls = isDark
    ? 'border-white/10 bg-[#2E3137]/90 text-[#F9F9F7]/80'
    : 'border-[#23262D]/10 bg-white/90 text-[#23262D]/70'

  return (
    <>
      {/* Hint caption above the Dock (fixed; never follows the ball). */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed z-[9000] -translate-x-1/2 -translate-y-full"
        style={{ left: home.x, top: home.y - 16 }}
      >
        <AnimatePresence mode="wait">
          {hint ? (
            <motion.p
              key={hint}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.2 }}
              className={`whitespace-nowrap rounded-md border px-2 py-1 text-[12px] leading-none backdrop-blur-sm ${captionCls}`}
            >
              {hint}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>

      {/* The ball. Behind the Dock while hidden / popping out, in front once loose; removed once caught. */}
      {phase !== 'gone' ? (
        <div
          ref={wrapRef}
          className="pointer-events-none fixed left-0 top-0 will-change-transform"
          style={{ width: HIT, height: HIT, zIndex: hidden || phase === 'emerge' ? emergeZ : Z_FRONT }}
        >
          <button
            type="button"
            aria-label={label}
            aria-hidden={hidden || undefined}
            tabIndex={hidden ? -1 : 0}
            onClick={onClick}
            className="pointer-events-auto flex h-full w-full cursor-pointer touch-none select-none items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#82ADB5]"
          >
            <span
              ref={ballRef}
              aria-hidden
              className={`block h-5 w-5 rounded-full border-[1.5px] bg-[#FEF0BC] ${
                isDark ? 'border-[#F9F9F7]/85' : 'border-[#23262D]'
              }`}
              style={{ boxShadow: 'inset -3px -3px 0 rgba(35,38,45,0.10), 0 2px 6px rgba(35,38,45,0.18)' }}
            />
          </button>
        </div>
      ) : null}

      {/* Speech bubble, fixed bottom-left: the ball's voice, readable while it keeps moving. */}
      <div className="pointer-events-none fixed bottom-12 left-5 z-[9000]">
        <AnimatePresence mode="wait">
          {line ? (
            <motion.div
              key={line.n}
              aria-hidden
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, rotate: -4, y: 6 }}
              animate={{ opacity: 1, scale: 1, rotate: -1.5, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={reduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 520, damping: 22 }}
              style={{ transformOrigin: '0% 100%' }}
              className="relative mb-2"
            >
              <span
                className={`relative z-[1] block min-w-[64px] whitespace-nowrap rounded-[20px] rounded-bl-md border px-4 py-2.5 text-center text-[15px] font-medium leading-snug ${bubbleCls} ${
                  line.text === 'zzz' ? 'italic tracking-widest opacity-75' : ''
                }`}
              >
                {line.text}
              </span>
              {/* little tail */}
              <span
                aria-hidden
                className={`absolute -bottom-[6px] left-[5px] h-3 w-3 rotate-45 border-b border-r ${tailCls}`}
                style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
              />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {line && line.text !== 'zzz' ? line.text : ''}
      </span>
    </>
  )
}
