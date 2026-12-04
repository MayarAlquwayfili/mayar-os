import { useCallback, useEffect, useState } from 'react'
import { HINT_DELAYS_MS } from '../utils/coffeeHints'

/** Counts as the visitor doing something. Mouse movement alone deliberately doesn't. */
const ACTIVITY_EVENTS = ['keydown', 'pointerdown', 'wheel', 'touchstart']

/**
 * One idle timer per hint line. While `active`, the level climbs 0 → 1 → 2 → 3 after
 * `delays[level]` ms without activity; any activity restarts the current wait, so a visitor
 * who is typing or clicking is never interrupted. Level 3 is final.
 *
 * Changing `resetKey` (a new puzzle, a new prompt, a dev reset) starts again from 0.
 * `bump()` moves up one level early (used when the same wrong attempt is repeated).
 */
export function useHintLadder({ active, resetKey, delays = HINT_DELAYS_MS }) {
  const [state, setState] = useState({ key: resetKey, level: 0 })
  const level = state.key === resetKey ? state.level : 0

  useEffect(() => {
    if (!active || level >= delays.length) return undefined
    let id
    const arm = () => {
      clearTimeout(id)
      id = setTimeout(() => setState({ key: resetKey, level: level + 1 }), delays[level])
    }
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, arm, { capture: true, passive: true }))
    arm()
    return () => {
      clearTimeout(id)
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, arm, { capture: true }))
    }
  }, [active, level, resetKey, delays])

  const bump = useCallback(() => {
    setState((s) => {
      const current = s.key === resetKey ? s.level : 0
      return { key: resetKey, level: Math.min(delays.length, current + 1) }
    })
  }, [resetKey, delays])

  return { level, bump }
}
