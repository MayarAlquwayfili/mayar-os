/**
 * Terminal — "Permanent Beta" content (approved spec).
 * All copy lives here; TerminalContent.jsx only handles behaviour and styling.
 *
 * A line is a string (normal output), { text, tone }, or { segments: [{ text, tone }] }.
 * Tones (mapped to theme tokens in TerminalContent):
 *   'out'      normal text
 *   'dim'      secondary text (hints, asides, dot leaders)
 *   'accent'   accent (hot pink)
 *   'path'     folders and paths (cyan)
 *   'hi'       highlighted values, hashes, commands (golden)
 *   'head'     section headings (caps, semibold)
 *   'banner'   accent banner (caps, semibold, pink)
 *   'protocol' the red closing statement (caps, semibold)
 */

export const CONTACT_EMAIL = 'mf.alquwayfili@gmail.com'

export const VERSION = '0.9.7'

const s = (text, tone = 'out') => ({ text, tone })
const line = (...segments) => ({ segments })
const dim = (text) => s(text, 'dim')

/** Prompt for the current folder: user@host · folder · %. */
export const promptSegments = (cwd) => [
  s('mayar@os', 'accent'),
  s(` ${cwd === 'drafts' ? 'drafts' : '~'}`, 'path'),
  s(' %', 'dim'),
]
export const promptText = (cwd) => promptSegments(cwd).map((x) => x.text).join('')

/** First-login sequence; {login} is the formatted time. */
export const OPENING = (login) => [
  dim(`Last login: ${login} on ttys001`),
  s(`mayar os ${VERSION} (beta)`, 'banner'),
  line(s('type '), s("'hello'", 'hi'), s(' to look around.')),
]

const cmd = (name) => line(s('  '), s(name, 'hi'))
export const HELP = [
  s('available commands:', 'head'),
  cmd('pwd'),
  cmd('mayar --version'),
  cmd('git log'),
  cmd('ls ~/drafts'),
  cmd('./hire_me.sh'),
  '',
  dim('(not all of them.)'),
]

export const PWD = s(
  '/somewhere/between/having-it-all-figured-out/and-having-absolutely-no-idea-whats-going-on',
  'path',
)

export const VERSION_OUT = [
  s(`mayar ${VERSION} (beta)`, 'banner'),
  '',
  'still growing, still figuring it out!',
  line(s('stable release: '), s('not planned.', 'hi')),
]

/** [hash, message] — hash golden, commit type cyan. */
export const GIT_LOG = [
  ['a1f3c09', 'feat: tried something completely new'],
  ['7be21d4', 'fix: perfectionism (partially)'],
  ['c03e8aa', 'revert: having only one interest'],
  ['e9d0b12', 'feat: turned an idea into something real'],
  ['41ac7f0', 'init: curiosity'],
]

/** Drafts folder. `aside` renders dimmed after the name; folders render as paths. */
export const DRAFTS = [
  { name: 'logo_v1.fig' },
  { name: 'logo_v1.2.fig' },
  { name: 'logo_v1.2.3.fig' },
  { name: 'logo_v12_final_FINAL.fig', aside: '# for real this time' },
  { name: 'idea_from_3am.txt' },
  { name: 'something_new/', dir: true },
  { name: 'do_not_open_yet/', dir: true },
]

export const LS_HOME = line(s('drafts/', 'path'), s('    '), s('hire_me.sh', 'hi'))

/** Responses when a draft is opened (cat / open / cd), by lower-case name without trailing slash. */
export const DRAFT_RESPONSES = {
  'idea_from_3am.txt': 'it made sense at 3am.',
  something_new: "it's empty. for now.",
  do_not_open_yet: 'not yet. but soon.',
  'logo_v12_final_final.fig': "there's a v13.",
}
export const RETIRED_LOGO = "that one's retired."

const check = (label, dots, value) => line(s(label), s(dots, 'dim'), s(` ${value}`, 'hi'))
export const HIRE_STEPS = [
  check('checking availability', ' ..........', 'open'),
  check('looking for interesting things', ' .', 'always'),
  check('unfinished ideas', ' ...............', 'plenty'),
  '',
  line(s('✓', 'path'), s(" ready for what's next.")),
  '',
]
export const HIRE_QUESTION = 'start a conversation? [Y/n]'
export const hireQuestionSegments = () => [s('start a conversation?', 'accent'), s(' [Y/n]', 'dim')]
export const HIRE_YES = [line(s('→', 'path'), s(' opening mail…')), line(s('   '), s(CONTACT_EMAIL, 'hi'))]
export const HIRE_NO = "that's okay. the door stays open."
export const HIRE_OTHER = "noted. I'll think about that one."
export const HIRE_CANCEL = line(s('^C', 'dim'), s('  no pressure.'))

const head = (text) => s(text, 'head')
export const MAN_MAYAR = [
  head('NAME'),
  '     mayar — designs things, then builds them to see if they work',
  '',
  head('SYNOPSIS'),
  line(s('     mayar '), s('[--curious] [--one-more-iteration]', 'hi')),
  '',
  head('BUGS'),
  '     "one small change" is rarely small.',
  '',
  head('SEE ALSO'),
  line(s('     '), s('coffee(1)', 'path')),
]

/** Hidden commands with a fixed reply (keys are normalised: lower-case, single spaces). */
export const HIDDEN = {
  undo: "can't undo. can iterate.",
  'sudo make me 1.0': 'permission denied. this system is still under development.',
  'brew coffee': '☕ brewing… you already know where my power source is.',
  whoami: 'a visitor. welcome.',
}
export const SUDO_OTHER = 'no need for sudo. just ask nicely.'
export const UPDATE_STEPS = [dim('checking for updates…'), line(s('1 update available: '), s('tomorrow.', 'hi'))]

/**
 * Unknown commands: real first line, then these rotate in order (accent, so the personality shows).
 * One voice: a small, self-aware system that teases a typo gently — short, dry, never rude.
 */
export const UNKNOWN_LINES = [
  "...haven't learned that one yet.",
  '...your fingers got ahead of you.',
  '...not in this version.',
  '...keyboard having a moment?',
  '...close, but not quite.',
  "...I'll pretend I didn't see that.",
  '...a little more context, maybe?',
  "...try 'hello'. it knows things.",
]

export const EXIT_STEPS = [
  "logout? the door's always open.",
  '',
  s('MAYAR OS PROTOCOL: ALWAYS EVOLVING', 'protocol'),
  '',
  dim('[Process completed]'),
]

/** Commands Tab can complete (visible ones plus navigation). `help` still works but stays hidden. */
export const COMPLETIONS = [
  'hello',
  'pwd',
  'mayar --version',
  'git log',
  'ls ~/drafts',
  './hire_me.sh',
  'clear',
  'cd drafts',
]

/** Timing (ms); reduced motion collapses these to near zero. */
export const TIMING = {
  login: 120,
  hire: 400,
  update: 700,
  exit: 500,
  exitClose: 1200,
}
