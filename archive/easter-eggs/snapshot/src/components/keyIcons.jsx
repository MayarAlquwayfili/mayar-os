import { Coffee, Folder, Link2 } from 'lucide-react'

/** WATERMELON — a slice: bowl, rind arc and three seeds. Also the lock screen utility-bar button. */
export function WatermelonIcon({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path d="M2.5 8.5h19a9.5 9.5 0 0 1-19 0Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M6 8.5a6 6 0 0 0 12 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="9.5" cy="11" r="1" fill="currentColor" />
      <circle cx="14.5" cy="11" r="1" fill="currentColor" />
      <circle cx="12" cy="13" r="1" fill="currentColor" />
    </svg>
  )
}

/** SPARKLE — the hand-drawn four-point ✦. */
function SparkleIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path
        d="M12 3c.6 4.6 1.9 6.6 7 8.9-5.1 1.6-6.4 3.6-7 9.1-.6-5.5-1.9-7.5-7-9.1 5.1-2.3 6.4-4.3 7-8.9Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** GOTCHA — the ball from Catch Me If You Can (outline + a small highlight). */
function BallIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <circle cx="12" cy="13" r="7.5" stroke="currentColor" strokeWidth="2" />
      <path d="M8.6 11.2a3.6 3.6 0 0 1 2.4-2.3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8 21.5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
    </svg>
  )
}

/**
 * Undiscovered state: one filled shape per key, taken from the outer outline of its line icon
 * with every inner detail (seeds, steam, highlights, link bar) left out. Flat `currentColor`.
 */
const SILHOUETTES = {
  watermelon: <path d="M2.5 8.5h19a9.5 9.5 0 0 1-19 0Z" />,
  coffee: (
    <>
      <path d="M4 8h12a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1Z" />
      <path d="M17 9.5h1a3 3 0 0 1 0 6h-1" fill="none" stroke="currentColor" strokeWidth="2.4" />
    </>
  ),
  sparkle: <path d="M12 3c.6 4.6 1.9 6.6 7 8.9-5.1 1.6-6.4 3.6-7 9.1-.6-5.5-1.9-7.5-7-9.1 5.1-2.3 6.4-4.3 7-8.9Z" />,
  mayar: (
    <>
      <path d="M7 7h3v10H7a5 5 0 0 1 0-10Z" />
      <path d="M14 7h3a5 5 0 0 1 0 10h-3Z" />
    </>
  ),
  gotcha: <circle cx="12" cy="13" r="7.5" />,
  'b-side': (
    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
  ),
}

/**
 * One icon per key id (utils/keyring KEYS), in two states:
 *  - found: the original flat line icon (`currentColor`; ink on butter in the Key Collection);
 *  - not found: a solid, detail-free silhouette of the same shape (SILHOUETTES).
 */
export function KeyIcon({ id, found = true, className = 'h-[18px] w-[18px]' }) {
  if (!found) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
        {SILHOUETTES[id]}
      </svg>
    )
  }
  if (id === 'watermelon') return <WatermelonIcon className={className} />
  if (id === 'sparkle') return <SparkleIcon className={className} />
  if (id === 'gotcha') return <BallIcon className={className} />
  const Lucide = id === 'coffee' ? Coffee : id === 'mayar' ? Link2 : Folder
  return <Lucide className={className} strokeWidth={2} aria-hidden />
}
