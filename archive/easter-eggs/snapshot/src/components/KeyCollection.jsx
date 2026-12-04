import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Flag, Lock } from 'lucide-react'
import {
  KEYS,
  KEY_IDS,
  KEY_LOCATIONS,
  acknowledgeFreshKeys,
  loadKeys,
  useFreshKeys,
  useKeys,
} from '../utils/keyring'
import { BSIDE_PROGRESS } from '../utils/eggHints'
import { useFlip } from '../utils/flip'
import { KeyIcon } from './keyIcons'

const EASE = [0.22, 1, 0.36, 1]
const TOTAL = KEY_IDS.length
/** Wait for the lock screen to lift away before celebrating a key earned there. */
const CELEBRATE_DELAY_MS = 650
const BOUNCE = { y: [0, -5, 0, -2, 0], transition: { duration: 0.6, ease: EASE } }

/**
 * Menu-bar glyph: six dots, one per key, filled as they're collected. Deliberately abstract —
 * it shows progress without hinting at what any puzzle is.
 */
function ProgressDots({ count, total }) {
  const cols = Math.ceil(total / 2)
  return (
    <svg viewBox={`0 0 ${cols * 5} 10`} className="h-[10px] w-[15px]" aria-hidden>
      {Array.from({ length: total }, (_, i) => {
        const cx = (i % cols) * 5 + 2.5
        const cy = Math.floor(i / cols) * 5 + 2.5
        return i < count ? (
          <circle key={i} cx={cx} cy={cy} r="1.9" fill="currentColor" />
        ) : (
          <circle key={i} cx={cx} cy={cy} r="1.45" fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.55" />
        )
      })}
    </svg>
  )
}

/**
 * Menu-bar Key Collection: a key + `3/6` counter that opens a small panel with the six keys
 * (collected / not found yet), a detail line for the selected key and the Finish Line slot.
 * Reads the shared keyring, so keys earned anywhere (lock screen, Wi-Fi menu) show up live.
 * `active` is false while the lock screen covers the desktop; keys earned there are celebrated
 * (a small bounce + a screen-reader announcement) once the desktop appears.
 */
export default function KeyCollection({ theme = 'light', active = true }) {
  const isDark = theme === 'dark'
  const reduceMotion = useReducedMotion()
  const keys = useKeys()
  const { turned } = useFlip() // B-SIDE step 1 of 2
  const fresh = useFreshKeys()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  /** { n, ids, text } — bumps `n` to replay the bounce; `text` feeds the live region. */
  const [celebration, setCelebration] = useState({ n: 0, ids: [], text: '' })
  const [highlight, setHighlight] = useState(false)
  const wrapRef = useRef(null)
  const triggerRef = useRef(null)
  const panelId = useId()

  const count = keys.length

  useEffect(() => {
    if (!active || !fresh.length) return undefined
    const ids = fresh
    const id = setTimeout(
      () => {
        const names = ids.map((k) => KEYS[k].name).join(' and ')
        // Read at celebration time — the list may have grown since this was scheduled.
        const total = loadKeys().length
        setCelebration((c) => ({
          n: c.n + 1,
          ids,
          text: `${names} key added to your collection. ${total} of ${TOTAL} collected.`,
        }))
        setHighlight(true)
        acknowledgeFreshKeys()
      },
      reduceMotion ? 0 : CELEBRATE_DELAY_MS,
    )
    return () => clearTimeout(id)
  }, [active, fresh, reduceMotion])

  useEffect(() => {
    if (!highlight) return undefined
    const id = setTimeout(() => setHighlight(false), 1800)
    return () => clearTimeout(id)
  }, [highlight])

  /** Close on outside press or Escape (focus returns to the menu-bar item). */
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      triggerRef.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', onPointer, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const ink = isDark ? 'text-[#F9F9F7]' : 'text-[#23262D]'
  const muted = isDark ? 'text-[#F9F9F7]/60' : 'text-[#23262D]/55'
  const teal = isDark ? 'text-[#ACDEE7]' : 'text-[#82ADB5]'
  const panel = isDark
    ? 'border-white/10 bg-[#2E3137] shadow-[0_12px_32px_rgba(0,0,0,0.35)]'
    : 'border-[#23262D]/10 bg-white shadow-[0_12px_32px_rgba(35,38,45,0.14)]'
  const hover = isDark ? 'hover:bg-[#FEF0BC]/15' : 'hover:bg-[#FEF0BC]/40'
  const activeTrigger = open ? (isDark ? 'bg-[#FEF0BC]/15' : 'bg-[#FEF0BC]/40') : ''
  const missing = isDark
    ? 'border-dashed border-[#F9F9F7]/25 text-[#F9F9F7]/25'
    : 'border-dashed border-[#23262D]/25 text-[#23262D]/20'
  const ring = isDark ? 'ring-[#ACDEE7] ring-offset-[#2E3137]' : 'ring-[#82ADB5] ring-offset-white'

  const bounceFor = (id) =>
    !reduceMotion && celebration.n > 0 && celebration.ids.includes(id) ? BOUNCE : undefined

  const detail = (() => {
    if (!selected) {
      return {
        title: count === TOTAL ? 'All six found.' : 'Six keys are hidden around Mayar OS.',
        body: count === TOTAL ? 'Nothing left to find.' : 'Select one to see more.',
      }
    }
    const meta = KEYS[selected]
    if (keys.includes(selected)) {
      return { title: meta.subtitle ? `${meta.name} · ${meta.subtitle}` : meta.name, body: meta.found }
    }
    if (selected === 'b-side' && turned) return { title: 'Not found yet', body: BSIDE_PROGRESS }
    return { title: 'Not found yet', body: KEY_LOCATIONS[meta.location] }
  })()

  const toGo = TOTAL - count

  return (
    <div ref={wrapRef} className="relative flex items-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Key collection: ${count} of ${TOTAL} collected`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#82ADB5] ${hover} ${activeTrigger} ${ink}`}
      >
        <motion.span
          key={`icon-${celebration.n}`}
          className="flex"
          animate={!reduceMotion && celebration.n > 0 ? BOUNCE : undefined}
        >
          <span className={`flex transition-colors duration-500 ${highlight ? teal : ''}`}>
            <ProgressDots count={count} total={TOTAL} />
          </span>
        </motion.span>
        <span
          className={`whitespace-nowrap text-[12px] font-medium tabular-nums leading-none tracking-tight transition-colors duration-500 sm:text-[13px] ${
            highlight ? teal : ''
          }`}
          aria-hidden
        >
          {count}/{TOTAL}
        </span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {celebration.text}
      </span>

      <AnimatePresence>
        {open ? (
          <motion.div
            key="key-collection-panel"
            id={panelId}
            role="dialog"
            aria-label="Key collection"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: EASE }}
            className={`absolute right-0 top-full z-50 mt-2 w-[264px] select-none rounded-xl border p-3 text-left font-sans text-[13px] font-normal leading-normal tracking-normal ${panel} ${ink}`}
          >
            <div className="flex items-baseline justify-between px-0.5">
              <p className="text-[13px] font-semibold">Key collection</p>
              <p className={`text-[12px] tabular-nums ${muted}`}>
                {count} / {TOTAL} collected
              </p>
            </div>

            <ul className="mt-3 grid grid-cols-3 gap-x-2 gap-y-2.5" aria-label="Keys">
              {KEY_IDS.map((id) => {
                const have = keys.includes(id)
                const meta = KEYS[id]
                const isSel = selected === id
                return (
                  <li key={id} className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => setSelected(isSel ? null : id)}
                      aria-pressed={isSel}
                      aria-label={
                        have
                          ? `${meta.name} key, collected`
                          : `Undiscovered key, ${KEY_LOCATIONS[meta.location].toLowerCase().replace(/\.$/, '')}`
                      }
                      className="group flex w-full flex-col items-center gap-1.5 rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#82ADB5]"
                    >
                      <motion.span
                        key={`${id}-${celebration.n}`}
                        animate={bounceFor(id)}
                        className={`flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] transition-[box-shadow,background-color] duration-150 ${
                          have
                            ? 'border-[#23262D]/15 bg-[#FEF0BC] text-[#23262D]'
                            : `${missing} group-hover:border-solid`
                        } ${isSel ? `ring-2 ring-offset-2 ${ring}` : ''}`}
                      >
                        {/* Solid grey silhouette until found; the original flat icon, ink on butter, once collected. */}
                        <KeyIcon id={id} found={have} />
                      </motion.span>
                      <span className={`text-[11px] leading-none ${have ? '' : muted}`} aria-hidden>
                        {have ? meta.name : 'Not yet'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="mt-3 min-h-[44px] px-0.5" role="status" aria-live="polite">
              <p className="text-[12px] font-medium leading-snug">{detail.title}</p>
              <p className={`mt-0.5 text-[12px] leading-snug ${muted}`}>{detail.body}</p>
            </div>

            {/* Finish Line — locked until 6/6; what it opens arrives in Phase 5. */}
            <div
              className={`mt-3 flex items-center gap-2.5 rounded-lg border border-dashed px-2.5 py-2 ${
                isDark ? 'border-[#F9F9F7]/20' : 'border-[#23262D]/15'
              }`}
              aria-label={toGo ? `Finish Line, locked. ${toGo} ${toGo === 1 ? 'key' : 'keys'} to go.` : 'Finish Line'}
              role="group"
            >
              <Flag className={`h-[15px] w-[15px] shrink-0 ${toGo ? muted : teal}`} strokeWidth={2} aria-hidden />
              <span className={`flex-1 text-[13px] ${toGo ? muted : ''}`} aria-hidden>
                Finish Line
              </span>
              <span className={`flex items-center gap-1 text-[12px] tabular-nums ${muted}`} aria-hidden>
                {toGo ? (
                  <>
                    <Lock className="h-[12px] w-[12px]" strokeWidth={2} />
                    {toGo} to go
                  </>
                ) : (
                  'Almost ready'
                )}
              </span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

