import { useEffect, useSyncExternalStore } from 'react'

/**
 * One desktop hint at a time. Puzzles that want to show a hint on the desktop claim the slot while
 * they have one to show; only the highest-priority claimant actually shows it.
 * Priority: the upside-down desktop, then the Side B record, then the GOTCHA ball.
 */
const PRIORITY = ['flip', 'side-b', 'ball']

const claims = new Set()
const listeners = new Set()
let owner = null

function update() {
  const next = PRIORITY.find((id) => claims.has(id)) ?? null
  if (next === owner) return
  owner = next
  listeners.forEach((l) => l())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Claims the slot for `id` while `wants` is true; returns whether `id` may show its hint now. */
export function useDesktopHint(id, wants) {
  useEffect(() => {
    if (!wants) return undefined
    claims.add(id)
    update()
    return () => {
      claims.delete(id)
      update()
    }
  }, [id, wants])
  const current = useSyncExternalStore(subscribe, () => owner)
  return wants && current === id
}
