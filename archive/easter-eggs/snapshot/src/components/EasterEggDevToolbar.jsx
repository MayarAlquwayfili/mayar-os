import { startNewVisitor } from '../utils/devVisitor'
import { KeyIcon } from './keyIcons'

/**
 * TEMPORARY — development-only Easter egg test controls for the lock screen.
 * Selecting an egg (icon) isolates it: every other egg is switched off until Reset.
 * Visit 1 / 2 simulate the lock-screen rotation without changing saved progress.
 * Rendered only behind `import.meta.env.DEV` (see LockScreen), so it is stripped from production builds.
 * Remove this file and its usages (LockScreen.jsx, App.jsx) once the Easter eggs are signed off.
 */
const NEW_VISITOR_TITLE = 'Start over as a first-time visitor: welcome intro, no keys, nothing found'

/** Desktop twin of the toolbar's "New visitor", so a full journey can be restarted from anywhere. */
export function DevNewVisitorButton() {
  return (
    <button
      type="button"
      data-egg-devtools
      title={NEW_VISITOR_TITLE}
      onClick={startNewVisitor}
      className="fixed bottom-3 left-3 z-[10060] select-none rounded-lg border border-dashed border-[#FEF0BC]/50 bg-[#23262D]/90 px-2 py-1 font-mono text-[11px] leading-none text-[#F9F9F7] shadow-[0_6px_20px_rgba(0,0,0,0.25)] outline-none hover:bg-[#23262D] focus-visible:ring-1 focus-visible:ring-[#ACDEE7]"
    >
      <span className="mr-1.5 rounded bg-[#FEF0BC] px-1 py-0.5 font-semibold text-[#23262D]">DEV</span>
      New visitor
    </button>
  )
}

/**
 * All six puzzles, in collection order. GOTCHA opens the desktop with the ball unsolved (catching it flips
 * the desktop); B-SIDE opens the desktop, flips it, and leaves Side B unsolved.
 */
const EGGS = [
  { id: 'watermelon', name: 'WATERMELON', ready: true },
  { id: 'coffee', name: 'COFFEE', ready: true },
  { id: 'sparkle', name: 'SPARKLE', ready: true },
  { id: 'mayar', name: 'MAYAR', ready: true },
  { id: 'gotcha', name: 'GOTCHA', ready: true },
  { id: 'b-side', name: 'B-SIDE', ready: true },
]

const BTN =
  'rounded outline-none transition-colors focus-visible:ring-1 focus-visible:ring-[#ACDEE7] disabled:cursor-not-allowed disabled:opacity-30'
const ON = 'bg-[#ACDEE7]/25 text-[#ACDEE7]'
const OFF = 'enabled:hover:bg-[#F9F9F7]/10'

/**
 * Props: `active` (egg under test), `onSelect(id)`; `visit` (1 | 2 | null), `visitFeatured`, `onVisit(n)`;
 * `onReset()`. Visits are simulated: saved keys and the real rotation are never written.
 */
export default function EasterEggDevToolbar({ active, onSelect, visit, visitFeatured, onVisit, onReset }) {
  return (
    <div
      data-egg-devtools
      role="toolbar"
      aria-label="Easter egg test controls (development only)"
      className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 select-none items-center gap-1 rounded-lg border border-dashed border-[#FEF0BC]/50 bg-[#23262D]/90 px-1.5 py-1 font-mono text-[11px] leading-none text-[#F9F9F7] shadow-[0_6px_20px_rgba(0,0,0,0.25)]"
    >
      <span className="rounded bg-[#FEF0BC] px-1.5 py-1 font-semibold text-[#23262D]">DEV</span>

      {EGGS.map((egg) => (
        <button
          key={egg.id}
          type="button"
          disabled={!egg.ready}
          title={egg.ready ? `Test only ${egg.name} — shown unsolved, clue ready` : `${egg.name} — not built yet`}
          aria-label={egg.ready ? `Test ${egg.name}` : `${egg.name}, not built yet`}
          aria-pressed={active === egg.id}
          onClick={() => onSelect?.(egg.id)}
          className={`flex h-[22px] w-[24px] items-center justify-center ${BTN} ${active === egg.id ? ON : OFF}`}
        >
          <KeyIcon id={egg.id} className="h-[15px] w-[15px]" />
        </button>
      ))}

      <span className="mx-0.5 h-4 w-px bg-[#F9F9F7]/20" aria-hidden />
      <span className="px-0.5 text-[#F9F9F7]/60" aria-hidden>
        Visit
      </span>
      {[1, 2].map((n) => (
        <button
          key={n}
          type="button"
          title={`Simulate lock-screen visit ${n} (rotation only — saved keys untouched)`}
          aria-label={`Simulate visit ${n}`}
          aria-pressed={visit === n}
          onClick={() => onVisit?.(n)}
          className={`h-[22px] min-w-[22px] px-1.5 ${BTN} ${visit === n ? ON : OFF}`}
        >
          {n}
        </button>
      ))}
      {visit ? (
        <span className="px-1 text-[#ACDEE7]" role="status">
          → {visitFeatured ? visitFeatured.toUpperCase() : 'nothing left'}
        </span>
      ) : null}

      <span className="mx-0.5 h-4 w-px bg-[#F9F9F7]/20" aria-hidden />
      <button
        type="button"
        title="Reset Easter egg test state"
        onClick={() => onReset?.()}
        className={`px-2 py-1 ${BTN} ${OFF}`}
      >
        Reset
      </button>
      <button
        type="button"
        title={NEW_VISITOR_TITLE}
        onClick={startNewVisitor}
        className={`px-2 py-1 text-[#FEF0BC] ${BTN} ${OFF}`}
      >
        New visitor
      </button>
    </div>
  )
}
