import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { accentTokens, contentTokens } from '../utils/windowContentTheme'
import {
  CONTACT_EMAIL,
  COMPLETIONS,
  DRAFTS,
  DRAFT_RESPONSES,
  EXIT_STEPS,
  GIT_LOG,
  HELP,
  HIDDEN,
  HIRE_CANCEL,
  HIRE_NO,
  HIRE_OTHER,
  HIRE_STEPS,
  HIRE_YES,
  LS_HOME,
  MAN_MAYAR,
  OPENING,
  PWD,
  RETIRED_LOGO,
  SUDO_OTHER,
  TIMING,
  UNKNOWN_LINES,
  UPDATE_STEPS,
  VERSION_OUT,
  hireQuestionSegments,
  promptSegments,
} from '../constants/terminalContent'
import { readTerminalSession, saveTerminalSession } from '../utils/terminalSession'
import { playSfx } from '../utils/sfx'

/** When the Terminal was last opened during this visit (drives the "Last login" line). */
let lastOpenedAt = null

function formatLogin(date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((x) => [x.type, x.value]),
  )
  return `${p.weekday} ${p.month} ${p.day} ${p.hour}:${p.minute}`
}

const DRAFT_NAMES = DRAFTS.map((d) => d.name)
const draftKey = (name) => name.toLowerCase().replace(/\/+$/, '')
const findDraft = (name) => DRAFTS.find((d) => draftKey(d.name) === draftKey(name))

/** Normalise a line of output into { segments: [{ text, tone }] }. */
function toLine(line) {
  if (line && line.segments) return line
  if (typeof line === 'string') return { segments: [{ text: line, tone: 'out' }] }
  return { segments: [{ text: line.text, tone: line.tone ?? 'out' }] }
}

const draftListing = () =>
  DRAFTS.map((d) =>
    d.aside
      ? { segments: [{ text: d.name, tone: 'out' }, { text: `  ${d.aside}`, tone: 'dim' }] }
      : { text: d.name, tone: d.dir ? 'path' : 'out' },
  )

const gitLog = () =>
  GIT_LOG.map(([hash, msg]) => {
    const [type, ...rest] = msg.split(':')
    return {
      segments: [
        { text: hash, tone: 'hi' },
        { text: ` ${type}:`, tone: 'path' },
        { text: rest.join(':'), tone: 'out' },
      ],
    }
  })

const commonPrefix = (list) =>
  list.reduce((acc, s) => {
    let i = 0
    while (i < acc.length && i < s.length && acc[i].toLowerCase() === s[i].toLowerCase()) i++
    return acc.slice(0, i)
  })

/**
 * Touch screens: never focus the prompt from code (a phone ignores it, and the field would then look
 * focused without a keyboard); the visitor's tap focuses it instead.
 */
function isTouchScreen() {
  return typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false)
}

export default function TerminalContent({ uiTheme = 'light', onClose }) {
  const T = contentTokens(uiTheme)
  const A = accentTokens(uiTheme)
  const dark = uiTheme === 'dark'
  const reduceMotion = useReducedMotion()

  // A minimised window unmounts: pick the session back up instead of logging in again.
  const [restored] = useState(readTerminalSession)
  const [lines, setLines] = useState(() => restored?.lines ?? [])
  const [input, setInputValue] = useState('')
  const [caret, setCaret] = useState(0)
  const [focused, setFocused] = useState(false)
  const [cwd, setCwd] = useState(() => restored?.cwd ?? '~')
  const [history, setHistory] = useState(() => restored?.history ?? [])
  /** booting | idle | running | hire | exiting */
  const [mode, setMode] = useState(() => (restored ? (restored.mode === 'hire' ? 'hire' : 'idle') : 'booting'))

  const idRef = useRef(restored?.lastId ?? 0)
  const timersRef = useRef([])
  const histIdxRef = useRef(null)
  const draftRef = useRef('')
  const unknownIdxRef = useRef(restored?.unknownIdx ?? 0)
  const inputRef = useRef(null)
  const scrollRef = useRef(null)

  /** Replace the whole line (history, Tab, clear) and park the cursor at its end. */
  const setInput = (value) => {
    setInputValue(value)
    setCaret(value.length)
    requestAnimationFrame(() => inputRef.current?.setSelectionRange(value.length, value.length))
  }

  const push = useCallback((items) => {
    const next = items.map((l) => ({ id: ++idRef.current, ...toLine(l) }))
    setLines((prev) => [...prev, ...next])
  }, [])

  const echo = useCallback(
    (promptSegs, text) => {
      push([{ segments: [...promptSegs, { text: text ? ` ${text}` : '', tone: 'out' }] }])
    },
    [push],
  )

  /** Print lines one by one, `delay` ms apart, then call `done`. */
  const sequence = useCallback(
    (items, delay, done) => {
      const step = reduceMotion ? 0 : delay
      if (step === 0) {
        timersRef.current.push(
          setTimeout(() => {
            push(items)
            done?.()
          }, 0),
        )
        return
      }
      items.forEach((item, i) => {
        timersRef.current.push(setTimeout(() => push([item]), step * (i + 1)))
      })
      if (done) timersRef.current.push(setTimeout(done, step * (items.length + 1)))
    },
    [push, reduceMotion],
  )

  // First login. Every line is printed from a timer, so a StrictMode re-run (timers cleared) never duplicates them.
  const loginRef = useRef(null)
  useEffect(() => {
    if (restored) return undefined
    if (!loginRef.current) {
      const now = new Date()
      loginRef.current = formatLogin(lastOpenedAt ?? now)
      lastOpenedAt = now
    }
    sequence(OPENING(loginRef.current), TIMING.login, () => setMode('idle'))
    const timers = timersRef.current
    return () => {
      timers.forEach(clearTimeout)
      timersRef.current = []
    }
  }, [sequence, restored])

  // Keep the session for a minimise/restore; App clears it when the window is closed.
  useEffect(() => {
    if (mode === 'booting' || mode === 'exiting') return
    saveTerminalSession({
      lines,
      cwd,
      history,
      mode,
      lastId: idRef.current,
      unknownIdx: unknownIdxRef.current,
    })
  }, [lines, cwd, history, mode])

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines, mode])

  // When the window gets shorter (an on-screen keyboard opening), keep the prompt line in view.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    let lastH = el.clientHeight
    const ro = new ResizeObserver(() => {
      if (el.clientHeight < lastH) el.scrollTop = el.scrollHeight
      lastH = el.clientHeight
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (isTouchScreen()) return
    if (mode === 'idle' || mode === 'hire') inputRef.current?.focus({ preventScroll: true })
  }, [mode])

  useEffect(() => {
    if (isTouchScreen()) return
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  /** Resolve a path argument to a drafts entry, or null. */
  const resolveDraft = (arg) => {
    const a = arg.replace(/^~\/drafts\//i, '').replace(/^\.\//, '')
    if (/^~\/drafts\//i.test(arg)) return findDraft(a)
    if (cwd === 'drafts') return findDraft(a)
    if (/^drafts\//i.test(a)) return findDraft(a.slice(7))
    return null
  }

  const runCommand = (raw) => {
    const norm = raw.trim().replace(/\s+/g, ' ')
    const lc = norm.toLowerCase()
    const out = (items) => push(items)

    if (lc === '') return

    // 'hello' is the advertised command; 'help' stays as a hidden alias for visitors who try it anyway
    if (lc === 'hello' || lc === 'help') return out(HELP)
    if (lc === 'pwd') return out([PWD])
    if (lc === 'mayar --version' || lc === 'mayar -v') return out(VERSION_OUT)
    if (lc === 'git log' || lc === 'git log --oneline') return out(gitLog())
    if (lc === 'man mayar') return out(MAN_MAYAR)
    if (lc === 'clear') return setLines([])
    if (lc === 'history') {
      const all = [...history, norm]
      return out(all.map((c, i) => `${String(i + 1).padStart(5)}  ${c}`))
    }
    if (HIDDEN[lc]) return out([HIDDEN[lc]])
    if (lc === 'sudo' || lc.startsWith('sudo ')) return out([SUDO_OTHER])

    if (lc === 'mayar --update') {
      setMode('running')
      return sequence(UPDATE_STEPS, TIMING.update, () => setMode('idle'))
    }

    if (lc === 'exit') {
      setMode('exiting')
      return sequence(EXIT_STEPS, TIMING.exit, () => {
        timersRef.current.push(setTimeout(() => onClose?.(), reduceMotion ? 300 : TIMING.exitClose))
      })
    }

    // ls
    if (lc === 'ls') return out(cwd === 'drafts' ? draftListing() : [LS_HOME])
    if (['ls ~/drafts', 'ls ~/drafts/'].includes(lc) || (cwd === '~' && ['ls drafts', 'ls drafts/'].includes(lc))) {
      return out(draftListing())
    }

    // hire_me.sh
    const isHire =
      lc === '~/hire_me.sh' ||
      (cwd === '~' && ['./hire_me.sh', 'sh hire_me.sh', 'bash hire_me.sh', 'zsh hire_me.sh'].includes(lc))
    if (isHire) {
      setMode('running')
      return sequence(HIRE_STEPS, TIMING.hire, () => setMode('hire'))
    }
    if (lc === './hire_me.sh') return out([`zsh: no such file or directory: ${norm}`])

    // cd
    if (lc === 'cd' || lc === 'cd ~' || lc === 'cd ~/' || (lc === 'cd ..' && cwd === 'drafts')) {
      setCwd('~')
      return
    }
    if (lc === 'cd ..') return
    if (lc === 'cd ~/drafts' || lc === 'cd ~/drafts/' || (cwd === '~' && (lc === 'cd drafts' || lc === 'cd drafts/'))) {
      setCwd('drafts')
      return
    }

    // cd / cat / open on drafts
    const m = norm.match(/^(cd|cat|open) (.+)$/i)
    if (m) {
      const cmd = m[1].toLowerCase()
      const arg = m[2]
      const draft = resolveDraft(arg)
      if (!draft) {
        if (cmd === 'cd') return out([`cd: no such file or directory: ${arg}`])
        return out([`${cmd}: ${arg}: No such file or directory`])
      }
      const key = draftKey(draft.name)
      if (cmd === 'cd' && !draft.dir) return out([`cd: not a directory: ${arg}`])
      if (DRAFT_RESPONSES[key]) return out([DRAFT_RESPONSES[key]])
      if (key.startsWith('logo_v')) return out([RETIRED_LOGO])
      return out([`${cmd}: ${arg}: No such file or directory`])
    }

    // Unknown command
    const word = norm.split(' ')[0]
    const extra = UNKNOWN_LINES[unknownIdxRef.current % UNKNOWN_LINES.length]
    unknownIdxRef.current += 1
    return out([`zsh: command not found: ${word}`, { text: extra, tone: 'accent' }])
  }

  const answerHire = (raw) => {
    const lc = raw.trim().toLowerCase()
    echo(hireQuestionSegments(), raw)
    if (lc === '' || lc === 'y' || lc === 'yes') {
      push(HIRE_YES)
      // A plain link click hands mailto: to the visitor's mail app without touching the page.
      const link = document.createElement('a')
      link.href = `mailto:${CONTACT_EMAIL}`
      link.click()
    } else if (lc === 'n' || lc === 'no') {
      push([HIRE_NO])
    } else {
      push([HIRE_OTHER])
    }
    setMode('idle')
  }

  const complete = () => {
    const m = input.match(/^(\s*(?:cd|cat|open)\s+)(\S*)$/i)
    let options
    let head
    let partial
    if (m) {
      head = m[1]
      partial = m[2]
      const pre = /^~\/drafts\//i.test(partial) ? partial.slice(0, 9) : cwd === '~' && /^drafts\//i.test(partial) ? 'drafts/' : ''
      const base = cwd === 'drafts' || pre ? DRAFT_NAMES.map((n) => pre + n) : ['drafts/']
      options = base.filter((n) => n.toLowerCase().startsWith(partial.toLowerCase()))
    } else {
      head = ''
      partial = input.replace(/^\s+/, '')
      if (!partial) return
      options = COMPLETIONS.filter((c) => c.startsWith(partial.toLowerCase()))
    }
    if (options.length === 0) return
    if (options.length === 1) {
      const done = options[0]
      setInput(head + done + (done.endsWith('/') ? '' : m ? '' : ' '))
      return
    }
    const prefix = commonPrefix(options)
    if (prefix.length > partial.length) {
      setInput(head + prefix)
      return
    }
    echo(promptSegments(cwd), input)
    push([options.join('   ')])
  }

  const onKeyDown = (e) => {
    if (mode !== 'idle' && mode !== 'hire') {
      // While the Terminal prints (its intro, a running command), typing waits; Escape (close the
      // window), Tab (move focus) and browser / app shortcuts still go through.
      const passThrough = e.key === 'Escape' || e.key === 'Tab' || e.metaKey || e.ctrlKey || e.altKey
      if (!passThrough) e.preventDefault()
      return
    }
    const ctrl = e.ctrlKey && !e.metaKey && !e.altKey

    if (ctrl && (e.key === 'c' || e.key === 'C')) {
      e.preventDefault()
      if (mode === 'hire') {
        echo(hireQuestionSegments(), input)
        push([HIRE_CANCEL])
        setMode('idle')
      } else {
        echo(promptSegments(cwd), `${input}^C`)
      }
      setInput('')
      histIdxRef.current = null
      return
    }
    if (ctrl && (e.key === 'l' || e.key === 'L')) {
      e.preventDefault()
      setLines([])
      return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      const raw = input
      setInput('')
      histIdxRef.current = null
      if (mode === 'hire') return answerHire(raw)
      echo(promptSegments(cwd), raw)
      const norm = raw.trim().replace(/\s+/g, ' ')
      runCommand(raw)
      if (norm) setHistory((h) => [...h, norm])
      return
    }

    if (mode === 'hire') return

    if (e.key === 'Tab') {
      e.preventDefault()
      complete()
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (history.length === 0) return
      if (histIdxRef.current === null) {
        draftRef.current = input
        histIdxRef.current = history.length - 1
      } else {
        histIdxRef.current = Math.max(0, histIdxRef.current - 1)
      }
      setInput(history[histIdxRef.current])
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (histIdxRef.current === null) return
      const next = histIdxRef.current + 1
      if (next >= history.length) {
        histIdxRef.current = null
        setInput(draftRef.current)
      } else {
        histIdxRef.current = next
        setInput(history[next])
      }
    }
  }

  /** Text roles → theme tokens (Pixel Pop, light and dark). */
  const toneClass = (tone) => {
    switch (tone) {
      case 'dim':
        return T.textSubtle
      case 'accent':
      case 'prompt':
        return `${T.contentAccentText} font-medium`
      case 'path':
        return dark ? 'text-mos-term-path-night' : 'text-mos-term-path'
      case 'hi':
        return dark ? 'text-mos-term-hi-night' : 'text-mos-term-hi'
      // One monospace for every line: headings, banner and protocol stand out by capitals + weight + spacing
      case 'head':
        return `font-semibold uppercase tracking-wider ${T.textMuted}`
      case 'banner':
        return `font-semibold uppercase tracking-wider ${T.contentAccentText}`
      case 'protocol':
        return `font-semibold uppercase tracking-wider ${dark ? 'text-mos-protocol-night' : 'text-mos-protocol'}`
      default:
        return T.text
    }
  }

  const showPrompt = mode === 'idle' || mode === 'hire'
  const promptSegs = mode === 'hire' ? hireQuestionSegments() : promptSegments(cwd)
  const before = input.slice(0, caret)
  const under = input.slice(caret, caret + 1)
  const after = input.slice(caret + 1)

  const focusInput = () => {
    if (window.getSelection()?.toString()) return
    const el = inputRef.current
    if (!el) return
    // iOS opens the keyboard only for a focus made inside the tap itself, and not for a field that
    // already has focus, so a touch re-focuses it here, synchronously.
    if (isTouchScreen() && document.activeElement === el) el.blur()
    el.focus({ preventScroll: true })
  }

  return (
    <div
      ref={scrollRef}
      className={`mos-term-screen h-full cursor-text overflow-y-auto px-5 py-4 font-mono text-[13px] leading-[1.6] ${T.scrollRoot}`}
      onClick={focusInput}
    >
      <div role="log" aria-live="polite" aria-label="Terminal output">
        {lines.map((line) => (
          <div key={line.id} className="min-h-[1.6em] whitespace-pre-wrap [overflow-wrap:anywhere]">
            {line.segments.map((s, i) => (
              <span key={i} className={toneClass(s.tone)}>
                {s.text}
              </span>
            ))}
          </div>
        ))}
      </div>

      <div className={`flex items-baseline gap-2 ${showPrompt ? '' : 'sr-only'}`}>
        <label htmlFor="mos-terminal-input" className="shrink-0 whitespace-pre">
          {promptSegs.map((s, i) => (
            <span key={i} className={toneClass(s.tone)}>
              {s.text}
            </span>
          ))}
        </label>
        <div className="relative min-w-0 flex-1">
          {/* What you see: the typed line with a pixel block cursor (accent fill, like the icon's "_"). */}
          <span aria-hidden="true" className={`block min-h-[1.6em] whitespace-pre-wrap [overflow-wrap:anywhere] ${T.text}`}>
            {before}
            <span
              key={`${input}|${caret}`}
              className={focused ? `mos-term-cursor ${A.pulseDot} ${A.textOnAccent}` : ''}
              style={focused ? undefined : { boxShadow: `inset 0 0 0 1px ${A.hex}` }}
            >
              {under || '\u00A0'}
            </span>
            {after}
          </span>
          {/* What you type into: the real input, kept invisible over the line (16px on touch screens so
              iOS doesn't zoom the page when it takes focus). */}
          <input
            id="mos-terminal-input"
            ref={inputRef}
            value={input}
            onChange={(e) => {
              // A soft key tap for characters typed (not deleting, pasting, history or Tab completion).
              const kind = e.nativeEvent?.inputType ?? ''
              if (kind.startsWith('insert') && kind !== 'insertFromPaste' && e.target.value.length > input.length) {
                playSfx('key')
              }
              setInputValue(e.target.value)
              setCaret(e.target.selectionStart ?? e.target.value.length)
            }}
            onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? input.length)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={onKeyDown}
            readOnly={!showPrompt}
            enterKeyHint="go"
            inputMode="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className="absolute inset-0 h-full w-full border-0 bg-transparent p-0 font-mono text-[13px] text-transparent opacity-0 [@media(pointer:coarse)]:text-[16px] outline-none ring-0 focus:outline-none focus:ring-0"
            style={{ caretColor: 'transparent' }}
          />
        </div>
      </div>
    </div>
  )
}
