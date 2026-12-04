/**
 * Progressive hints + contextual wrong-attempt clues for the Easter eggs.
 * Copy lives here so every puzzle speaks with one voice; the timing lives in hooks/useHintLadder.
 *
 * Each `*Hints(ctx)` returns the three hints in order (hint 3 may depend on what the visitor has found).
 * Wrong-attempt resolvers return a clue — never a generic "wrong / incorrect / try again".
 */

/** Idle time before hint 1, then between hints 1→2 and 2→3. */
export const HINT_DELAYS_MS = [15_000, 20_000, 25_000]
/** Dev toolbar only: same ladder, faster, so each hint can be checked without waiting a minute. */
export const DEV_HINT_DELAYS_MS = [3_000, 3_000, 3_000]

/** Tasks crossed out on the sticky note (NOTE_DONE in LockScreen.jsx), plus the short ways people type them. */
export const NOTE_CROSSED_OUT = [
  'reply to emails',
  'emails',
  'fix kerning',
  'kerning',
  'buy oat milk',
  'oat milk',
  'today',
]

const norm = (value) => String(value ?? '').trim().toLowerCase()

/** "02:36", "2.36", "2:36 pm", or the clock's hex face ("#023607" / "023607"). */
const looksLikeTime = (v) => /^\d{1,2}[:.]\d{2}(\s*[ap]m)?$/.test(v) || /^#?[0-9a-f]{6}$/.test(v)

/* ── Progressive hints ─────────────────────────────────────────────────────── */

export const watermelonHints = () => [
  'Water is only half the story.',
  'Add something. Think summer.',
  "It's getting juicy in here.",
]

export const coffeeHints = ({ clockOnCoffee }) => [
  'This clock has opinions.',
  'Ask the clock nicely. It changes its mind.',
  clockOnCoffee ? 'Read the clock out loud. Hex has a flavour.' : 'Keep clicking until the time looks drinkable.',
]

export const sparkleHints = ({ noteOpen }) => [
  "Something's stuck behind me.",
  'Sticky notes are made to be pulled.',
  noteOpen ? 'Three done. One to go. Look closer.' : 'Pull, drag or tap the yellow corner.',
]

/** MAYAR stage A — finding the network (lock screen hint line). */
export const mayarNetworkHints = () => [
  "My connection's acting shy today.",
  "Maybe there's a better network nearby.",
  "Someone's hotspot is in range. Check the Wi-Fi.",
]

/** MAYAR stage B — the hotspot password (inside the Network menu's prompt). */
export const mayarPasswordHints = () => [
  "It's a personal hotspot. Very personal.",
  'Whose iPhone is it, again?',
  'Check the name on the lock screen.',
]

/** GOTCHA — Catch Me If You Can: the restless ball on the Dock. Hints show as a caption above its home. */
export const catchMeHints = () => [
  'Did something just move?',
  'It wants to play a game. You know this one.',
  'Catch me if you can.',
]
/** One line per miss, in turn. */
export const GOTCHA_MISSES = ['Missed.', 'It saw you coming.', 'Close. Ish.']
export const GOTCHA_CAUGHT = ['OKAY OKAY, YOU GOT ME!', 'gotcha.']

/** Upside Down — after the catch, the whole desktop turns over. */
export const FLIP_LINE = "Side A's over. Flipping the record…"
export const FLIP_HINT = 'Every OS has a fix for this. Press Esc or rotate it back.'
export const FLIP_ANNOUNCE = 'The desktop is upside down. Press Escape or the Rotate button to turn it back.'

/** B-SIDE — the Side B folder holds the record the wrong way up. */
export const BSIDE_HINT = 'Every record has two sides.'
export const BSIDE_SOLVED = 'B-SIDE. Every record has two sides.'
/** Key Collection detail once step 1 (turning the record over) is done. */
export const BSIDE_PROGRESS = "1 of 2: the record's been turned over. Now name the side."
/** The sleeve's wrong answers: the A side gets its own clue, everything else is nudged toward this side. */
export function bsideWrongAttempt(value) {
  const v = norm(value).replace(/[\s_-]+/g, '')
  if (['a', 'aside', 'sidea'].includes(v)) return "That's the side you already heard."
  return 'Close. Which side is this?'
}

/** Hints for whichever puzzle the lock screen is currently nudging toward. */
export function lockHints(egg, ctx) {
  if (egg === 'watermelon') return watermelonHints(ctx)
  if (egg === 'coffee') return coffeeHints(ctx)
  if (egg === 'sparkle') return sparkleHints(ctx)
  if (egg === 'mayar') return mayarNetworkHints(ctx)
  return []
}

/* ── Wrong attempts ────────────────────────────────────────────────────────── */

/** WATERMELON: the visitor emptied the field again — the placeholder is the clue. */
export const FIELD_CLEARED_CLUE = 'The field was trying to tell you something.'

/**
 * Main lock-screen password field. What was typed is checked first (it tells us which puzzle the
 * visitor is chasing), then the puzzle currently in focus decides.
 * ctx: { focus, clockOnCoffee, noteSeen } — noteSeen: the sticky note has been pulled out at least once.
 * Returns null when the best answer is simply the next hint (WATERMELON and MAYAR have no other lines here).
 */
export function lockWrongAttempt(value, { focus, clockOnCoffee, noteSeen }) {
  const v = norm(value)
  if (v === 'water') return "That's the first half. Keep going."
  if (v.startsWith('water')) return 'Wet, but wrong. Try something sweeter.'
  if (NOTE_CROSSED_OUT.includes(v)) return 'Done. Crossed out for a reason.'
  if (['star', 'a star', 'stars', 'twinkle'].includes(v)) return 'Smaller. Shinier.'
  if (['add more', 'more', 'add more ✦'].includes(v)) return 'Add more what?'
  if (looksLikeTime(v)) {
    return clockOnCoffee ? 'Look at the clock again. Slowly.' : "That's the time. Not the password."
  }
  if (focus === 'coffee') {
    return clockOnCoffee ? 'Look at the clock again. Slowly.' : 'Not mine. The clock knows more than the time.'
  }
  if (focus === 'sparkle') {
    return noteSeen ? 'Check the note again. Trust the survivor.' : 'Not that. My notes are behind me.'
  }
  return null
}

/** Mayar's iPhone password prompt. `attempt` counts this visit's wrong tries, starting at 1. */
export function hotspotWrongAttempt(value, attempt) {
  const v = norm(value)
  if (v.includes('mayar')) return "So close. We're on a first-name basis."
  return attempt >= 2 ? 'Think less hacker, more friend.' : "Not quite. It's more personal than that."
}
