import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { KEYS, clearKeys, matchKey, saveKey, useKeys } from '../utils/keyring'
import { ALWAYS_ON, featuredForVisit, pickFeatured } from '../utils/featured'
import { joinNetwork, resetNetwork } from '../utils/network'
import { hasSeenWelcome, isReturningVisitor, markVisited, markWelcomeSeen } from '../utils/visitor'
import NetworkMenu from './NetworkMenu'
import { ThemeToggle } from './TopStatusBar'
import { useHintLadder } from '../hooks/useHintLadder'
import {
  DEV_HINT_DELAYS_MS,
  FIELD_CLEARED_CLUE,
  HINT_DELAYS_MS,
  lockHints,
  lockWrongAttempt,
} from '../utils/eggHints'
import EasterEggDevToolbar from './EasterEggDevToolbar'
import { setDevDesktopTest } from '../utils/devEggs'
import { enterSandbox } from '../utils/devSandbox'
import { devFlipNow, devResetFlip } from '../utils/flip'
import { WatermelonIcon } from './keyIcons'

const USER_NAME = 'Mayar Alquwayfili'
const EASE_OUT = [0.22, 1, 0.36, 1]
/** Pause on the success line before the existing exit animation runs. */
const KEY_ACCEPTED_DELAY_MS = 1100
/** Welcome title: 0.5s fade-in + ~1.2s hold, then it lifts away into the lock screen. */
const WELCOME_MS = 1700
const WELCOME_REDUCED_MS = 1300
/** Lock screen content waits for the title's exit before rising in. */
const AFTER_WELCOME_DELAY = 0.3
/** Which unearned egg the lock screen's hint line nudges toward when the visitor hasn't picked one. */
const HINT_ORDER = ['watermelon', 'sparkle', 'coffee', 'mayar']

function formatLockDate(d) {
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long' })
  const month = d.toLocaleDateString('en-GB', { month: 'long' })
  return `${weekday}, ${d.getDate()} ${month}`
}

const pad2 = (n) => String(n).padStart(2, '0')

/** 24h — matches the menu-bar clock in TopStatusBar. */
function formatLockTime(d) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/**
 * #C0FFEE o'clock — clicking the clock cycles its format:
 * 24h → 12h → the time as a hex colour (glow follows) → #C0FFEE ("coffee").
 */
const CLOCK_MODES = ['24h', '12h', 'hex', 'coffee']

function clockFace(d, mode) {
  if (mode === '12h') {
    const h = d.getHours() % 12 || 12
    return { main: `${h}:${pad2(d.getMinutes())}`, suffix: d.getHours() < 12 ? 'am' : 'pm' }
  }
  if (mode === 'hex') {
    const hex = `#${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`
    return { main: hex, glow: hex }
  }
  if (mode === 'coffee') {
    return { main: '#C0FFEE', glow: '#C0FFEE', caption: 'my favourite time of day.' }
  }
  return { main: formatLockTime(d) }
}

/**
 * Fixed-size avatar slot. With no `src` it renders an intentional empty teal circle;
 * pass an image (e.g. the personal logo) and it fills the same circle — layout never shifts.
 * Fill is opaque (dark = teal 15% flattened over #23262D) so the sticky note can hide behind it.
 */
function LockAvatar({ src, isDark }) {
  const fill = isDark ? 'bg-[#384149]' : 'bg-[#F9F9F7]'
  const ring = isDark ? 'border-[#ACDEE7]/55' : 'border-[#82ADB5]/70'
  return (
    <div
      className={`relative z-10 h-[88px] w-[88px] shrink-0 overflow-hidden rounded-full border-[1.5px] ${ring} ${fill}`}
      aria-hidden
    >
      {src ? (
        <img
          src={src}
          alt=""
          draggable={false}
          className="block h-full w-full object-cover"
          width={88}
          height={88}
        />
      ) : null}
    </div>
  )
}

/** The finished tasks on the sticky note (kept in sync with NOTE_CROSSED_OUT in utils/eggHints). */
const NOTE_DONE = ['reply to emails', 'fix kerning', 'buy oat milk']

/**
 * SPARKLE — the ✦ after "add more". Hovering it (mouse), focusing it (keyboard) or tapping it (touch)
 * writes the word `sparkle` next to it in the same pencil, left to right; it fades back to a faint
 * trace when the pointer or focus leaves. Once the key is earned the word stays, circled.
 */
function StarReveal({ earned, reduceMotion }) {
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [seen, setSeen] = useState(false)
  const shown = earned || hover || focused || pinned
  const reveal = () => setSeen(true)

  return (
    <span className="relative inline-block whitespace-nowrap">
      <button
        type="button"
        aria-label="A small star, scribbled"
        aria-expanded={shown}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return
          setHover(true)
          reveal()
        }}
        onPointerLeave={() => setHover(false)}
        onFocus={(e) => {
          if (!e.currentTarget.matches(':focus-visible')) return
          setFocused(true)
          reveal()
        }}
        onBlur={() => setFocused(false)}
        onClick={(e) => {
          // A tap reveals the word instead of closing the note.
          e.stopPropagation()
          setPinned((p) => !p)
          reveal()
        }}
        className="-mx-1 cursor-help rounded-sm px-1 outline-none focus-visible:ring-2 focus-visible:ring-[#82ADB5]"
      >
        ✦
      </button>
      <motion.span
        aria-hidden
        className="ml-1 inline-block"
        initial={false}
        animate={
          shown
            ? { opacity: 1, clipPath: 'inset(0 0% 0 0)' }
            : seen
              ? { opacity: 0.12, clipPath: 'inset(0 0% 0 0)' } // a faint trace, like an erased word
              : { opacity: 0, clipPath: reduceMotion ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)' }
        }
        transition={{
          duration: reduceMotion ? 0.2 : shown ? 0.4 : 0.3,
          ease: shown ? 'linear' : EASE_OUT,
        }}
      >
        sparkle
      </motion.span>
      <span role="status" aria-live="polite" className="sr-only">
        {shown && !earned ? 'It says sparkle.' : ''}
      </span>
      {earned ? (
        <svg
          aria-hidden
          viewBox="0 0 100 40"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -inset-x-2 -inset-y-1 h-[calc(100%+8px)] w-[calc(100%+16px)] overflow-visible"
        >
          <path
            d="M 8 22 C 6 6, 70 2, 92 14 C 102 22, 84 38, 46 37 C 14 36, 2 26, 14 12"
            fill="none"
            stroke="#23262D"
            strokeOpacity="0.55"
            strokeWidth="2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
    </span>
  )
}

/**
 * Sticky Note — a butter corner peeks from behind the avatar. Pull it (drag), click, tap,
 * or Enter/Space to slide out a to-do list. Once the `sparkle` key is earned the note stays out
 * with its last line circled (the trace).
 */
function StickyNote({ isDark, open, earned, onToggle, reduceMotion }) {
  const focusRing = isDark
    ? 'focus-visible:ring-[#ACDEE7] focus-visible:ring-offset-[#23262D]'
    : 'focus-visible:ring-[#82ADB5] focus-visible:ring-offset-[#F9F9F7]'
  const draggedRef = useRef(false)

  return (
    <>
      <motion.button
        type="button"
        aria-label={open ? 'Tuck the note back behind the avatar' : 'Something is stuck behind the avatar'}
        aria-expanded={open}
        onClick={() => {
          if (draggedRef.current) {
            draggedRef.current = false
            return
          }
          onToggle(!open)
        }}
        drag={!open}
        dragConstraints={{ top: 0, left: 0, right: 36, bottom: 36 }}
        dragElastic={0.25}
        dragSnapToOrigin
        onDragStart={() => {
          draggedRef.current = true
        }}
        onDragEnd={(_, info) => {
          if (info.offset.x + info.offset.y > 16) onToggle(true)
        }}
        whileHover={reduceMotion || open ? undefined : { x: 2, y: -2, rotate: 18 }}
        className={`absolute -right-[7px] -top-[3px] z-0 h-[22px] w-[22px] rotate-[12deg] cursor-grab touch-none rounded-[3px] bg-[#FEF0BC] shadow-[0_1px_2px_rgba(35,38,45,0.18)] outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-offset-2 ${focusRing}`}
      />
      {open ? (
        <motion.div
          role="note"
          aria-label="Handwritten to-do list"
          onClick={() => onToggle(false)}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -44, y: 10, scale: 0.55, rotate: -6 }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0, y: 0, scale: 1, rotate: 5 }}
          transition={{ duration: reduceMotion ? 0.2 : 0.45, ease: EASE_OUT }}
          className="absolute left-[calc(100%+10px)] -top-9 z-20 w-[180px] cursor-pointer select-text rounded-[3px] bg-[#FEF0BC] px-3.5 pb-3 pt-2.5 text-left font-['Caveat'] text-[21px] font-bold leading-[1.05] text-[#23262D] shadow-[0_10px_24px_rgba(35,38,45,0.22),0_1px_3px_rgba(35,38,45,0.18)]"
        >
          <p className="mb-0.5">today:</p>
          {NOTE_DONE.map((line) => (
            <p key={line} className="line-through decoration-[1.5px]">
              {line}
            </p>
          ))}
          <p>
            add more <StarReveal earned={earned} reduceMotion={reduceMotion} />
          </p>
        </motion.div>
      ) : null}
    </>
  )
}

/**
 * WATERMELON utility-bar button. Hover (or keyboard focus) shows a small tooltip;
 * clicking hides it and asks the lock screen to hint `water` in the field's placeholder.
 */
function WatermelonButton({ isDark, onClick }) {
  const [tip, setTip] = useState(false)
  const tipId = useId()
  const hover = isDark ? 'hover:bg-[#FEF0BC]/15' : 'hover:bg-[#FEF0BC]/40'
  const tipCls = isDark
    ? 'border-white/10 bg-[#2E3137] text-[#F9F9F7] shadow-[0_8px_20px_rgba(0,0,0,0.3)]'
    : 'border-[#23262D]/10 bg-white text-[#23262D] shadow-[0_8px_20px_rgba(35,38,45,0.12)]'
  return (
    <div className="relative flex items-center">
      <button
        type="button"
        aria-label="Watermelon"
        aria-describedby={tip ? tipId : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') setTip(true)
        }}
        onPointerLeave={() => setTip(false)}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) setTip(true)
        }}
        onBlur={() => setTip(false)}
        onClick={() => {
          setTip(false)
          onClick?.()
        }}
        className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#82ADB5] ${hover}`}
      >
        <WatermelonIcon className="h-4 w-4" />
      </button>
      {tip ? (
        <span
          id={tipId}
          role="tooltip"
          className={`pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-['Caveat'] text-[17px] font-bold leading-none ${tipCls}`}
        >
          A slice of summer.
        </span>
      ) : null}
    </div>
  )
}

/** Trace for the `coffee` key — a faint mug ring left in the corner. */
function CoffeeRing({ isDark }) {
  const ink = isDark ? '#F9F9F7' : '#23262D'
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className="pointer-events-none absolute bottom-[9vh] left-[6vw] h-[84px] w-[84px] rotate-[-14deg]"
    >
      <ellipse cx="50" cy="50" rx="40" ry="38.5" fill="none" stroke={ink} strokeOpacity="0.03" strokeWidth="6" />
      <path
        d="M 22 22 A 40 38.5 0 0 1 88 40"
        fill="none"
        stroke={ink}
        strokeOpacity="0.045"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M 18 66 A 36 35 0 0 0 76 82"
        fill="none"
        stroke={ink}
        strokeOpacity="0.025"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * Full-viewport welcome + lock screen shown before the desktop.
 * Sits above TopStatusBar (z 9999) and below OfflineOverlay (z 10050).
 * Parent wraps it in <AnimatePresence> so the exit animation plays on unlock.
 *
 * Two stages: 'welcome' (a large title, once per session) → 'lock' (clock, identity, field, utility bar).
 * Entry: Enter in an empty field, Skip, or a matching Easter-egg key (utils/keyring), which always unlocks.
 * Every route into the Desktop marks the visitor as returning (utils/visitor).
 */
export default function LockScreen({
  uiTheme = 'light',
  onUnlock,
  onToggleTheme,
  isOffline = false,
  avatarSrc = null,
}) {
  const isDark = uiTheme === 'dark'
  const reduceMotion = useReducedMotion()
  const [stage, setStage] = useState(() => (hasSeenWelcome() ? 'lock' : 'welcome'))
  const [greeting] = useState(() => (isReturningVisitor() ? 'We meet again.' : 'Hello, Stranger.'))
  const [fromWelcome] = useState(() => stage === 'welcome')
  const isLockStage = stage === 'lock'
  const [netOpen, setNetOpen] = useState(false)
  /** WATERMELON: the placeholder reads `water` until the key is earned; the icon brings it back after that. */
  const [waterPlaceholder, setWaterPlaceholder] = useState(false)
  const [now, setNow] = useState(() => new Date())
  /** Shared, live keyring (utils/keyring) — the Wi-Fi menu and the menu-bar collection read the same list. */
  const keys = useKeys()
  const [clockMode, setClockMode] = useState(0)
  const [noteOpen, setNoteOpen] = useState(() => keys.includes('sparkle'))
  const [password, setPassword] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [accepted, setAccepted] = useState(false)
  /** Hints: the egg the visitor last touched (clock, note, Wi-Fi, watermelon), and what they've discovered. */
  const [engaged, setEngaged] = useState(null)
  const [noteSeen, setNoteSeen] = useState(() => keys.includes('sparkle'))
  /** Bumped by the dev toolbar so a test always starts the hint ladder from zero. */
  const [hintEpoch, setHintEpoch] = useState(0)
  const fieldClearedShown = useRef(false)
  /** The last wrong-attempt clue, so the same one is never shown twice in a row. */
  const lastWrong = useRef(null)
  /**
   * Dev toolbar only (always null in production): the one Easter egg under test.
   * While set, every other egg is switched off — no UI, no clue, its password doesn't count.
   */
  const [eggTest, setEggTest] = useState(null)
  const eggOn = (id) => eggTest === null || eggTest === id
  /** This visit's one featured puzzle (utils/featured); COFFEE and MAYAR are always on. */
  const [visitFeatured] = useState(() => pickFeatured(keys))
  /** Dev toolbar only: simulate lock-screen visit 1 or 2 without touching saved progress (null = real visit). */
  const [visitSim, setVisitSim] = useState(null)
  const featured = visitSim ? featuredForVisit(keys, visitSim) : visitFeatured
  /**
   * Whether an egg is on this lock screen. A dev test shows only its egg; otherwise the always-on eggs,
   * the featured one, and SPARKLE's circled note once earned (its trace). Typed keys work regardless.
   */
  const shows = (id) =>
    eggTest !== null
      ? eggTest === id
      : ALWAYS_ON.includes(id) || id === featured || (id === 'sparkle' && keys.includes('sparkle'))
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const [shakeScope, animateShake] = useAnimate()

  /**
   * Progressive hints. One puzzle at a time: the dev test's egg, else the egg the visitor engaged with,
   * else the first unearned one. Paused over the open Network menu (it runs its own ladder) and once solved.
   */
  const unearned = (id) => shows(id) && !keys.includes(id)
  const hintFocus = eggTest ?? (engaged && unearned(engaged) ? engaged : HINT_ORDER.find(unearned) ?? null)
  const clockOnCoffee = CLOCK_MODES[clockMode] === 'coffee'
  const { level: hintLevel, bump: bumpHint } = useHintLadder({
    active: isLockStage && !accepted && !netOpen && hintFocus !== null,
    resetKey: `${hintEpoch}:${hintFocus}`,
    delays: eggTest || visitSim ? DEV_HINT_DELAYS_MS : HINT_DELAYS_MS,
  })
  const hintText = hintFocus && hintLevel > 0 ? lockHints(hintFocus, { clockOnCoffee, noteOpen })[hintLevel - 1] : null
  /** A wrong-attempt clue stays until the next timed hint replaces it (or the visitor types again). */
  const showFeedback = feedback && (feedback.tone === 'ok' || feedback.level === hintLevel)
  const statusLine = showFeedback ? feedback.text : hintText ?? 'Press Enter'

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  /** Every route into the Desktop — password, empty Enter, Skip — goes through here. */
  const enterDesktop = useCallback(() => {
    markVisited()
    onUnlock?.()
  }, [onUnlock])

  /** Welcome: shown once per session; any press or key moves on early. */
  useEffect(() => {
    if (stage !== 'welcome') return undefined
    markWelcomeSeen()
    const toLock = (e) => {
      if (e?.target instanceof Element && e.target.closest('[data-egg-devtools]')) return
      // The key that skips the welcome only skips it — it must not land in the field (Enter would submit).
      // Browser shortcuts (Cmd/Ctrl/Alt + key) are left alone.
      if (e?.type === 'keydown' && !e.metaKey && !e.ctrlKey && !e.altKey) e.preventDefault()
      setStage('lock')
    }
    const id = setTimeout(toLock, reduceMotion ? WELCOME_REDUCED_MS : WELCOME_MS)
    window.addEventListener('pointerdown', toLock, true)
    window.addEventListener('keydown', toLock, true)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pointerdown', toLock, true)
      window.removeEventListener('keydown', toLock, true)
    }
  }, [stage, reduceMotion])

  useEffect(() => {
    if (isLockStage) inputRef.current?.focus({ preventScroll: true })
  }, [isLockStage])

  useEffect(() => {
    if (!accepted) return
    const id = setTimeout(enterDesktop, reduceMotion ? 700 : KEY_ACCEPTED_DELAY_MS)
    return () => clearTimeout(id)
  }, [accepted, enterDesktop, reduceMotion])

  /** Enter / Space unlock when nothing interactive has focus (field, clock and note handle their own keys). */
  useEffect(() => {
    if (!isLockStage) return undefined
    const onKey = (e) => {
      // defaultPrevented: this is the very key press that just skipped the welcome.
      if (e.repeat || accepted || e.defaultPrevented) return
      if (e.target !== document.body && e.target !== rootRef.current) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        enterDesktop()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enterDesktop, accepted, isLockStage])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (accepted) return
    const value = password.trim()
    if (!value) {
      enterDesktop()
      return
    }
    const id = matchKey(value)
    if (!id || !eggOn(id)) {
      const text = lockWrongAttempt(value, { focus: hintFocus, clockOnCoffee, noteSeen })
      if (!text || ((text === lastWrong.current || text === hintText) && hintLevel < 3)) {
        // No better clue, or the same one twice — move the hint ladder on instead (hint 3 stays final).
        lastWrong.current = null
        setFeedback(null)
        bumpHint()
      } else {
        lastWrong.current = text
        setFeedback({ tone: 'error', text, level: hintLevel })
      }
      if (!reduceMotion && shakeScope.current) {
        animateShake(shakeScope.current, { x: [0, -8, 8, -5, 5, 0] }, { duration: 0.4 })
      }
      inputRef.current?.select()
      return
    }
    // GOTCHA and B-SIDE are earned on the desktop: typed here they're simply a guest password.
    if (KEYS[id].desktopOnly) {
      enterDesktop()
      return
    }
    const alreadyHad = keys.includes(id)
    saveKey(id)
    // MAYAR typed here counts as joining the hotspot too, so the Network menu agrees.
    if (id === 'mayar') joinNetwork('mayar')
    setFeedback({
      tone: 'ok',
      text: alreadyHad ? `Ah, the ${id} key. Still works.` : `The ${id} key. Nice find.`,
    })
    setAccepted(true)
  }

  /** MAYAR solved from the lock screen's Network menu: same reveal + pause as any other key. */
  const handleMayarJoined = ({ alreadyHad }) => {
    setFeedback({
      tone: 'ok',
      text: alreadyHad ? 'Ah, the mayar key. Still works.' : 'The mayar key. Nice find.',
    })
    setAccepted(true)
  }

  /** Dev toolbar (temporary) — puzzle state back to untouched, for the next test. */
  const resetPuzzleState = () => {
    setStage('lock')
    setClockMode(0)
    setNoteOpen(false)
    setPassword('')
    setFeedback(null)
    setAccepted(false)
    setEngaged(null)
    setNoteSeen(false)
    setWaterPlaceholder(false)
    setHintEpoch((n) => n + 1)
    fieldClearedShown.current = false
    lastWrong.current = null
    setNetOpen(false)
  }
  /** Dev toolbar (temporary) — isolate one Easter egg, shown unsolved, with its clue ready. */
  const selectEggTest = (id) => {
    enterSandbox() // from here on, this page's changes never touch the visitor's saved progress
    if (id === 'gotcha') {
      // A desktop puzzle: enter the Desktop with the ball unsolved and fast hints (saved keys untouched).
      // Catching it flips the desktop every time, whether or not the flip has been seen.
      setDevDesktopTest('gotcha')
      enterDesktop()
      return
    }
    if (id === 'b-side') {
      // Enter the Desktop, which flips about a second later; Side B opens unsolved, the record upside down.
      devResetFlip()
      setDevDesktopTest('b-side')
      enterDesktop()
      devFlipNow()
      return
    }
    resetPuzzleState()
    setVisitSim(null)
    setEggTest(id)
    setNetOpen(id === 'mayar')
    if (id === 'mayar') resetNetwork() // start from the locked Mayar's iPhone so the puzzle can be tried
    if (id === 'watermelon') inputRef.current?.focus({ preventScroll: true })
  }
  /** Dev toolbar (temporary) — show what lock-screen visit 1 or 2 would feature; saved keys stay as they are. */
  const selectVisitSim = (visit) => {
    enterSandbox() // from here on, this page's changes never touch the visitor's saved progress
    resetPuzzleState()
    setEggTest(null)
    setVisitSim(visit)
    inputRef.current?.focus({ preventScroll: true })
  }
  /** Dev toolbar (temporary) — end the test and return to a first-visit lock screen. */
  const resetEggTests = () => {
    enterSandbox() // from here on, this page's changes never touch the visitor's saved progress
    setDevDesktopTest(null)
    devResetFlip()
    setEggTest(null)
    setVisitSim(null)
    setEngaged(null)
    setNoteSeen(false)
    setHintEpoch((n) => n + 1)
    fieldClearedShown.current = false
    lastWrong.current = null
    clearKeys()
    resetNetwork()
    setNetOpen(false)
    setWaterPlaceholder(false)
    setStage('lock')
    setClockMode(0)
    setNoteOpen(false)
    setPassword('')
    setFeedback(null)
    setAccepted(false)
    inputRef.current?.focus({ preventScroll: true })
  }

  const face = clockFace(now, CLOCK_MODES[clockMode])
  /** An earned key's trace only shows while that egg is active (a dev test shows its egg unsolved). */
  const hasKey = (id) => keys.includes(id) && eggOn(id) && eggTest !== id

  const surface = isDark ? 'bg-[#23262D] text-[#F9F9F7]' : 'bg-[#F9F9F7] text-[#23262D]'
  const muted = isDark ? 'text-[#F9F9F7]/70' : 'text-[#23262D]/70'
  const hint = isDark ? 'text-[#F9F9F7]/50' : 'text-[#23262D]/50'
  const glow = isDark ? 'bg-[#ACDEE7] opacity-[0.10]' : 'bg-[#ACDEE7] opacity-30'
  const focusRing = isDark
    ? 'focus-visible:ring-[#ACDEE7] focus-visible:ring-offset-[#23262D]'
    : 'focus-visible:ring-[#82ADB5] focus-visible:ring-offset-[#F9F9F7]'
  const field = isDark
    ? 'border-[#F9F9F7]/15 bg-[#F9F9F7]/[0.06] text-[#F9F9F7] placeholder:text-[#F9F9F7]/40 focus:border-[#ACDEE7]/70'
    : 'border-[#23262D]/10 bg-white/60 text-[#23262D] placeholder:text-[#23262D]/40 focus:border-[#82ADB5]/80'

  const entryDelay = fromWelcome ? AFTER_WELCOME_DELAY : 0
  const fadeUp = (delay) =>
    reduceMotion
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay: entryDelay } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, delay: delay + entryDelay, ease: EASE_OUT },
        }

  return (
    <motion.div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Mayar OS lock screen"
      tabIndex={-1}
      className={`fixed inset-0 z-[10000] flex select-none flex-col items-center justify-between overflow-hidden px-6 pb-[12vh] pt-[14vh] font-sans antialiased outline-none ${surface}`}
      initial={{ opacity: 1 }}
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0.3 } }
          : { opacity: 0, y: '-6%', transition: { duration: 0.5, ease: EASE_OUT } }
      }
    >
      {/* Ambient teal glow behind the identity cluster — takes the clock's colour in hex modes */}
      <div
        className="pointer-events-none absolute left-1/2 top-[68%] h-[min(48vw,460px)] w-[min(48vw,460px)] -translate-x-1/2 -translate-y-1/2"
        aria-hidden
      >
        <div
          className={`h-full w-full rounded-full blur-[120px] animate-pulse-slow transition-colors duration-700 ${glow}`}
          style={face.glow ? { backgroundColor: face.glow } : undefined}
        />
      </div>

      {import.meta.env.DEV ? (
        <EasterEggDevToolbar
          active={eggTest}
          onSelect={selectEggTest}
          visit={visitSim}
          visitFeatured={visitSim ? featured : null}
          onVisit={selectVisitSim}
          onReset={resetEggTests}
        />
      ) : null}

      {/* Stage 1 — welcome title. Lifts away upward; the lock screen then rises into place. */}
      <AnimatePresence>
        {stage === 'welcome' ? (
          <motion.div
            key="welcome"
            className="pointer-events-none absolute inset-0 flex items-center justify-center px-6"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0.3 : 0.5, ease: EASE_OUT }}
            exit={
              reduceMotion
                ? { opacity: 0, transition: { duration: 0.25 } }
                : { opacity: 0, y: -20, transition: { duration: 0.4, ease: EASE_OUT } }
            }
          >
            <h1 className="text-center text-[68px] font-semibold leading-none tracking-[-0.03em]">{greeting}</h1>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {isLockStage ? (
        <>
          {/* Utility bar — Watermelon · Network · Theme | Skip (Rotate joins with B-SIDE). */}
          <motion.div className="absolute right-4 top-3 z-10 flex items-center gap-0.5" {...fadeUp(0.2)}>
            {shows('watermelon') ? (
              <WatermelonButton
                isDark={isDark}
                onClick={() => {
                  // The placeholder is the clue, and it only shows in an empty field.
                  setWaterPlaceholder(true)
                  setEngaged('watermelon')
                  setPassword('')
                  if (feedback?.tone !== 'ok') setFeedback(null)
                  inputRef.current?.focus({ preventScroll: true })
                }}
              />
            ) : null}
            <NetworkMenu
              variant="lock"
              theme={uiTheme}
              isOffline={isOffline}
              showMayar={shows('mayar')}
              open={netOpen}
              onOpenChange={(open) => {
                setNetOpen(open)
                if (open) setEngaged('mayar')
              }}
              onJoinedMayar={handleMayarJoined}
              hintDelays={eggTest || visitSim ? DEV_HINT_DELAYS_MS : HINT_DELAYS_MS}
            />
            <ThemeToggle theme={uiTheme} onToggleTheme={onToggleTheme} sizeClass="h-[30px] w-[30px] rounded-lg" />
            <span className={`mx-1.5 h-3.5 w-px ${isDark ? 'bg-[#F9F9F7]/20' : 'bg-[#23262D]/15'}`} aria-hidden />
            <button
              type="button"
              onClick={enterDesktop}
              className={`group inline-flex h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 ${focusRing} ${
                isDark ? 'hover:bg-[#FEF0BC]/15' : 'hover:bg-[#FEF0BC]/40'
              }`}
            >
              Skip
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden
              />
            </button>
          </motion.div>

          {hasKey('coffee') ? <CoffeeRing isDark={isDark} /> : null}

          {/* Date + time */}
          <motion.div className="relative flex flex-col items-center text-center" {...fadeUp(0.05)}>
            <p className={`text-[18px] font-medium leading-none tracking-tight ${muted}`}>
              {formatLockDate(now)}
            </p>
            <button
              type="button"
              onClick={() => {
                setClockMode((m) => (m + 1) % CLOCK_MODES.length)
                setEngaged('coffee')
              }}
              disabled={!shows('coffee')}
              aria-label={`Clock, ${face.main}${face.suffix ? ` ${face.suffix}` : ''}. Change format.`}
              className={`mt-3 cursor-pointer rounded-3xl disabled:cursor-default bg-transparent px-2 text-inherit outline-none focus-visible:ring-2 focus-visible:ring-offset-4 ${focusRing}`}
            >
              <time
                dateTime={now.toISOString()}
                className="tabular-nums block text-[112px] font-medium leading-[0.95] tracking-[-0.04em]"
              >
                {face.main}
                {face.suffix ? (
                  <span className="ml-3 text-[0.32em] tracking-normal">{face.suffix}</span>
                ) : null}
              </time>
            </button>
            {face.caption ? (
              <p
                aria-live="polite"
                className={`absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap font-['Caveat'] text-[22px] font-bold leading-none ${muted}`}
              >
                {face.caption}
              </p>
            ) : null}
          </motion.div>

          {/* Identity + unlock */}
          <motion.div className="relative flex flex-col items-center" {...fadeUp(0.15)}>
            <div className="relative">
              <LockAvatar src={avatarSrc} isDark={isDark} />
              {shows('sparkle') ? (
                <StickyNote
                  isDark={isDark}
                  open={noteOpen}
                  earned={hasKey('sparkle')}
                  onToggle={(open) => {
                    setNoteOpen(open)
                    setEngaged('sparkle')
                    if (open) setNoteSeen(true)
                  }}
                  reduceMotion={reduceMotion}
                />
              ) : null}
            </div>
            <p className="mt-4 text-[17px] font-semibold leading-none tracking-tight">{USER_NAME}</p>

            <form onSubmit={handleSubmit} className="mt-5 flex flex-col items-center" noValidate>
              <div ref={shakeScope}>
                <input
                  ref={inputRef}
                  type="text"
                  value={password}
                  onChange={(e) => {
                    const next = e.target.value
                    if (feedback?.tone === 'ok') return setPassword(next)
                    // WATERMELON: emptying the field puts the `water` placeholder back in view — say so once.
                    if (password && !next && hintFocus === 'watermelon' && !fieldClearedShown.current) {
                      fieldClearedShown.current = true
                      setFeedback({ tone: 'hint', text: FIELD_CLEARED_CLUE, level: hintLevel })
                    } else {
                      setFeedback(null)
                    }
                    setPassword(next)
                  }}
                  disabled={accepted}
                  aria-label="Password"
                  aria-describedby="lock-feedback"
                  placeholder={
                    shows('watermelon') &&
                    (waterPlaceholder || eggTest === 'watermelon' || !keys.includes('watermelon'))
                      ? 'water'
                      : keys.length && !eggTest
                        ? 'Password, or one of your keys'
                        : 'Password'
                  }
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-lpignore="true"
                  style={{ WebkitTextSecurity: password ? 'disc' : 'none' }}
                  className={`h-10 w-[260px] select-text rounded-full border px-5 text-center text-[14px] font-medium outline-none transition-colors duration-150 disabled:opacity-70 ${field}`}
                />
              </div>
              <p
                id="lock-feedback"
                role="status"
                aria-live="polite"
                className={`mt-3 whitespace-nowrap text-[12px] font-normal leading-none ${
                  statusLine === 'Press Enter' ? hint : muted
                }`}
              >
                <motion.span
                  key={statusLine}
                  className="inline-block"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.35, ease: EASE_OUT }}
                >
                  {statusLine}
                </motion.span>
              </p>
            </form>
          </motion.div>
        </>
      ) : null}
    </motion.div>
  )
}
