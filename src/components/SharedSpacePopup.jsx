import { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { accentTokens } from '../utils/windowContentTheme'
import { playNotificationSfx, getNotificationSfx } from '../utils/notificationSfx'

/**
 * Shared Space invitation: a small floating Mayar OS window in the centre of the desktop, in the same
 * glass as the other floating cards (.mos-card-glass in src/index.css). It opens by itself a moment
 * after the visitor closes their first project window (App.jsx).
 *
 * Explore reveals the shared folders (Notion, Coffee, Figma) after a short loading state; Not now (or
 * Escape) closes it. It doesn't block the desktop: there is no backdrop, and the visitor can keep
 * clicking around while it is open.
 *
 * `state`: 'offered' | 'loading' — anything else keeps it closed.
 */
export default function SharedSpacePopup({ uiTheme = 'light', state, onExplore, onDismiss }) {
  const open = state === 'offered' || state === 'loading'
  return (
    <AnimatePresence>
      {open ? (
        <PopupWindow key="shared-space" uiTheme={uiTheme} loading={state === 'loading'} onExplore={onExplore} onDismiss={onDismiss} />
      ) : null}
    </AnimatePresence>
  )
}

function PopupWindow({ uiTheme, loading, onExplore, onDismiss }) {
  const isDark = uiTheme === 'dark'
  const accent = accentTokens(uiTheme)
  const exploreRef = useRef(null)

  const eyebrow = isDark ? 'text-mos-ash' : 'text-mos-slate'
  const titleText = isDark ? 'text-mos-paper' : 'text-mos-ink'
  const bodyText = isDark ? 'text-mos-paper/80' : 'text-mos-ink/80'

  const btn =
    'inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-transparent px-5 py-2.5 text-sm font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-mos-accent focus-visible:ring-offset-1'
  /** Black on hot pink (5.4:1) in both themes, per accentTokens. */
  const btnPrimary = `${btn} ${accent.btnSolid} ${accent.textOnAccent} hover:brightness-110 active:brightness-95`
  /** Secondary choice: the accent tint chip, body-coloured label. */
  const btnSecondary = `${btn} ${accent.btnTint} ${titleText} hover:brightness-105 active:brightness-95`
  /** Loading: the Explore fill holds a spinner while the folders arrive. */
  const loadingSlot = `flex min-h-[40px] w-full items-center justify-center rounded-lg px-5 py-2.5 ${
    isDark ? 'bg-mos-accent-night' : 'bg-mos-accent'
  }`
  const spinner = `box-border inline-block h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-solid ${
    isDark ? 'border-mos-on-accent-night/35 border-t-mos-on-accent-night' : 'border-mos-on-accent/45 border-t-mos-on-accent'
  }`

  // Opens with the notification sound, and puts keyboard focus on Explore.
  useEffect(() => {
    getNotificationSfx()
    playNotificationSfx()
    exploreRef.current?.focus({ preventScroll: true })
  }, [])

  // Escape = Not now (not while the folders are loading).
  useEffect(() => {
    if (loading) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [loading, onDismiss])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 top-7 z-[8400] flex items-center justify-center p-4">
      <motion.section
        role="dialog"
        aria-labelledby="shared-space-title"
        aria-describedby="shared-space-message"
        initial={{ opacity: 0, scale: 0.94, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 4 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30, opacity: { duration: 0.2 } }}
        className="mos-card-glass pointer-events-auto w-[340px] max-w-full rounded-2xl border px-6 py-6"
      >
        <p className={`text-[11px] font-medium uppercase tracking-[0.14em] ${eyebrow}`}>MAYAR OS · SHARED SPACE</p>
        <h2 id="shared-space-title" className={`mt-2 text-[20px] font-semibold leading-snug ${titleText}`}>
          A little more about me?
        </h2>
        <p id="shared-space-message" className={`mt-2 text-[14px] leading-relaxed ${bodyText}`}>
          {"I've shared a few things from my world with you. Want to take a look?"}
        </p>

        <div className="mt-5">
          {loading ? (
            <div className={loadingSlot} role="status" aria-live="polite" aria-busy="true" aria-label="Loading">
              <span className={spinner} aria-hidden />
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" className={btnSecondary} onClick={onDismiss}>
                Not now
              </button>
              <button
                ref={exploreRef}
                type="button"
                className={btnPrimary}
                onClick={() => {
                  playNotificationSfx()
                  onExplore()
                }}
              >
                Explore
              </button>
            </div>
          )}
        </div>
      </motion.section>
    </div>
  )
}
