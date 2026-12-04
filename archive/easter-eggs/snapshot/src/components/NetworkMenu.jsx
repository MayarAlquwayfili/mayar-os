import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'framer-motion'
import { Check, KeyRound, Link2, Lock, Wifi, WifiHigh, WifiLow, WifiOff } from 'lucide-react'
import IcWifi from '../assets/Ic_wifi.svg'
import { loadKeys, matchKey, saveKey } from '../utils/keyring'
import { NETWORKS, joinNetwork, useNetworkState } from '../utils/network'
import { useHintLadder } from '../hooks/useHintLadder'
import { HINT_DELAYS_MS, hotspotWrongAttempt, mayarPasswordHints } from '../utils/eggHints'

const EASE = [0.22, 1, 0.36, 1]
const OTHER_ORDER = ['studio', 'brewcha', 'printer', 'mayar']
const STRENGTH_ICON = { 3: Wifi, 2: WifiHigh, 1: WifiLow }

function NetworkIcon({ id, className }) {
  const net = NETWORKS[id]
  const Icon = net.hotspot ? Link2 : STRENGTH_ICON[net.strength] ?? Wifi
  return <Icon className={className} strokeWidth={2} aria-hidden />
}

/**
 * Wi-Fi menu shared by the lock screen utility bar (`variant="lock"`) and the desktop menu bar
 * (`variant="menubar"`). Same list, same inline password prompt, same saved state (utils/network).
 *
 * Joining Mayar's iPhone with `mayar` grants the MAYAR key; the parent decides what happens next
 * via `onJoinedMayar({ alreadyHad })` (lock screen: feedback + unlock; desktop: reveal note).
 * `open` / `onOpenChange` are optional (the lock screen controls it so the dev toolbar can open it).
 * While the hotspot prompt is open it runs the MAYAR stage-B hint ladder (`hintDelays`, faster in dev tests).
 */
export default function NetworkMenu({
  variant = 'menubar',
  theme = 'light',
  isOffline = false,
  showMayar = true,
  open,
  onOpenChange,
  onJoinedMayar,
  hintDelays = HINT_DELAYS_MS,
}) {
  const isDark = theme === 'dark'
  const isLock = variant === 'lock'
  const reduceMotion = useReducedMotion()
  const { current, mayarKnown } = useNetworkState()
  const [innerOpen, setInnerOpen] = useState(false)
  const [prompt, setPrompt] = useState(false)
  const [password, setPassword] = useState('')
  /** { text, level } — a wrong-attempt clue, shown until the next timed hint replaces it. */
  const [error, setError] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const [promptEpoch, setPromptEpoch] = useState(0)
  const [note, setNote] = useState('')
  const wrapRef = useRef(null)
  const triggerRef = useRef(null)
  const inputRef = useRef(null)
  const [shakeScope, animateShake] = useAnimate()
  const panelId = useId()

  const isOpen = open ?? innerOpen
  const { level: hintLevel, bump: bumpHint } = useHintLadder({
    active: isOpen && prompt,
    resetKey: promptEpoch,
    delays: hintDelays,
  })
  const hintText = hintLevel > 0 ? mayarPasswordHints()[hintLevel - 1] : ''
  const promptLine = error && error.level === hintLevel ? error.text : hintText

  const clearInline = () => {
    setPrompt(false)
    setPassword('')
    setError(null)
    setAttempts(0)
    setNote('')
  }
  const setOpen = (next) => {
    if (!next) clearInline()
    if (onOpenChange) onOpenChange(next)
    else setInnerOpen(next)
  }
  const setOpenRef = useRef(setOpen)
  useEffect(() => {
    setOpenRef.current = setOpen
  })

  /** Close on outside press or Escape (Escape backs out of the prompt first). */
  useEffect(() => {
    if (!isOpen) return undefined
    const onPointer = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpenRef.current(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpenRef.current(false)
      triggerRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  useEffect(() => {
    if (prompt) inputRef.current?.focus({ preventScroll: true })
  }, [prompt])

  const choose = (id) => {
    setError(null)
    setNote('')
    if (NETWORKS[id].decoy) {
      setPrompt(false)
      setNote('Couldn’t join that network')
      return
    }
    if (id === 'mayar' && !mayarKnown) {
      if (!prompt) {
        // A fresh prompt starts its hints from the beginning.
        setPromptEpoch((n) => n + 1)
        setAttempts(0)
      }
      setPrompt(true)
      return
    }
    setPrompt(false)
    joinNetwork(id)
  }

  const submitMayar = (e) => {
    e.preventDefault()
    const value = password.trim()
    if (!value) {
      setError({ text: 'Enter a password first', level: hintLevel })
      return
    }
    if (matchKey(value) !== 'mayar') {
      const attempt = attempts + 1
      setAttempts(attempt)
      const text = hotspotWrongAttempt(value, attempt)
      if (attempt >= 3 && text === hotspotWrongAttempt('', 2)) {
        // Past two general misses, the next hint says more than repeating the same line would.
        setError(null)
        bumpHint()
      } else {
        setError({ text, level: hintLevel })
      }
      if (!reduceMotion && shakeScope.current) {
        animateShake(shakeScope.current, { x: [0, -6, 6, -4, 4, 0] }, { duration: 0.35 })
      }
      inputRef.current?.select()
      return
    }
    const alreadyHad = loadKeys().includes('mayar')
    saveKey('mayar')
    joinNetwork('mayar')
    setPrompt(false)
    setPassword('')
    onJoinedMayar?.({ alreadyHad })
  }

  const ink = isDark ? 'text-[#F9F9F7]' : 'text-[#23262D]'
  const muted = isDark ? 'text-[#F9F9F7]/60' : 'text-[#23262D]/55'
  const teal = isDark ? 'text-[#ACDEE7]' : 'text-[#82ADB5]'
  const rowHover = isDark
    ? 'hover:bg-[#FEF0BC]/15 focus-visible:bg-[#FEF0BC]/15'
    : 'hover:bg-[#FEF0BC]/55 focus-visible:bg-[#FEF0BC]/55'
  const panel = isDark
    ? 'border-white/10 bg-[#2E3137] shadow-[0_12px_32px_rgba(0,0,0,0.35)]'
    : 'border-[#23262D]/10 bg-white shadow-[0_12px_32px_rgba(35,38,45,0.14)]'
  const field = isDark
    ? 'border-[#F9F9F7]/15 bg-[#F9F9F7]/[0.06] text-[#F9F9F7] placeholder:text-[#F9F9F7]/40 focus:border-[#ACDEE7]/70'
    : 'border-[#23262D]/10 bg-[#F9F9F7] text-[#23262D] placeholder:text-[#23262D]/40 focus:border-[#82ADB5]/80'
  const triggerCls = isLock
    ? `h-[30px] w-[30px] rounded-lg ${isDark ? 'hover:bg-[#FEF0BC]/15' : 'hover:bg-[#FEF0BC]/40'}`
    : `h-6 w-6 rounded-md ${isDark ? 'hover:bg-[#FEF0BC]/15' : 'hover:bg-[#FEF0BC]/40'}`
  const activeTrigger = isOpen ? (isDark ? 'bg-[#FEF0BC]/15' : 'bg-[#FEF0BC]/40') : ''
  const iconSize = isLock ? 'h-4 w-4' : 'h-[14px] w-[14px]'

  if (isOffline) {
    return (
      <span role="status" className={`flex items-center justify-center ${triggerCls} ${ink}`}>
        <WifiOff className={iconSize} strokeWidth={2} aria-hidden />
        <span className="sr-only">No network connection</span>
      </span>
    )
  }

  const shownCurrent = current === 'mayar' && !showMayar ? 'studio' : current
  const others = OTHER_ORDER.filter((id) => id !== shownCurrent && (id !== 'mayar' || showMayar))

  return (
    <div ref={wrapRef} className="relative flex items-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!isOpen)}
        aria-label={`Wi-Fi: ${NETWORKS[shownCurrent].name}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        className={`flex shrink-0 items-center justify-center outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#82ADB5] ${triggerCls} ${activeTrigger} ${ink}`}
      >
        {shownCurrent === 'mayar' ? (
          <Link2 className={iconSize} strokeWidth={2} aria-hidden />
        ) : (
          <img
            src={IcWifi}
            alt=""
            aria-hidden
            className={`block ${iconSize} ${isDark ? 'brightness-0 invert opacity-90' : ''}`}
            draggable={false}
            width={isLock ? 16 : 14}
            height={isLock ? 16 : 14}
          />
        )}
      </button>

      <AnimatePresence>
        {isOpen ? (
          <motion.div
            key="network-panel"
            id={panelId}
            role="dialog"
            aria-label="Wi-Fi networks"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: EASE }}
            className={`absolute right-0 top-full z-50 mt-2 w-[264px] select-none rounded-xl border p-1.5 text-left font-sans text-[13px] font-normal leading-normal tracking-normal ${panel} ${ink}`}
          >
            <p className={`px-2.5 pb-0.5 pt-1 text-[11px] font-medium ${muted}`}>Connected</p>
            <div className="flex items-center gap-2.5 rounded-lg px-2.5 py-[7px]">
              <NetworkIcon id={shownCurrent} className="h-[15px] w-[15px] shrink-0" />
              <span className="flex-1 truncate">{NETWORKS[shownCurrent].name}</span>
              <Check className={`h-4 w-4 shrink-0 ${teal}`} strokeWidth={2.25} aria-hidden />
            </div>

            <p className={`px-2.5 pb-0.5 pt-2 text-[11px] font-medium ${muted}`}>Other networks</p>
            <ul>
              {others.map((id) => {
                const net = NETWORKS[id]
                const locked = net.secured && !(id === 'mayar' && mayarKnown)
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => choose(id)}
                      aria-expanded={id === 'mayar' && !mayarKnown ? prompt : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left outline-none transition-colors duration-100 ${rowHover}`}
                    >
                      <NetworkIcon id={id} className="h-[15px] w-[15px] shrink-0" />
                      <span className="flex-1 truncate">{net.name}</span>
                      {locked ? (
                        <Lock className={`h-[13px] w-[13px] shrink-0 ${muted}`} strokeWidth={2} aria-label="Secured" />
                      ) : null}
                    </button>
                    {id === 'mayar' && prompt ? (
                      <form onSubmit={submitMayar} className="px-2.5 pb-2.5 pt-1" noValidate>
                        <label htmlFor={`${panelId}-pw`} className={`mb-2 block text-[12px] ${muted}`}>
                          Enter the password for “{net.name}”
                        </label>
                        <div ref={shakeScope} className="flex gap-1.5">
                          <input
                            ref={inputRef}
                            id={`${panelId}-pw`}
                            type="password"
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value)
                              if (error) setError(null)
                            }}
                            placeholder="Password"
                            aria-invalid={error ? true : undefined}
                            aria-describedby={`${panelId}-err`}
                            autoComplete="off"
                            data-1p-ignore
                            data-lpignore="true"
                            className={`h-[30px] min-w-0 flex-1 select-text rounded-full border px-3 text-[13px] outline-none transition-colors ${field}`}
                          />
                          <button
                            type="submit"
                            className="h-[30px] shrink-0 rounded-full bg-[#FEF0BC] px-3.5 text-[13px] font-medium text-[#23262D] outline-none transition-[filter] hover:brightness-[0.97] focus-visible:ring-2 focus-visible:ring-[#82ADB5]"
                          >
                            Join
                          </button>
                        </div>
                        <p
                          id={`${panelId}-err`}
                          role="status"
                          aria-live="polite"
                          className={`mt-1.5 min-h-[16px] text-[12px] ${muted}`}
                        >
                          {promptLine ? (
                            <motion.span
                              key={promptLine}
                              className="inline-block"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: reduceMotion ? 0 : 0.3, ease: EASE }}
                            >
                              {promptLine}
                            </motion.span>
                          ) : null}
                        </p>
                      </form>
                    ) : null}
                  </li>
                )
              })}
            </ul>
            {note ? (
              <p role="status" aria-live="polite" className={`px-2.5 pb-1.5 pt-1 text-[12px] ${muted}`}>
                {note}
              </p>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/** Desktop reveal for a key found outside the lock screen (e.g. MAYAR from the menu bar). */
export function KeyRevealNote({ text, theme = 'light' }) {
  const isDark = theme === 'dark'
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ duration: 0.3, ease: EASE }}
      className={`pointer-events-none fixed bottom-[112px] left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2.5 font-sans text-[13px] font-medium leading-none ${
        isDark
          ? 'border-white/10 bg-[#2E3137] text-[#F9F9F7] shadow-[0_12px_32px_rgba(0,0,0,0.35)]'
          : 'border-[#23262D]/10 bg-white text-[#23262D] shadow-[0_12px_32px_rgba(35,38,45,0.14)]'
      }`}
    >
      <KeyRound className={`h-4 w-4 ${isDark ? 'text-[#ACDEE7]' : 'text-[#82ADB5]'}`} strokeWidth={2} aria-hidden />
      {text}
    </motion.div>
  )
}
