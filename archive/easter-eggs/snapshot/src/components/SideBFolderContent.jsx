import Moheetik_B_01 from '../assets/SideB/Moheetik_B_01.webp'
import Moheetik_B_02 from '../assets/SideB/Moheetik_B_02.jpg'
import Moheetik_B_03 from '../assets/SideB/Moheetik_B_03.jpg'
import Moheetik_B_04 from '../assets/SideB/Moheetik_B_04.jpg'
import Moheetik_B_05 from '../assets/SideB/Moheetik_B_05.jpg'
import Moheetik_B_06 from '../assets/SideB/Moheetik_B_06.jpg'
import Moheetik_B_07 from '../assets/SideB/Moheetik_B_07.jpg'

import Pay_B_01 from '../assets/SideB/Pay_B_01.jpg'

import Brewcha_B_01 from '../assets/SideB/Brewcha_B_01.jpg'
import Brewcha_B_02 from '../assets/SideB/Brewcha_B_02.jpg'

import Qaffatek_B_01 from '../assets/SideB/Qaffatek_B_01.jpeg'
import Qaffatek_B_02 from '../assets/SideB/Qaffatek_B_02.jpg'
import Qaffatek_B_03 from '../assets/SideB/Qaffatek_B_03.jpeg'
import Qaffatek_B_04 from '../assets/SideB/Qaffatek_B_04.jpg'
import Qaffatek_B_05 from '../assets/SideB/Qaffatek_B_05.jpg'
import Qaffatek_B_06 from '../assets/SideB/Qaffatek_B_06.jpg'

import RECLAB_B_01 from '../assets/SideB/RECLAB_B_01.jpg'
import RECLAB_B_02 from '../assets/SideB/RECLAB_B_02.jpg'
import RECLAB_B_03 from '../assets/SideB/RECLAB_B_03.jpg'
import RECLAB_B_04 from '../assets/SideB/RECLAB_B_04.jpg'
import RECLAB_B_05 from '../assets/SideB/RECLAB_B_05.webp'

import Random_B_01 from '../assets/SideB/Random_B_01.jpg'
import Random_B_02 from '../assets/SideB/Random_B_02.jpg'
import Random_B_03 from '../assets/SideB/Random_B_03.jpg'
import Random_B_04 from '../assets/SideB/Random_B_04.jpg'
import Random_B_05 from '../assets/SideB/Random_B_05.jpg'
import Random_B_07 from '../assets/SideB/Random_B_07.webp'

import Challenge_B_01 from '../assets/SideB/Challenge_B_01.webp'
import Challenge_B_02 from '../assets/SideB/Challenge_B_02.webp'
import Challenge_B_03 from '../assets/SideB/Challenge_B_03.webp'
import Challenge_B_04 from '../assets/SideB/Challenge_B_04.webp'
import Challenge_B_05 from '../assets/SideB/Challenge_B_05.webp'
import Challenge_B_06 from '../assets/SideB/Challenge_B_06.webp'

import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useDesktopHint } from '../utils/desktopHints'
import { useDevDesktopTest } from '../utils/devEggs'
import { BSIDE_HINT, BSIDE_SOLVED, bsideWrongAttempt } from '../utils/eggHints'
import { markTurned, useFlip } from '../utils/flip'
import { matchKey, saveKey, useKeys } from '../utils/keyring'
import { contentTokens } from '../utils/windowContentTheme'

const SECTIONS = [
  {
    id: 'moheetik',
    images: [
      { id: 'moheetik-1', src: Moheetik_B_01 },
      { id: 'moheetik-2', src: Moheetik_B_02 },
      { id: 'moheetik-3', src: Moheetik_B_03 },
      { id: 'moheetik-4', src: Moheetik_B_04 },
      { id: 'moheetik-5', src: Moheetik_B_05 },
      { id: 'moheetik-6', src: Moheetik_B_06 },
      { id: 'moheetik-7', src: Moheetik_B_07 },
    ],
  },
  { id: 'pay', images: [{ id: 'pay-1', src: Pay_B_01 }] },
  {
    id: 'brewcha',
    images: [
      { id: 'brewcha-1', src: Brewcha_B_01 },
      { id: 'brewcha-2', src: Brewcha_B_02 },
    ],
  },
  {
    id: 'qaffatek',
    images: [
      { id: 'qaffatek-1', src: Qaffatek_B_01 },
      { id: 'qaffatek-2', src: Qaffatek_B_02 },
      { id: 'qaffatek-3', src: Qaffatek_B_03 },
      { id: 'qaffatek-4', src: Qaffatek_B_04 },
      { id: 'qaffatek-5', src: Qaffatek_B_05 },
      { id: 'qaffatek-6', src: Qaffatek_B_06 },
    ],
  },
  {
    id: 'reclab',
    images: [
      { id: 'reclab-1', src: RECLAB_B_01 },
      { id: 'reclab-2', src: RECLAB_B_02 },
      { id: 'reclab-3', src: RECLAB_B_03 },
      { id: 'reclab-4', src: RECLAB_B_04 },
      { id: 'reclab-5', src: RECLAB_B_05 },
    ],
  },
  {
    id: 'random',
    images: [
      { id: 'random-1', src: Random_B_01 },
      { id: 'random-2', src: Random_B_02 },
      { id: 'random-3', src: Random_B_03 },
      { id: 'random-4', src: Random_B_04 },
      { id: 'random-5', src: Random_B_05 },
      { id: 'random-7', src: Random_B_07 },
    ],
  },
  {
    id: 'challenge',
    images: [
      { id: 'challenge-1', src: Challenge_B_01 },
      { id: 'challenge-2', src: Challenge_B_02 },
      { id: 'challenge-3', src: Challenge_B_03 },
      { id: 'challenge-4', src: Challenge_B_04 },
      { id: 'challenge-5', src: Challenge_B_05 },
      { id: 'challenge-6', src: Challenge_B_06 },
    ],
  },
]

const FLAT_GALLERY = SECTIONS.flatMap((s) => s.images)

/** The record turning over: the visible area spins 180° (reduced motion: a quick fade). */
const TURN_MS = 900
const FADE_MS = 180

function Gallery() {
  return (
    <div className="px-2 py-2 sm:px-3 sm:py-3">
      <div className="columns-2 gap-2 sm:columns-3 lg:columns-4">
        {FLAT_GALLERY.map((img) => (
          <div key={img.id} className="group mb-2 break-inside-avoid">
            <div className="overflow-hidden rounded-lg shadow-sm shadow-black/10 transition-transform duration-200 group-hover:scale-[1.02]">
              <img
                src={img.src}
                alt=""
                draggable={false}
                className="h-auto w-full"
                width={900}
                height={1200}
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Side B. Until the B-SIDE key is earned, the record is in upside down: the gallery shows the wrong way
 * up, with an upright footer to turn it over (B-SIDE step 1 — restoring the flipped desktop counts too).
 * The right way up, the sleeve asks what this side is called; naming it earns the key (step 2), and
 * from then on Side B simply opens. Solvable on its own, with or without GOTCHA and the flip.
 */
export default function SideBFolderContent({ uiTheme = 'light' }) {
  const keys = useKeys()
  const dev = useDevDesktopTest()
  const devTest = import.meta.env.DEV && dev.test === 'b-side'
  const earned = keys.includes('b-side') && !devTest
  return <SideB key={dev.nonce} uiTheme={uiTheme} earnedAtOpen={earned} />
}

function SideB({ uiTheme, earnedAtOpen }) {
  const T = contentTokens(uiTheme)
  const dark = uiTheme === 'dark'
  const reduceMotion = useReducedMotion()
  const { turned } = useFlip()
  // Earned before this window opened → just the gallery. Solved here → the success line stays for this visit.
  const [puzzle] = useState(!earnedAtOpen)
  const upright = !puzzle || turned
  const [solved, setSolved] = useState(false)
  const [answer, setAnswer] = useState('')
  const [clue, setClue] = useState(null) // { text, n }
  const scrollRef = useRef(null)
  const inputRef = useRef(null)
  const turning = useRef(null) // set while the turn plays: { anim, scrollTop } once it has finished

  const hintSlot = useDesktopHint('side-b', puzzle && !upright)

  /** Turn it over: spin the visible area, then swap to the upright gallery showing the same images. */
  const turnOver = () => {
    const el = scrollRef.current
    if (!el || turning.current) return
    turning.current = {}
    const finish = (anim) => {
      // The upside-down gallery mirrors scroll: what was in view stays in view once it's the right way up.
      turning.current = { done: true, anim, scrollTop: el.scrollHeight - el.scrollTop - el.clientHeight }
      markTurned()
    }
    if (!el.animate) {
      finish(null)
      return
    }
    const anim = reduceMotion
      ? el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-in', fill: 'forwards' })
      : el.animate(
          [
            { transform: 'rotate(0deg) scale(1)' },
            { transform: 'rotate(90deg) scale(0.62)' },
            { transform: 'rotate(180deg) scale(1)' },
          ],
          { duration: TURN_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' },
        )
    anim.onfinish = () => finish(anim)
  }

  // The swap, before paint: drop the turn, keep the view, and (reduced motion) fade back in.
  useLayoutEffect(() => {
    const t = turning.current
    if (!upright || !t?.done) return
    turning.current = null
    const el = scrollRef.current
    if (el) el.scrollTop = t.scrollTop
    t.anim?.cancel()
    if (reduceMotion && el?.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-out' })
    inputRef.current?.focus({ preventScroll: true }) // the button that had focus is gone: the sleeve takes it
  }, [upright, reduceMotion])

  const submit = (e) => {
    e.preventDefault()
    if (!answer.trim()) return
    if (matchKey(answer) === 'b-side') {
      saveKey('b-side')
      setSolved(true)
      return
    }
    setClue((c) => ({ text: bsideWrongAttempt(answer), n: (c?.n ?? 0) + 1 }))
    inputRef.current?.select()
  }

  const footerCls = dark ? 'border-white/10 bg-[#2E3137]' : 'border-[#23262D]/10 bg-[#F9F9F7]'
  const buttonCls = dark
    ? 'border-white/12 bg-white/5 text-[#F9F9F7] hover:bg-white/10'
    : 'border-[#23262D]/12 bg-white text-[#23262D] hover:bg-[#23262D]/5'
  const underline = dark ? 'border-[#F9F9F7]/40 focus:border-[#ACDEE7]' : 'border-[#23262D]/35 focus:border-[#82ADB5]'

  return (
    <div className={`flex h-full flex-col font-sans ${T.surface} ${T.text} ${T.contentProse}`}>
      <div
        ref={scrollRef}
        className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden ${T.scrollRootThin}`}
        aria-label={upright ? undefined : 'Side B gallery, upside down'}
      >
        <div style={upright ? undefined : { transform: 'rotate(180deg)' }}>
          <Gallery />
        </div>
      </div>

      {puzzle ? (
        <div className={`flex min-h-[52px] shrink-0 items-center gap-3 border-t px-4 py-2.5 ${footerCls}`}>
          {!upright ? (
            <>
              <p className={`min-w-0 flex-1 text-[13px] leading-snug ${T.textMuted}`} aria-hidden={!hintSlot}>
                <span className={hintSlot ? '' : 'invisible'}>{BSIDE_HINT}</span>
              </p>
              <button
                type="button"
                onClick={turnOver}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7BF7] ${buttonCls}`}
              >
                <RotateCcw size={14} strokeWidth={2} aria-hidden />
                Turn it over
              </button>
            </>
          ) : solved ? (
            <motion.p
              role="status"
              initial={{ opacity: 0, y: reduceMotion ? 0 : 3 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex-1 text-[13px] font-medium leading-snug ${T.contentAccentText}`}
            >
              {BSIDE_SOLVED}
            </motion.p>
          ) : (
            <form onSubmit={submit} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
              <label className="flex items-baseline gap-2 text-[13px] leading-snug">
                <span>This side is called</span>
                <input
                  ref={inputRef}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="____"
                  aria-label="This side is called"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className={`w-28 border-b bg-transparent px-0.5 pb-0.5 text-[13px] font-medium outline-none transition-colors placeholder:tracking-[0.2em] placeholder:opacity-50 ${underline}`}
                />
              </label>
              <button
                type="submit"
                aria-label="Check"
                className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4A7BF7] ${buttonCls}`}
              >
                <ArrowRight size={14} strokeWidth={2} aria-hidden />
              </button>
              <span role="status" className={`text-[12px] leading-snug ${T.textMuted}`}>
                {clue ? (
                  <motion.span
                    key={clue.n}
                    className="inline-block"
                    initial={{ opacity: 0, x: reduceMotion ? 0 : -3 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    {clue.text}
                  </motion.span>
                ) : null}
              </span>
            </form>
          )}
        </div>
      ) : null}
    </div>
  )
}
