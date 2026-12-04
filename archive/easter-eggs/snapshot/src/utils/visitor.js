/**
 * Visitor state for the lock screen welcome.
 * - Returning: set once the visitor reaches the Desktop by any route (password, empty Enter, Skip).
 * - Welcome seen: per browser session, so a refresh mid-visit doesn't replay the title.
 * Storage failures degrade to "first visit" silently.
 */

const VISITED_KEY = 'mayar-os:visited'
const WELCOME_SEEN_KEY = 'mayar-os:welcome-seen'

export function isReturningVisitor() {
  try {
    return window.localStorage.getItem(VISITED_KEY) === '1'
  } catch {
    return false
  }
}

export function markVisited() {
  try {
    window.localStorage.setItem(VISITED_KEY, '1')
  } catch {
    /* storage unavailable */
  }
}

export function hasSeenWelcome() {
  try {
    return window.sessionStorage.getItem(WELCOME_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markWelcomeSeen() {
  try {
    window.sessionStorage.setItem(WELCOME_SEEN_KEY, '1')
  } catch {
    /* storage unavailable — the welcome may replay on refresh */
  }
}
