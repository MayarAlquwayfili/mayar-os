/**
 * COFFEE — progressive hints and wrong-attempt clues for the lock screen.
 * The timing lives in hooks/useHintLadder.
 */

/** Idle time before hint 1, then between hints 1→2 and 2→3. */
export const HINT_DELAYS_MS = [15_000, 20_000, 25_000]

const norm = (value) => String(value ?? '').trim().toLowerCase()

/** "02:36", "2.36", "2:36 pm", or the clock's hex face ("#023607" / "023607"). */
const looksLikeTime = (v) => /^\d{1,2}[:.]\d{2}(\s*[ap]m)?$/.test(v) || /^#?[0-9a-f]{6}$/.test(v)

/** `touch`: the visitor taps the clock rather than clicking it. */
export const coffeeHints = ({ clockOnCoffee, touch = false }) => [
  'This clock has opinions.',
  'Ask the clock nicely. It changes its mind.',
  clockOnCoffee
    ? 'Read the clock out loud. Hex has a flavour.'
    : `Keep ${touch ? 'tapping' : 'clicking'} until the time looks drinkable.`,
]

/** A wrong password: a clue toward the clock — never a generic "wrong / try again". */
export function coffeeWrongAttempt(value, { clockOnCoffee }) {
  if (clockOnCoffee) return 'Look at the clock again. Slowly.'
  if (looksLikeTime(norm(value))) return "That's the time. Not the password."
  return 'Not mine. The clock knows more than the time.'
}
