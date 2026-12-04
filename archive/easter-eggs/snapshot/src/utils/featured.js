/**
 * Featured lock-screen puzzle — one per visit.
 *
 * COFFEE (the clock) and MAYAR (the Wi-Fi) are always discoverable. WATERMELON and SPARKLE take turns:
 * each new visit (browser session, like the welcome title) features the next unsolved one;
 * solved puzzles are skipped; once both are solved, none is featured.
 * A refresh during the same visit keeps the same puzzle.
 *
 * GOTCHA (the Dock) and B-SIDE (the Side B folder) are desktop-only and never part of this rotation.
 */

const SESSION_KEY = 'mayar-os:featured' // this visit's pick ('none' when nothing is left)
const LAST_KEY = 'mayar-os:featured-last' // the last puzzle featured, so the next visit moves on

export const ALWAYS_ON = ['coffee', 'mayar']

const ROTATION = [{ id: 'watermelon' }, { id: 'sparkle' }]

function get(store, key) {
  try {
    return store.getItem(key)
  } catch {
    return null
  }
}

function set(store, key, value) {
  try {
    store.setItem(key, value)
  } catch {
    /* storage unavailable — the pick still holds for this page */
  }
}

/** The puzzle featured on this visit's lock screen, or null. `keys`: the ids already collected. */
export function pickFeatured(keys) {
  const open = ROTATION.filter((p) => !keys.includes(p.id)).map((p) => p.id)

  const current = get(window.sessionStorage, SESSION_KEY)
  if (current === 'none' && !open.length) return null
  if (current && open.includes(current)) return current

  // New visit (or this visit's puzzle was just solved): the next open one after the last featured.
  const order = ROTATION.map((p) => p.id)
  const last = order.indexOf(get(window.localStorage, LAST_KEY))
  const next = order.slice(last + 1).concat(order.slice(0, last + 1)).find((id) => open.includes(id)) ?? null

  set(window.sessionStorage, SESSION_KEY, next ?? 'none')
  if (next) set(window.localStorage, LAST_KEY, next)
  return next
}

/**
 * Dev toolbar only: which puzzle visit 1, 2, … would feature, counted from the start of the rotation
 * with the visitor's real keys (solved puzzles are still skipped). Pure — reads and writes no storage,
 * so simulating a visit never changes saved progress.
 */
export function featuredForVisit(keys, visit) {
  const open = ROTATION.filter((p) => !keys.includes(p.id)).map((p) => p.id)
  if (!open.length) return null
  return open[(visit - 1) % open.length]
}
