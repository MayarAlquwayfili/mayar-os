import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { hasFoundCoffee, isCoffee, markCoffeeFound } from '../utils/coffee'
import { hasSeenWelcome, isReturningVisitor, markVisited, markWelcomeSeen } from '../utils/visitor'
import LockAvatarImg from '../assets/logo/logo-star-color.png'
import { ThemeToggle } from './TopStatusBar'
import { useHintLadder } from '../hooks/useHintLadder'
import { keyboardInset } from '../hooks/useVisualViewport'
import { HINT_DELAYS_MS, coffeeHints, coffeeWrongAttempt } from '../utils/coffeeHints'

const USER_NAME = 'Mayar Alquwayfili'
const EASE_OUT = [0.22, 1, 0.36, 1]
/** Pause on the success line before the existing exit animation runs. */
const KEY_ACCEPTED_DELAY_MS = 1100
/** Welcome title: 0.5s fade-in + ~1.2s hold, then it lifts away into the lock screen. */
const WELCOME_MS = 1700
const WELCOME_REDUCED_MS = 1300
/** Lock screen content waits for the title's exit before rising in. */
const AFTER_WELCOME_DELAY = 0.3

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

/** Silkscreen advance at the clock's tracking, in em per character (measured: "#023520" = 5.1em). */
const CLOCK_EM_PER_CHAR = 0.73
/**
 * The clock's font size: its usual fluid size (--mos-clock-max, index.css), capped so the characters on
 * screen always fit the width — the 7-character hex face is far wider than "02:37".
 */
function clockFontSize(face) {
  const ems = face.main.length * CLOCK_EM_PER_CHAR + (face.suffix ? 0.6 : 0)
  return `min(var(--mos-clock-max), calc((100vw - 64px) / ${ems.toFixed(2)}))`
}

/** Touch screens: the on-screen keyboard's Go key is the way in, so the hints read differently. */
function isTouchScreen() {
  return typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false)
}

/**
 * Fixed-size avatar slot (same size and place either way, so layout never shifts).
 * With an image (the About star logo) it shows just the star, no circle behind it.
 * With no `src` it renders an intentional empty accent circle.
 */
function LockAvatar({ src, isDark }) {
  const size = 'h-[clamp(56px,11vh,88px)] w-[clamp(56px,11vh,88px)]'
  if (src) {
    return (
      <div className={`relative z-10 ${size} shrink-0`} aria-hidden>
        <img src={src} alt="" draggable={false} className="block h-full w-full object-contain" width={88} height={88} />
      </div>
    )
  }
  const fill = isDark ? 'bg-mos-dusk' : 'bg-mos-paper'
  const ring = isDark ? 'border-mos-accent-night/55' : 'border-mos-accent/70'
  return <div className={`relative z-10 ${size} shrink-0 rounded-full border-[1.5px] ${ring} ${fill}`} aria-hidden />
}

/**
 * Full-viewport welcome + lock screen shown before the desktop.
 * Sits above TopStatusBar (z 9999) and below the offline notice (OfflineBanner, z 10050).
 * Parent wraps it in <AnimatePresence> so the exit animation plays on unlock.
 *
 * Two stages: 'welcome' (a large title, once per session) → 'lock' (clock, identity, field, utility bar).
 * Entry: Enter in an empty field, Skip, or the COFFEE password (utils/coffee). Anything else is a wrong
 * attempt, answered with a clue toward the clock.
 * Every route into the Desktop marks the visitor as returning (utils/visitor).
 */
/** Breathing room around the lifted password field (same as the lock screen's 16px rhythm). */
const LIFT_GAP = 16

export default function LockScreen({
  uiTheme = 'light',
  onUnlock,
  onToggleTheme,
  avatarSrc = LockAvatarImg,
  animateIn = false,
}) {
  const isDark = uiTheme === 'dark'
  const reduceMotion = useReducedMotion()
  const [stage, setStage] = useState(() => (hasSeenWelcome() ? 'lock' : 'welcome'))
  const [greeting] = useState(() => (isReturningVisitor() ? 'We meet again.' : 'Hello, Stranger.'))
  const [fromWelcome] = useState(() => stage === 'welcome')
  const isLockStage = stage === 'lock'
  const [now, setNow] = useState(() => new Date())
  /** Found COFFEE on an earlier visit: no hints, and its trace (the mug ring) shows. */
  const [coffeeFound] = useState(hasFoundCoffee)
  const [clockMode, setClockMode] = useState(0)
  const [password, setPassword] = useState('')
  const [touch] = useState(isTouchScreen)
  const [fieldFocused, setFieldFocused] = useState(false)
  /** On-screen keyboard: how far the password field lifts to stay above the keys (nothing else moves). */
  const [fieldLift, setFieldLift] = useState(0)
  const formRef = useRef(null)
  const [feedback, setFeedback] = useState(null)
  const [accepted, setAccepted] = useState(false)
  /** The last wrong-attempt clue, so the same one is never shown twice in a row. */
  const lastWrong = useRef(null)
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const [shakeScope, animateShake] = useAnimate()

  useEffect(() => {
    const vv = window.visualViewport
    if (!touch || !fieldFocused || !vv) return undefined
    const fit = () => {
      const el = formRef.current
      const root = rootRef.current
      if (!el || !root) return
      if (!keyboardInset()) {
        setFieldLift(0)
        return
      }
      // Where the field and its hint sit without any lift (the rendered offset may be mid-transition).
      const shown = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42
      const rect = el.getBoundingClientRect()
      const top = rect.top - shown
      const bottom = rect.bottom - shown
      // The visible area ends where the keyboard (with its accessory bar) begins: the visual viewport.
      const visibleBottom = vv.offsetTop + vv.height - LIFT_GAP
      if (bottom <= visibleBottom) {
        setFieldLift(0)
        return
      }
      // Otherwise the field and hint move into the free space between the clock (and its caption) and
      // the avatar, which stay put: centred there, never past the visible area.
      const clockGroup = root.querySelector('[data-lock="date"]')?.parentElement
      const above = Math.max(
        0,
        ...[...(clockGroup ? [clockGroup, ...clockGroup.children] : [])].map((n) => n.getBoundingClientRect().bottom),
      )
      const avatarTop = root.querySelector('[data-lock="avatar"]')?.getBoundingClientRect().top ?? visibleBottom
      const slotTop = above + LIFT_GAP
      const slotBottom = Math.min(avatarTop - LIFT_GAP, visibleBottom)
      const h = bottom - top
      // When the space is too small for both (short screens), the field keeps clear of the keyboard first.
      const targetTop = slotBottom - slotTop >= h ? slotTop + (slotBottom - slotTop - h) / 2 : visibleBottom - h
      setFieldLift(Math.max(0, Math.round(top - targetTop)))
    }
    const raf = requestAnimationFrame(fit)
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    return () => {
      cancelAnimationFrame(raf)
      vv.removeEventListener('resize', fit)
      vv.removeEventListener('scroll', fit)
      setFieldLift(0)
    }
  }, [touch, fieldFocused])

  /** Progressive hints toward the clock, until COFFEE has been found. */
  const clockOnCoffee = CLOCK_MODES[clockMode] === 'coffee'
  const { level: hintLevel, bump: bumpHint } = useHintLadder({
    active: isLockStage && !accepted && !coffeeFound,
    resetKey: 'coffee',
    delays: HINT_DELAYS_MS,
  })
  const hintText = hintLevel > 0 ? coffeeHints({ clockOnCoffee, touch })[hintLevel - 1] : null
  /** A wrong-attempt clue stays until the next timed hint replaces it (or the visitor types again). */
  const showFeedback = feedback && (feedback.tone === 'ok' || feedback.level === hintLevel)
  // Idle instruction: "Press Enter" with a keyboard. On touch it names the keyboard's Go key, and only
  // while the keyboard is up; before that the field itself is the invitation.
  const idleLine = touch ? (fieldFocused ? 'Tap Go to enter' : '') : 'Press Enter'
  const statusLine = showFeedback ? feedback.text : hintText ?? idleLine
  const isIdleLine = !showFeedback && !hintText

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

  // Keyboard screens start in the field. Touch screens don't: the keyboard would cover the lock screen
  // before anyone asked for it (and iOS ignores a focus that isn't a tap anyway).
  useEffect(() => {
    if (isLockStage && !touch) inputRef.current?.focus({ preventScroll: true })
  }, [isLockStage, touch])

  useEffect(() => {
    if (!accepted) return
    const id = setTimeout(enterDesktop, reduceMotion ? 700 : KEY_ACCEPTED_DELAY_MS)
    return () => clearTimeout(id)
  }, [accepted, enterDesktop, reduceMotion])

  /** Enter / Space unlock when nothing interactive has focus (the field and the clock handle their own keys). */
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
    if (!isCoffee(value)) {
      const text = coffeeWrongAttempt(value, { clockOnCoffee })
      if ((text === lastWrong.current || text === hintText) && hintLevel < 3) {
        // The same clue twice — move the hint ladder on instead (hint 3 stays final).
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
    markCoffeeFound()
    setFeedback({
      tone: 'ok',
      text: coffeeFound ? 'Back for a refill?' : 'You found my power source.',
    })
    setAccepted(true)
  }

  const face = clockFace(now, CLOCK_MODES[clockMode])

  const surface = isDark ? 'mos-wallpaper text-mos-paper' : 'mos-wallpaper text-mos-ink'
  const muted = isDark ? 'text-mos-paper/70' : 'text-mos-ink/70'
  const hint = isDark ? 'text-mos-paper/50' : 'text-mos-ink/50'
  const glow = isDark ? 'bg-mos-glow-night opacity-[0.12]' : 'bg-mos-glow opacity-40'
  const focusRing = isDark
    ? 'focus-visible:ring-mos-accent-night focus-visible:ring-offset-mos-night'
    : 'focus-visible:ring-mos-accent focus-visible:ring-offset-mos-paper'
  // Fill, rim, text, placeholder and focus rim: .mos-field in src/index.css
  const field = 'mos-field'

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
      className={`mos-lock fixed inset-0 z-[10000] flex select-none flex-col items-center justify-between overflow-hidden px-[max(24px,env(safe-area-inset-left),env(safe-area-inset-right))] pb-[max(12vh,calc(16px+env(safe-area-inset-bottom)))] pt-[max(14vh,calc(52px+env(safe-area-inset-top)))] max-md:pb-[calc(var(--mos-wall-cluster-h)+12px+env(safe-area-inset-bottom))] font-sans antialiased outline-none ${surface}`}
      // Re-locking from the Desktop plays the unlock exit in reverse: the screen drops back into place.
      initial={
        !animateIn ? { opacity: 1 } : reduceMotion ? { opacity: 0 } : { opacity: 0, y: '-6%' }
      }
      animate={{ opacity: 1, y: 0, transition: { duration: reduceMotion ? 0.3 : 0.5, ease: EASE_OUT } }}
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0.3 } }
          : { opacity: 0, y: '-6%', transition: { duration: 0.5, ease: EASE_OUT } }
      }
    >
      {/* Ambient glow (palette token) behind the identity cluster — takes the clock's colour in hex modes */}
      <div
        className="pointer-events-none absolute left-1/2 top-[68%] h-[min(48vw,460px)] w-[min(48vw,460px)] -translate-x-1/2 -translate-y-1/2"
        aria-hidden
      >
        <div
          className={`h-full w-full rounded-full blur-[120px] animate-pulse-slow transition-colors duration-700 ${glow}`}
          style={face.glow ? { backgroundColor: face.glow } : undefined}
        />
      </div>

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
            <h1 className="text-center text-[clamp(36px,11vw,68px)] font-semibold leading-[1.05] tracking-[-0.03em] md:leading-none">{greeting}</h1>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {isLockStage ? (
        <>
          {/* Utility bar — Theme | Skip. */}
          <motion.div className="absolute right-[max(16px,env(safe-area-inset-right))] top-[max(12px,env(safe-area-inset-top))] z-10 flex items-center gap-0.5" {...fadeUp(0.2)}>
            <ThemeToggle theme={uiTheme} onToggleTheme={onToggleTheme} sizeClass="mos-glass-hover h-[30px] w-[30px] rounded-lg" />
            <span className="mos-divider mx-1.5 h-3.5 w-px" aria-hidden />
            <button
              type="button"
              onClick={enterDesktop}
              className={`mos-glass-hover group inline-flex h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 ${focusRing}`}
            >
              Skip
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden
              />
            </button>
          </motion.div>


          {/* Date + time */}
          <motion.div className="relative flex flex-col items-center text-center" {...fadeUp(0.05)}>
            <p data-lock="date" className={`text-[18px] font-medium leading-none tracking-tight ${muted}`}>
              {formatLockDate(now)}
            </p>
            <button
              type="button"
              onClick={() => setClockMode((m) => (m + 1) % CLOCK_MODES.length)}
              aria-label={`Clock, ${face.main}${face.suffix ? ` ${face.suffix}` : ''}. Change format.`}
              className={`mt-3 cursor-pointer rounded-3xl disabled:cursor-default bg-transparent px-2 text-inherit outline-none focus-visible:ring-2 focus-visible:ring-offset-4 ${focusRing}`}
            >
              <time
                dateTime={now.toISOString()}
                className="mos-pixel-type tabular-nums block whitespace-nowrap font-medium leading-[0.95] tracking-[-0.04em]"
                style={{ fontSize: clockFontSize(face) }}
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
                className={`absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap font-['Caveat'] text-[clamp(18px,5.5vw,22px)] font-bold leading-none ${muted}`}
              >
                {face.caption}
              </p>
            ) : null}
          </motion.div>

          {/* Identity + unlock */}
          <motion.div className="relative flex flex-col items-center" {...fadeUp(0.15)}>
            <div className="relative" data-lock="avatar">
              <LockAvatar src={avatarSrc} isDark={isDark} />

            </div>
            <p data-lock="name" className="mt-4 text-[17px] font-semibold leading-none tracking-tight">{USER_NAME}</p>

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="relative z-10 mt-5 flex flex-col items-center transition-transform duration-200 ease-out"
              style={fieldLift ? { transform: `translateY(-${fieldLift}px)` } : undefined}
              noValidate
            >
              <div ref={shakeScope}>
                <input
                  ref={inputRef}
                  type="text"
                  value={password}
                  onChange={(e) => {
                    if (feedback?.tone !== 'ok') setFeedback(null)
                    setPassword(e.target.value)
                  }}
                  onFocus={() => setFieldFocused(true)}
                  onBlur={() => setFieldFocused(false)}
                  enterKeyHint="go"
                  disabled={accepted}
                  aria-label="Password"
                  aria-describedby="lock-feedback"
                  placeholder="Password"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-lpignore="true"
                  style={{ WebkitTextSecurity: password ? 'disc' : 'none' }}
                  className={`h-10 w-[min(260px,calc(100vw-56px))] select-text rounded-full border px-5 text-center text-[14px] font-medium [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:text-[16px] outline-none transition-colors duration-150 disabled:opacity-70 ${field}`}
                />
              </div>
              <p
                id="lock-feedback"
                role="status"
                aria-live="polite"
                className={`mt-3 max-w-[calc(100vw-48px)] whitespace-nowrap text-center text-[12px] font-normal leading-none max-md:whitespace-normal max-md:leading-snug ${
                  isIdleLine ? hint : muted
                }`}
              >
                <motion.span
                  key={statusLine}
                  className="inline-block"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.35, ease: EASE_OUT }}
                >
                  {statusLine || '\u00A0'}
                </motion.span>
              </p>
            </form>
          </motion.div>
        </>
      ) : null}
    </motion.div>
  )
}
