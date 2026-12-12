import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { WifiOff, X } from 'lucide-react'

/**
 * A small notice under the menu bar while the browser reports no connection. Nothing is blocked:
 * everything already loaded keeps working; only images and files that haven't loaded yet (case-study
 * pictures, PDFs, links) need the network. Dismissible; it comes back if the connection drops again,
 * and leaves by itself when the connection returns. Announced politely, never takes focus.
 * Sits above the lock screen (z 10000) so the notice is seen wherever the visitor is.
 */
export default function OfflineBanner({ offline = false, uiTheme = 'light' }) {
  const reduceMotion = useReducedMotion()
  const [dismissed, setDismissed] = useState(false)
  // A new loss of connection shows the notice again: coming back online clears "dismissed".
  const [lastOffline, setLastOffline] = useState(offline)
  if (offline !== lastOffline) {
    setLastOffline(offline)
    if (!offline) setDismissed(false)
  }

  const isDark = uiTheme === 'dark'
  const text = isDark ? 'text-mos-paper' : 'text-mos-ink'
  const muted = isDark ? 'text-mos-paper/75' : 'text-mos-ink/75'
  const focusRing = isDark ? 'focus-visible:ring-mos-accent-night' : 'focus-visible:ring-mos-accent'

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(36px+env(safe-area-inset-top,0px))] z-[10050] flex justify-center px-4"
    >
      <AnimatePresence>
        {offline && !dismissed ? (
          <motion.div
            key="offline"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            className={`mos-card-glass pointer-events-auto flex max-w-[min(30rem,100%)] items-start gap-3 rounded-2xl py-2.5 pl-3.5 pr-2 ${text}`}
          >
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
            <p className="min-w-0 text-[13px] leading-snug">
              <span className="font-semibold">You're offline.</span>{' '}
              <span className={muted}>What's already open still works; new images and files may not load.</span>
            </p>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss offline notice"
              className={`-my-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg outline-none transition-opacity hover:opacity-70 focus-visible:ring-2 [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-9 ${focusRing}`}
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
