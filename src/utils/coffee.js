/**
 * COFFEE — the lock screen's one Easter egg: the clock turns to #C0FFEE, and `coffee` is the password.
 *
 * Remembered in localStorage under `mayar-os:keyring` ({ v, keys, updatedAt }), the same record the
 * archived key system used, so a visitor who found COFFEE before still has it. Any other ids already
 * in that record are left as they are. Storage failures degrade to "not found yet" silently.
 */

const STORAGE_KEY = 'mayar-os:keyring'
const ALIASES = ['coffee', 'c0ffee', '#c0ffee']

function readKeys() {
  try {
    const data = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null')
    return Array.isArray(data?.keys) ? data.keys : []
  } catch {
    return []
  }
}

/** Is this the COFFEE password? Compared after trim + lowercase. */
export function isCoffee(input) {
  return ALIASES.includes(String(input ?? '').trim().toLowerCase())
}

export function hasFoundCoffee() {
  return readKeys().includes('coffee')
}

export function markCoffeeFound() {
  const keys = readKeys()
  if (keys.includes('coffee')) return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, keys: [...keys, 'coffee'], updatedAt: Date.now() }))
  } catch {
    /* storage unavailable — it still unlocks for this visit */
  }
}
