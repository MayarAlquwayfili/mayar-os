import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { AnimatePresence } from 'framer-motion'
import FolderIcon from './assets/Folder.svg'
import AppIconMoheetik from './assets/Moheetik/AppIconMoheetik.svg'
import AppIconRECLAB from './assets/RECLAB/AppIconRECLAB.svg'
import MockupRECLABLab from './assets/RECLAB/MockupLab.svg'
import MockupRECLABWinCollection from './assets/RECLAB/MockupWinCollection.svg'
import RECLABPopup from './assets/RECLAB/RECLAB_POPUP.svg'
import RECLABButton from './assets/RECLAB/RECLAB_BUTTON.svg'
import MockupMoheetik01 from './assets/Moheetik/MockupMoheetik01.svg'
import MockupMoheetik02 from './assets/Moheetik/MockupMoheetik02.svg'
import MockupMoheetik03 from './assets/Moheetik/MockupMoheetik03.svg'
import Dock from './components/Dock'
import TopStatusBar from './components/TopStatusBar'
import BrewchaContent from './components/BrewchaContent'
import CreativeLabFolderContent from './components/CreativeLabFolderContent'
import SideBFolderContent from './components/SideBFolderContent'
import CashResearchContent from './components/CashResearchContent'
import SideBAlbumContent from './components/SideBAlbumContent'
import ImagePreviewContent from './components/ImagePreviewContent'
import HowToWorkContent from './components/HowToWorkContent'
import QaffatekContent from './components/QaffatekContent'
import SuhailContent from './components/SuhailContent'
import DraggableDesktopItem from './components/DraggableDesktopItem'
import AdminFolderCursorTip from './components/AdminFolderCursorTip'
import AdminNotifications from './components/AdminNotifications'
import IdentityNameSticker from './components/IdentityNameSticker'
import MobileEmptyState from './components/MobileEmptyState'
import OfflineOverlay from './components/OfflineOverlay'
import LockScreen from './components/LockScreen'
import CatchMeBall from './components/CatchMeBall'
import FlipControls from './components/FlipControls'
import { DevNewVisitorButton } from './components/EasterEggDevToolbar'
import NotionFolderIcon from './assets/Admin/Notion_Folder.svg'
import V60FolderIcon from './assets/Admin/V60_Folder.svg'
import FigmaFolderIcon from './assets/Admin/Figma_Folder.svg'
import { useWindowManager } from './hooks/useWindowManager'
import { desktopBox, desktopPoint, useFlip } from './utils/flip'
import {
  MOHEETIK_TOOLS,
  RECLAB_TOOLS,
  DESKTOP_FOLDERS,
  getOrganicAdminLayout,
  getOrganicDesktopFolderPositions,
} from './constants/projects'
import { INITIAL_MANUAL_TASKS } from './constants/manualTasks'
import { windowChrome, contentTokens } from './utils/windowContentTheme'
import { playDesktopDropSfx, preloadDesktopMountSfx } from './utils/desktopDropSfx'
import { getNotificationSfx } from './utils/notificationSfx'

const MENU_BAR_PX = 28
/** Viewports with `window.innerWidth <=` this value render only MobileEmptyState (no desktop shell / RECLAB grid). Includes iPad Pro 12.9" landscape (~1366px). */
const COMPACT_LAYOUT_MAX_WIDTH_PX = 1367
/** Desktop folder unlock stagger (CSS animation-delay only; single mount SFX on Accept) — Dock is unaffected */
const FOLDER_REVEAL_STAGGER_S = 0.085
const FOLDER_REVEAL_DURATION_S = 0.38
const FOLDER_REVEAL_STAGGER_MS = Math.round(FOLDER_REVEAL_STAGGER_S * 1000)
const FOLDER_REVEAL_DURATION_MS = Math.round(FOLDER_REVEAL_DURATION_S * 1000)
/** Accept loading overlay duration before folder reveal + mount SFX. */
const ACCEPT_LOADING_MS = 2000
/** Delay after reveal before opening Manual (last folder stagger + pop + buffer). */
const MANUAL_OPEN_AFTER_FOLDER_REVEAL_MS =
  (DESKTOP_FOLDERS.length - 1) * FOLDER_REVEAL_STAGGER_MS + FOLDER_REVEAL_DURATION_MS + 120
// Dock: bottom-4 (16px) + py-2 (16px) + icon (54px) + dot gap + dot = ~96px clearance
const DOCK_SAFE_PX = 96

/** Post-admin-flow desktop items — share selection state with standard folders. */
const DESKTOP_ITEM_FRAME_BASE =
  'box-border flex w-[132px] flex-col items-center gap-2 rounded-xl border p-3 text-center outline-none'
/** Applied only while idle — omit during drag so left/top are not transition-animated. */
const DESKTOP_ITEM_FRAME_IDLE_TRANSITION = 'transition-all duration-200'

function desktopItemSelectionClass(isSelected) {
  return isSelected
    ? 'border-[#FEF0BC]/45 bg-[#FEF0BC]/35 hover:bg-[#FEF0BC]/40'
    : 'border-transparent bg-transparent hover:border-transparent hover:bg-[#FEF0BC]/40'
}
const EDGE_PX = 10
/** Wider horizontal hit for NW/NE and north rail; keep ≤ title bar left padding so traffic lights stay clear. */
const N_HIT_X_PX = 12
/** Top strip of the window where north resize wins over title-bar drag (traffic lights use stopPropagation). */
const N_WINDOW_TOP_PRIORITY_PX = 6
/** North rail thickness just below the title bar (easier to grab than EDGE_PX alone). */
const N_CONTENT_RAIL_PX = 12
/** Matches MacWindow title bar `h-11` (2.75rem) — used for resize hit geometry. */
const MAC_WINDOW_TITLEBAR_PX = 44
const MIN_W = 500
const MIN_H = 400
/** Qaffatek — wide stage for sticky mockup + narrative columns. */
const MIN_W_QAFFATEK = 1400
const MIN_H_QAFFATEK = 750
/** RECLAB — same large floor as Qaffatek for rich media layout. */
const MIN_W_RECLAB = 1400
const MIN_H_RECLAB = 750

function minWindowSizeForTitle(title) {
  if (title === 'Qaffatek') return { w: MIN_W_QAFFATEK, h: MIN_H_QAFFATEK }
  if (title === 'RECLAB') return { w: MIN_W_RECLAB, h: MIN_H_RECLAB }
  return { w: MIN_W, h: MIN_H }
}

const RESIZE_CURSORS = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
}

function getResizeZone(clientX, clientY, rect, titleBarPx = MAC_WINDOW_TITLEBAR_PX) {
  const x = clientX - rect.left
  const y = clientY - rect.top
  const w = rect.width
  const h = rect.height
  const onS = y > h - EDGE_PX
  const onW = x < EDGE_PX
  const onE = x > w - EDGE_PX
  const onWN = x < N_HIT_X_PX
  const onEN = x > w - N_HIT_X_PX
  /** Very top of the window — full width can be `n` (corners nw/ne use wider X hit). */
  const onNWindowTop = y < N_WINDOW_TOP_PRIORITY_PX
  /** North edge in the first band below the title bar (wider than EDGE_PX for easier grabs). */
  const onNContent = y >= titleBarPx && y < titleBarPx + N_CONTENT_RAIL_PX

  if (onNWindowTop && onWN) return 'nw'
  if (onNWindowTop && onEN) return 'ne'
  if (onNWindowTop) return 'n'
  if (onNContent && onWN) return 'nw'
  if (onNContent && onEN) return 'ne'
  if (onNContent && !onWN && !onEN) return 'n'
  if (onS && onW) return 'sw'
  if (onS && onE) return 'se'
  if (onS) return 's'
  if (onW) return 'w'
  if (onE) return 'e'
  return null
}


const BODY_CLS    = 'text-[13.5px] leading-[1.8] tracking-[0.01em] text-gray-700'
const META_KEY_CLS = 'text-[10px] font-medium uppercase tracking-[0.09em] text-gray-400 mb-1'
const META_VAL_CLS = 'text-[13px] font-medium text-gray-900'

function MoheetikSplitContent({ uiTheme = 'light' }) {
  const T = contentTokens(uiTheme)
  return (
    <div
      className={`pointer-events-auto h-full overflow-y-auto text-left font-sans ${T.surface} ${T.text} ${T.scrollRoot} ${T.contentProse}`}
    >
      <div className="w-full max-w-[1200px] mx-auto px-6 py-8 sm:px-8 md:px-10">

        {/* ── Identity ───────────────────────────────────────── */}
        <header className="flex items-center gap-5 pb-6 mb-8 border-b border-gray-100">
          <img
            src={AppIconMoheetik}
            alt="Moheetik app icon"
            className="h-16 w-16 rounded-[14px] shadow-sm"
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] font-bold tracking-tight text-gray-900">Moheetik | محيطك</h1>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${T.pillDefault}`}
              >
                MVP
              </span>
            </div>
            <p className="mt-0.5 text-[13px] font-medium text-gray-500">
              Accessibility &amp; Navigation
            </p>
          </div>
        </header>

        {/* ── Overview Grid ──────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4 pb-8 mb-10 border-b border-gray-100">
          <div>
            <p className={META_KEY_CLS}>Timeline</p>
            <p className={META_VAL_CLS}>11/2025 - 1/2026</p>
          </div>
          <div>
            <p className={META_KEY_CLS}>My Role</p>
            <p className={META_VAL_CLS}>Lead iOS Developer &amp; Product Designer</p>
          </div>
          <div>
            <p className={META_KEY_CLS}>Project Type</p>
            <p className={META_VAL_CLS}>iOS App (Apple Developer Academy)</p>
          </div>
          <div>
            <p className={META_KEY_CLS}>Tools</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {MOHEETIK_TOOLS.map((t) => (
                <span
                  key={t}
                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${T.pillDefault}`}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* ── 01. The Challenge — text left, mockup right ─────── */}
        <section className="py-10 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] items-center gap-6 md:gap-[6%]">
          <div className="min-w-0">
            <p className={META_KEY_CLS + ' mb-3'}>01 — The Challenge</p>
            <h2 className="text-[24px] font-bold leading-tight tracking-tight text-gray-900 mb-4">
              GPS gets you to the building.<br />
              <span className="text-gray-400">It won&apos;t find the door handle.</span>
            </h2>
            <p className={BODY_CLS}>
              Arriving at an address is just the start of the real challenge. GPS
              can lead you to a building, but it won&apos;t find the door handle or
              the entrance. This is a gap in traditional navigation tools: they guide
              users to a location, but not through the environment around them. In our
              research, 27% of blind respondents identified mobility for people with
              disabilities as the sector most in need of a breakthrough. We built
              Moheetik to bridge this gap, helping users scan their surroundings,
              select a target, and navigate toward it with distance and directional
              guidance until the app confirms: &lsquo;Target reached.&rsquo;
            </p>
          </div>
          <div className="min-w-0">
            <img
              src={MockupMoheetik01}
              alt="App loading state and object list"
              className="w-full h-auto object-contain drop-shadow-none"
              width={960}
              height={560}
              loading="lazy"
              decoding="async"
            />
          </div>
        </section>

        {/* ── 02. The Solution — mockup left, text right ──────── */}
        <section className="py-10 border-t border-gray-100 grid grid-cols-1 md:grid-cols-[0.8fr_1.2fr] items-center gap-6 md:gap-[6%]">
          <div className="min-w-0">
            <img
              src={MockupMoheetik02}
              alt="Real-time detection grid"
              className="w-full h-auto object-contain drop-shadow-none"
              width={960}
              height={560}
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="min-w-0">
            <p className={META_KEY_CLS + ' mb-3'}>02 — The Solution</p>
            <h2 className="text-[24px] font-bold leading-tight tracking-tight text-gray-900 mb-4">
              Magic Tap. Haptic zones.<br />Arabic voice. Custom Core&nbsp;ML.
            </h2>
            <div className={`${BODY_CLS} space-y-4`}>
              <p>
                During usability testing, we realized we were designing for an
                experience we didn&apos;t fully understand. Since a tester advised us
                to practice VoiceOver, I haven&apos;t opened the app without it.
              </p>
              <p>
                To make navigation seamless, we integrated the{' '}
                <strong className="font-semibold text-gray-900">Magic Tap</strong> gesture
                as the primary interaction, allowing users to start and stop scanning
                with a simple gesture, and a 3-meter haptic zone where vibrations
                intensify as users get closer to their target.
              </p>
              <p>
                Our research also highlighted a major accessibility gap: limited Arabic
                language support in existing tools. We addressed this gap with real-time
                Arabic audio feedback, announcing detected objects and guiding users
                toward their selected targets.
              </p>
              <p>
                Furthermore, existing YOLO models lacked essential navigation classes,
                such as doors and stairs. To address this limitation, we developed and
                trained a separate custom model from scratch:{' '}
                <strong className="font-semibold text-gray-900">MoheetikModel</strong>,
                designed to recognize objects more relevant to users&apos; navigation
                needs.
              </p>
            </div>
          </div>
        </section>

        {/* ── 03. The Impact — text left, mockup right ────────── */}
        <section className="py-10 border-t border-gray-100 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] items-center gap-6 md:gap-[6%]">
          <div className="min-w-0">
            <p className={META_KEY_CLS + ' mb-3'}>03 — The Impact</p>
            <h2 className="text-[24px] font-bold leading-tight tracking-tight text-gray-900 mb-4">
              Small steps toward independent navigation.
            </h2>
            <p className={BODY_CLS}>
              Moheetik was one of only two projects selected for showcase from the
              Apple Developer Academy. We presented Moheetik at the Authority for
              Persons with Disabilities (APD), where users tested the app and
              independently located objects such as a bottle and a chair. We started
              by addressing navigation needs through objects like doors and stairs,
              with a vision to expand Moheetik to recognize everyday essentials beyond
              navigation.
            </p>
          </div>
          <div className="min-w-0">
            <img
              src={MockupMoheetik03}
              alt="Target reached and voice confirmation"
              className="w-full h-auto object-contain drop-shadow-none"
              width={960}
              height={560}
              loading="lazy"
              decoding="async"
            />
          </div>
        </section>

      </div>
    </div>
  )
}

function RECLABContent({ uiTheme = 'light' }) {
  const scrollRef = useRef(null)
  const sec2Ref   = useRef(null)  // S02 text (right) — BUTTON bell
  const sec3Ref   = useRef(null)  // S03 text (left)  — POPUP bell
  const sec4Ref   = useRef(null)  // S04 text (right) — Lab→WC blend

  // Bell-curve progress for floating icons (0=entering, 0.5=centred, 1=exiting)
  const [sec2RP, setSec2RP] = useState(0)
  const [sec3RP, setSec3RP] = useState(0)
  // Directional section-scroll progress for mockup blend (0=entered, 1=fully past)
  const [labToWCP, setLabToWCP] = useState(0)

  // readProgress: 0 = entering from bottom, 0.5 = centred, 1 = exiting from top
  const readProgress = useCallback((ref) => {
    const container = scrollRef.current
    const el = ref.current
    if (!container || !el) return 0
    const cRect = desktopBox(container)
    const eRect = desktopBox(el)
    const elCenter = eRect.top + eRect.height / 2 - cRect.top
    return Math.min(1, Math.max(0, 1 - elCenter / cRect.height))
  }, [])

  // sectionVisible: starts the moment the section's TOP enters the viewport from below.
  // Returns 0 at first pixel of visibility, rising to 1 as the section scrolls upward.
  const sectionVisible = useCallback((ref) => {
    const container = scrollRef.current
    const el = ref.current
    if (!container || !el) return 0
    const cRect = desktopBox(container)
    const eRect = desktopBox(el)
    // (cRect.bottom - eRect.top): 0 when section top == viewport bottom, positive as it scrolls up
    return Math.min(1, Math.max(0, (cRect.bottom - eRect.top) / cRect.height))
  }, [])

  const handleScroll = useCallback(() => {
    setSec2RP(readProgress(sec2Ref))
    setSec3RP(readProgress(sec3Ref))
    // 0.3 dead-zone: transition waits until 30% of S04 is visible, then ×8 makes it fast.
    const sec4Progress = Math.max(0, sectionVisible(sec4Ref) - 0.3)
    setLabToWCP(Math.min(1, sec4Progress * 8))
  }, [readProgress, sectionVisible])

  // ── Mockup: Lab is static through S02 & S03, blends to WC early in S04 ──
  const labOpacity = 1 - labToWCP
  const wcOpacity  = labToWCP

  // ── Bell-curve icons ─────────────────────────────────────────────────────
  // bell(p) = sin(p·π): 0 at entry, 1 at centre, 0 at exit
  const bell    = (p) => Math.pow(Math.sin(p * Math.PI), 6)
  const floatTY = (p) => (0.5 - p) * 72   // ±36 px cinematic drift

  // BUTTON strictly tracks S02 only
  const btnOpacity = bell(sec2RP)
  const btnTY      = floatTY(sec2RP)

  // Single POPUP tracks S03
  const popOpacity = bell(sec3RP)
  const popTY      = floatTY(sec3RP)

  const T = contentTokens(uiTheme)

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={`pointer-events-auto h-full overflow-x-hidden overflow-y-auto text-left font-sans ${T.surface} ${T.text} ${T.scrollRoot} ${T.contentProse}`}
    >

      {/* ── Header + Overview ─────────────────────────────────────────── */}
      <div className="w-full max-w-[min(90vw,1200px)] mx-auto px-[min(5vw,2rem)] pt-8 pb-6">
        <header className="flex items-center gap-5 pb-6 mb-8 border-b border-gray-100">
          <img
            src={AppIconRECLAB}
            alt="RECLAB app icon"
            className="h-16 w-16 rounded-[14px] shadow-sm"
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[20px] font-bold tracking-tight text-gray-900">RECLAB</h1>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${T.pillDefault}`}
              >
                MVP
              </span>
            </div>
            <p className="mt-0.5 text-[13px] font-medium text-gray-500">Lifestyle &amp; Productivity</p>
          </div>
        </header>
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4 pb-8 border-b border-gray-100">
          <div>
            <p className={META_KEY_CLS}>Timeline</p>
            <p className={META_VAL_CLS}>01/2026 – Present</p>
          </div>
          <div>
            <p className={META_KEY_CLS}>My Role</p>
            <p className={META_VAL_CLS}>iOS Developer &amp; Product Designer</p>
          </div>
          <div>
            <p className={META_KEY_CLS}>Project Type</p>
            <p className={META_VAL_CLS}>Personal Project</p>
          </div>
          <div>
            <p className={META_KEY_CLS}>Tools</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {RECLAB_TOOLS.map((t) => (
                <span
                  key={t}
                  className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${T.pillDefault}`}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── 01. The Challenge — full-width dramatic prologue ─────────── */}
      <div className="w-full max-w-[min(90vw,820px)] mx-auto px-[min(5vw,2rem)] py-24 text-left">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-6">
          01 — The Challenge
        </p>
        <h2 className="text-[28px] sm:text-[34px] font-bold tracking-tight leading-[1.2] text-gray-900 mb-8">
          &ldquo;What are your hobbies?&rdquo;<br />
          <span className="text-gray-400 font-normal">
            For a Multipotentialite, this is a trick question.
          </span>
        </h2>
        <p className="text-[15px] leading-[1.9] tracking-[0.01em] text-gray-600 mb-8">
          Being a &ldquo;Hobby Collector&rdquo; means constantly discovering new interests. But
          the excitement of starting something new doesn&apos;t always last. As curiosity shifts
          from one hobby to another, previous experiences are easily forgotten, leaving behind a
          collection of beginnings with little to look back on.
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-4">
          Community Insights
        </p>
        <p className="text-[15px] leading-[1.9] tracking-[0.01em] text-gray-600">
          Across hobbyist communities, a recurring feeling stood out:
        </p>
        <div className="space-y-3 my-10 max-w-[min(90vw,560px)] border-l-2 border-gray-200 pl-6 text-left">
          <p className="text-[15px] leading-[1.9] tracking-[0.01em] text-gray-500 italic">
            &ldquo;I joke that I only have one hobby, which is that I am a hobby collector.&rdquo;
          </p>
          <p className="text-[15px] leading-[1.9] tracking-[0.01em] text-gray-500 italic">
            &ldquo;I&apos;m rich in experience, but I have nothing to show for it.&rdquo;
          </p>
          <p className="text-[15px] leading-[1.9] tracking-[0.01em] text-gray-500 italic">
            &ldquo;Mastery isn&apos;t the point; gaining exposure is.&rdquo;
          </p>
        </div>
        <p className="text-[15px] leading-[1.9] tracking-[0.01em] text-gray-600 mb-6">
          Traditional productivity apps often focus on tracking completion. They treat activities
          as tasks to check off, rather than experiences worth remembering. As a result, small
          achievements, from perfecting a new matcha recipe to folding 100 paper stars, can easily
          go unrecorded.
        </p>
        <p className="text-[16px] leading-[1.8] tracking-[0.01em] font-semibold text-gray-900">
          Every &lsquo;Day 1&rsquo; deserves more than a checkmark. It needs a Record.
        </p>
      </div>

      {/* ── Main Stage — sticky phone + 3 text sections ─────────────────
           Tablet 768–1179: [1fr phone | 1.5fr text stack] — phone left, no squeezed 3-col
           Desktop ≥1180: [1fr | min(45vw,400px) phone | 1.2fr] — alternating text L/R

           S02 / S04  wide desktop: col 3  ·  S03: col 1
           Tablet: all three sections col 2 beside the phone                    ── */}
      <div className="w-full max-w-[min(90vw,1200px)] mx-auto px-[min(5vw,2rem)] pb-24 min-w-0">
        <div
          className="grid min-w-0 grid-cols-1 items-start md:max-[1179px]:grid-cols-[1fr_1.5fr] md:max-[1179px]:gap-x-[min(0.75rem,2vw)]
                     min-[1180px]:grid-cols-[1fr_min(45vw,400px)_1.2fr] min-[1180px]:gap-x-8 xl:gap-x-10"
        >

          {/* ══ STICKY PHONE — tablet col 1 · desktop col 2 · rows 1–3 ═══ */}
          <div
            className="min-w-0 max-w-full md:max-[1179px]:col-start-1 md:max-[1179px]:row-start-1 md:max-[1179px]:row-end-4
                       min-[1180px]:col-start-2 min-[1180px]:row-start-1 min-[1180px]:row-end-4 md:sticky top-0
                       flex items-center justify-center h-screen min-h-0 py-8 md:py-0"
            style={{ zIndex: 10 }}
          >
            <div className="relative mx-auto aspect-[400/866] w-full max-w-[min(90vw,400px)] shrink-0 md:max-[1179px]:max-w-full">
              {/* MockupLab — static through S02 + S03, fades as S04 scrolls */}
              <img
                src={MockupRECLABLab}
                alt="RECLAB Lab screen"
                className="absolute inset-0 h-full w-full object-contain"
                width={400}
                height={866}
                loading="lazy"
                decoding="async"
                style={{ opacity: labOpacity }}
              />
              {/* MockupWinCollection — fades in across S04 */}
              <img
                src={MockupRECLABWinCollection}
                alt="RECLAB Win Collection"
                className="absolute inset-0 h-full w-full object-contain"
                width={400}
                height={866}
                loading="lazy"
                decoding="async"
                style={{ opacity: wcOpacity }}
              />

              {/* RECLAB_BUTTON — LEFT gutter, tied strictly to S02 */}
              <img
                src={RECLABButton}
                alt="RECLAB record button"
                width={560}
                height={200}
                loading="lazy"
                decoding="async"
                style={{
                  position: 'absolute',
                  right: 'calc(100% + min(36px, 4vw))',
                  top: '50%',
                  width: 'min(90vw, 280px)',
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.12))',
                  opacity: btnOpacity,
                  transform: `translateY(calc(-50% + ${btnTY}px))`,
                  pointerEvents: 'none',
                }}
              />

              {/* RECLAB_POPUP — RIGHT gutter, tied strictly to S03 */}
              <img
                src={RECLABPopup}
                alt="RECLAB randomizer popup"
                width={600}
                height={400}
                loading="lazy"
                decoding="async"
                style={{
                  position: 'absolute',
                  left: 'calc(100% + min(36px, 4vw))',
                  top: '50%',
                  width: 'min(90vw, 300px)',
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 8px 20px rgba(0,0,0,0.12))',
                  opacity: popOpacity,
                  transform: `translateY(calc(-50% + ${popTY}px))`,
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>

          {/* ══ S02 — tablet col 2 row 1 · desktop col 3 ═════════════════ */}
          <section
            ref={sec2Ref}
            className="min-w-0 max-w-full overflow-x-hidden md:max-[1179px]:col-start-2 md:max-[1179px]:row-start-1 min-[1180px]:col-start-3 min-[1180px]:row-start-1 flex items-center py-16 min-h-[85vh]"
          >
            <div className="min-w-0 w-full max-w-full break-words min-[1180px]:max-w-[min(100%,32rem)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                02 — The Solution
              </p>
              <h2 className="text-[28px] font-bold leading-[1.2] tracking-tight text-gray-900 mb-6">
                Don&apos;t just do it.<br />
                <span className="text-gray-400 font-normal">Hit REC.</span>
              </h2>
              <div className="space-y-5 text-[15px] leading-[1.9] tracking-[0.01em] text-gray-600">
                <p>
                  RECLAB transforms the idea of a personal memory box into an interactive
                  Recording Lab for Hobby Collectors.
                </p>
                <p>
                  I designed the experience around three key interactions: recording new
                  interests as experiments, using the Randomizer to discover what to try next,
                  and building a personal Collection of Wins to revisit completed experiences.
                </p>
                <p>
                  Inspired by the old-school tape recorders used by scientists in movies, the
                  interface carries this concept into the product through its
                  recording-inspired experience and visual language.
                </p>
              </div>
            </div>
          </section>

          {/* ══ S03 — tablet col 2 row 2 · desktop col 1 ═════════════════ */}
          <section
            ref={sec3Ref}
            className="min-w-0 max-w-full overflow-x-hidden md:max-[1179px]:col-start-2 md:max-[1179px]:row-start-2 min-[1180px]:col-start-1 min-[1180px]:row-start-2 flex items-center py-16 min-h-[85vh]"
          >
            <div className="min-w-0 w-full max-w-full break-words">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                03 — The Impact
              </p>
              <h2 className="text-[28px] font-bold leading-[1.2] tracking-tight text-gray-900 mb-6">
                A little idea, turned into a working MVP.
              </h2>
              <div className="space-y-5 text-[15px] leading-[1.9] tracking-[0.01em] text-gray-600">
                <p>
                  RECLAB started with a simple Summer List: a collection of random things I was
                  curious to explore. The idea was to turn that personal habit into something
                  more meaningful, a space where every experiment could be recorded and revisited.
                </p>
                <p>
                  The project grew into an iOS MVP, giving me the opportunity to take it from
                  concept to implementation while bringing product design and development
                  together in one experience.
                </p>
              </div>
              <p className="mt-6 text-[16px] leading-[1.8] tracking-[0.01em] font-semibold text-gray-900">
                Every experiment deserves a record, even the ones that are still in progress.
              </p>
            </div>
          </section>

          {/* ══ S04 — tablet col 2 row 3 · desktop col 3 ═════════════════ */}
          <section
            ref={sec4Ref}
            className="min-w-0 max-w-full overflow-x-hidden md:max-[1179px]:col-start-2 md:max-[1179px]:row-start-3 min-[1180px]:col-start-3 min-[1180px]:row-start-3 flex items-center py-16 min-h-[85vh]"
          >
            <div className="min-w-0 w-full max-w-full break-words">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                03 — The Impact
              </p>
              <h2 className="text-[28px] font-bold leading-[1.2] tracking-tight text-gray-900 mb-6">
                What&apos;s Next?
              </h2>
              <div className="space-y-5 text-[15px] leading-[1.9] tracking-[0.01em] text-gray-600">
                <p>
                  RECLAB is still a work in progress. The next step is to refine the experience,
                  improve the app based on further development and testing, and eventually bring
                  it to the App Store.
                </p>
                <p>
                  The goal is to make RECLAB a space where more Hobby Collectors can document
                  their experiments and build a collection of their own.
                </p>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}

function CVContent({ uiTheme = 'light' }) {
  const T = contentTokens(uiTheme)
  const bulletDot = T.contentAccentBulletBefore
  return (
    <div
      className={`h-full overflow-y-auto font-sans ${T.surface} ${T.text} ${T.scrollRootThin} ${T.contentProse}`}
    >
      {/* Centered content column — expands with the window, overflow-safe */}
      <div className="mx-auto w-full max-w-[820px] min-w-0 overflow-x-hidden break-words px-8 pb-12 pt-10 sm:px-10 md:px-14 lg:px-16">

        {/* ── Header ── */}
        <header className="mb-6 pb-5">
          <h1 className="text-[20px] font-bold tracking-tight text-gray-900 sm:text-[23px] md:text-[26px]">
            Mayar Alquwayfili
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-gray-500">
            Riyadh&nbsp;&nbsp;·&nbsp;&nbsp;
            <a href="mailto:mf.alquwayfili@gmail.com" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">mf.alquwayfili@gmail.com</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;054767478&nbsp;&nbsp;·&nbsp;&nbsp;
            <a href="https://github.com/MayarAlquwayfili" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">GitHub</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;
            <a href="https://www.linkedin.com/in/mayar-alquwayfili/" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">LinkedIn</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;
            <a href="https://www.behance.net/mayaralquway" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">Behance</a>
          </p>
        </header>

        {/* ── Profile ── */}
        <Section title="Profile">
          <p className="text-[13.5px] leading-7 text-gray-700">
          Economics senior and Apple Developer Academy alumna focused on building user-centered digital products. I combine business strategy, product thinking, UI/UX design, and technical implementation to turn ideas into impactful products from concept to launch.
          </p>
        </Section>

        {/* ── Apple Developer Academy (separate from university education) ── */}
        <Section title="Apple Developer Academy">
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Apple Developer Academy at TUWAIQ"
            meta="Education Scholarship"
            date="Aug 2025 – Jun 2026"
          />
        </Section>

        {/* ── Education ── */}
        <Section title="Education">
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Princess Nourah Bint Abdulrahman University"
            meta="Bachelor's degree, Economics"
            date="2022 – Present"
          />
        </Section>

        {/* ── Projects ── */}
        <Section title="Projects">
        <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Suhail — Apple Developer Academy"
            titleHref="https://apps.apple.com/app/suhail/id6775820204"
            meta="Product Designer"
            date="Mar 2026 – Present"
            bullets={[
              'Designed an iOS safety app to preserve critical trip details and alert emergency contacts, bridging the information gap to accelerate desert rescue missions.',
              'Built a scalable design system utilizing advanced Figma components to ensure a consistent UI.',
              'Showcased the project on stage at the Apple Developer Academy graduation.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="RECLAB App — Personal Project"
            meta="Product Designer & iOS Developer"
            date="Jan 2026 – Present"
            bullets={[
              'Developed an iOS personal-logging app for multipotentialites to document and track diverse experiments.',
              'Designed a clean, native card-based UI in Figma, turning the initial concept into a fully functional application.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Qaffatek — Apple Developer Academy"
            titleHref="https://apps.apple.com/sa/app/%D9%82%D9%81%D8%B7%D8%AA%D9%83/id6757811186"
            meta="Product Designer & iOS Developer"
            date="Sep 2025 – Mar 2026"
            bullets={[
              'Launched an iOS game to the App Store, transforming a traditional paper game into a digital experience.',
              'Built with SwiftUI and MVVM architecture, implementing improvements based on beta user feedback.',
              'Designed a Figma interface for instant role assignment and focus on real-world interaction.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Moheetik App — Apple Developer Academy"
            meta="Lead iOS Developer & Product Designer"
            date="Nov 2025 – Jan 2026"
            bullets={[
              'Developed an assistive app for visually impaired users using real-time Arabic audio and haptic feedback.',
              'Engineered a custom Core ML model to detect doors and stairs, surpassing standard model limitations.',
              'Showcased the functional MVP at the Authority for People with Disability (APD) to validate the solution with users.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Brewcha Studio — Entrepreneurship Project"
            meta="Product Manager & Designer"
            date="Sep 2025 – Nov 2025"
            bullets={[
              'Led the end-to-end development of a DIY beverage workshop, managing the strategic vision and final report coordination.',
              'Designed brand identity and Figma prototypes for packaging, stickers, and cards.',
              'Executed a live prototype workshop, directing team roles and operations to validate the business model through user feedback.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Digital Payments Impact on Korean SMEs — Research"
            meta="Independent Researcher"
            date="Sep 2025 – Nov 2025"
            bullets={[
              'Analyzed 10 years of Korean macroeconomic data using R to measure SME survival rates.',
              'Developed Multiple Linear Regression and EFA models to evaluate financial trends.',
              'Identified that a hybrid payment ecosystem significantly reduces operational risks for small businesses during economic crises.',
            ]}
          />
        </Section>

        {/* ── Certifications ── */}
        <Section title="Certifications">
          <ul className="space-y-2 text-[13px] text-gray-700">
            <li className="flex items-baseline justify-between gap-4 leading-relaxed">
              <span>UX Design Virtual Work Experience (Foodics × Misk)</span>
              <span className="shrink-0 text-gray-400">Oct 2025</span>
            </li>
            <li className="flex items-baseline justify-between gap-4 leading-relaxed">
              <span>Introduction to Securities &amp; Investment (CME-1), CISI</span>
              <span className="shrink-0 text-gray-400">Aug 2025</span>
            </li>
            <li className="flex items-baseline justify-between gap-4 leading-relaxed">
              <a
                href="https://www.udacity.com/certificate/e/8f9e5572-e489-11ef-b41c-ab762a8ad8e8"
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-2 hover:underline hover:text-gray-900 transition-colors"
              >
                BSF Intro to Financial Sustainability, Udacity
              </a>
              <span className="shrink-0 text-gray-400">Feb 2025</span>
            </li>
            <li className="flex items-baseline justify-between gap-4 leading-relaxed">
              <span>Data Fundamentals, IBM</span>
              <span className="shrink-0 text-gray-400">Oct 2024</span>
            </li>
          </ul>
        </Section>

        {/* ── Skills ── */}
        <Section title="Skills">
          <div className="space-y-2.5 text-[13px] leading-relaxed text-gray-700">
            {[
             ['Product', 'Product Strategy, Design Thinking, Business Strategy (BMC, Value Proposition), User Research (Interviews & Usability Testing), Market & Competitive Analysis, Agile (Scrum), MVP Definition, Feature Prioritization, Product Roadmapping, Product Documentation .'],
             ['Design', 'Figma (Auto Layout, Components), Design Systems, User Flows, Apple HIG, Developer Handoff.'],
             ['Technical', 'Swift, SwiftUI, MVVM Architecture, Git/GitHub, Core ML, TestFlight, App Store Connect.'],
            ].map(([cat, items]) => (
              <p key={cat}>
                <span className="font-semibold text-gray-900">{cat}:&nbsp;</span>{items}
              </p>
            ))}
          </div>
        </Section>

        {/* ── Download button ── */}
        <div className="mt-10 flex justify-start border-t border-gray-100 pt-7">
          <a
            href={`${import.meta.env.BASE_URL}Mayar_Alquwayfili_CV.pdf`}
            download="Mayar_Alquwayfili_CV.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-6 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-gray-700"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download PDF
          </a>
        </div>

      </div>
    </div>
  )
}

/* ── Resume sub-components ─────────────────────────────────────────────────── */

function Section({ title, children }) {
  return (
    <section className="mb-8 border-t border-gray-100 pt-6 first:border-t-0 first:pt-0">
      <h2 className="mb-4 text-[10.5px] font-bold uppercase tracking-[0.13em] text-gray-400">
        {title}
      </h2>
      {children}
    </section>
  )
}

function CVEntry({ title, titleHref, meta, date, bullets, bulletBeforeAccent }) {
  return (
    <div className="mb-5 last:mb-0">
      <div className="flex items-baseline justify-between gap-4">
        {/* Title — optionally a link */}
        {titleHref ? (
          <a
            href={titleHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-baseline gap-1.5 text-[13.5px] font-semibold text-gray-900 hover:text-gray-600 transition-colors"
          >
            {title}
            {/* external link icon */}
            <svg
              className="mb-[-1px] h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-60"
              viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden
            >
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </a>
        ) : (
          <p className="text-[13.5px] font-semibold text-gray-900">{title}</p>
        )}
        <span className="shrink-0 text-[12px] text-gray-400">{date}</span>
      </div>

      {/* Role / type — italic, lighter gray */}
      {meta && (
        <p className="mt-0.5 text-[12.5px] italic text-gray-400">{meta}</p>
      )}

      {/* Bullets */}
      {bullets && bullets.length > 0 && (
        <ul className="mt-2.5 space-y-1.5 pl-4">
          {bullets.map((b) => (
            <li
              key={b}
              className={`relative text-[13px] leading-7 text-gray-700
                         before:absolute before:left-[-13px] before:top-[0.65em]
                         before:h-[5px] before:w-[5px] before:rounded-full
                         ${bulletBeforeAccent ?? 'before:bg-gray-300'} before:content-['']`}
            >
              {b}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// Per-title window presets: { w, h, centered }
const WINDOW_PRESETS = {
  'How to Work with Me': { w: 440, h: 560, centered: true },
  Lab: { w: 440, h: 400, centered: true },
  /** Suhail — wide enough for the 0.8fr / 1.2fr split, embedded PDF toolbars and paired screens. */
  Suhail: { w: 1200, h: 720, centered: true },
  Qaffatek: { w: 1400, h: 750, centered: true },
  RECLAB: { w: 1400, h: 750, centered: true },
  'cash-obsolete-research': { w: 1080, h: 800, centered: true },
  'Side B': { w: 960, h: 640, centered: true },
  SIDE_B_ALBUM: { w: 720, h: 520, centered: true },
  IMAGE_PREVIEW: { w: 820, h: 680, centered: true },
  NOTION_SLIDER: { w: 800, h: 620, centered: true },
}

function MacWindow({
  id: _id,
  title,
  zIndex,
  initialX,
  initialY,
  onClose,
  onMinimize,
  onFocus,
  openOrFocusWindow,
  variant = 'default',
  sideBAlbumKey,
  imagePreview,
  uiTheme = 'light',
  manualTasks,
  setManualTasks,
}) {
  const chrome = windowChrome(uiTheme)

  const preset =
    variant === 'side-b-album'
      ? WINDOW_PRESETS.SIDE_B_ALBUM ?? {}
      : variant === 'image-preview'
        ? WINDOW_PRESETS.IMAGE_PREVIEW ?? {}
        : variant === 'notion-slider'
          ? WINDOW_PRESETS.NOTION_SLIDER ?? {}
          : WINDOW_PRESETS[title] ?? {}
  const { w: baseMinW, h: baseMinH } = minWindowSizeForTitle(title)
  // Never let a window's floor exceed the visible desktop (e.g. Qaffatek / RECLAB at 1368px).
  const minW = Math.min(baseMinW, window.innerWidth)
  const minH = Math.min(baseMinH, window.innerHeight - MENU_BAR_PX)
  const defaultW = preset.w ?? 700
  const defaultH = preset.h ?? 500
  const initialW = Math.min(Math.max(minW, defaultW), window.innerWidth)
  const initialH = Math.min(Math.max(minH, defaultH), window.innerHeight - MENU_BAR_PX)

  const [position, setPosition] = useState(() => {
    if (preset.centered) {
      return {
        x: Math.max(0, Math.round((window.innerWidth  - initialW) / 2)),
        y: Math.max(28, Math.round((window.innerHeight - initialH) / 2)),
      }
    }
    return { x: initialX ?? 60, y: initialY ?? 48 }
  })
  const [size, setSize] = useState({ w: initialW, h: initialH })
  const [isDragging, setIsDragging] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)
  const [hoverZone, setHoverZone] = useState(null)

  const restoredRef = useRef({
    position: { x: 0, y: 0 },
    size: { w: initialW, h: initialH },
  })
  const dragOffsetRef = useRef({ x: 0, y: 0 })
  const resizeRef = useRef(null)
  const dragMoveRafRef = useRef(0)
  const dragMovePendingRef = useRef(null)
  const resizeMoveRafRef = useRef(0)
  const resizeMovePendingRef = useRef(null)

  const windowRef = useRef(null)

  const syncHoverZone = useCallback((e) => {
    if (!windowRef.current || isMaximized || isDragging || isResizing) {
      setHoverZone(null)
      return
    }
    const rect = desktopBox(windowRef.current)
    const z = getResizeZone(desktopPoint(e).x, desktopPoint(e).y, rect)
    setHoverZone(z)
  }, [isMaximized, isDragging, isResizing])

  // While dragging or resizing, the pointer sweeps across window content: block text selection.
  useEffect(() => {
    if (!isDragging && !isResizing) return
    const body = document.body
    const prevUserSelect = body.style.userSelect
    const prevWebkitUserSelect = body.style.webkitUserSelect
    body.style.userSelect = 'none'
    body.style.webkitUserSelect = 'none'
    window.getSelection()?.removeAllRanges()
    return () => {
      body.style.userSelect = prevUserSelect
      body.style.webkitUserSelect = prevWebkitUserSelect
    }
  }, [isDragging, isResizing])

  const startResize = useCallback((e, zoneOverride) => {
    const el = windowRef.current
    if (!el || e.button !== 0) return false
    const rect = desktopBox(el)
    const zone = zoneOverride ?? getResizeZone(desktopPoint(e).x, desktopPoint(e).y, rect)
    if (!zone) return false
    e.preventDefault()
    e.stopPropagation()
    resizeRef.current = {
      zone,
      startX: desktopPoint(e).x,
      startY: desktopPoint(e).y,
      startW: rect.width,
      startH: rect.height,
      startLeft: rect.left,
      startTop: rect.top,
    }
    setIsResizing(true)
    return true
  }, [])

  useEffect(() => {
    if (!isDragging) return
    const flushDrag = () => {
      dragMoveRafRef.current = 0
      const e = dragMovePendingRef.current
      dragMovePendingRef.current = null
      if (!e) return
      const el = windowRef.current
      if (!el) return
      const w = el.offsetWidth
      const h = el.offsetHeight
      const maxX = Math.max(0, window.innerWidth - w)
      const maxY = Math.max(MENU_BAR_PX, window.innerHeight - h - DOCK_SAFE_PX)
      let nx = desktopPoint(e).x - dragOffsetRef.current.x
      let ny = desktopPoint(e).y - dragOffsetRef.current.y
      setPosition({
        x: Math.max(0, Math.min(nx, maxX)),
        y: Math.max(MENU_BAR_PX, Math.min(ny, maxY)),
      })
    }
    const onMouseMove = (e) => {
      dragMovePendingRef.current = e
      if (dragMoveRafRef.current) return
      dragMoveRafRef.current = requestAnimationFrame(flushDrag)
    }
    const onMouseUp = () => {
      if (dragMoveRafRef.current) {
        cancelAnimationFrame(dragMoveRafRef.current)
        dragMoveRafRef.current = 0
      }
      flushDrag()
      setIsDragging(false)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      if (dragMoveRafRef.current) {
        cancelAnimationFrame(dragMoveRafRef.current)
        dragMoveRafRef.current = 0
      }
      dragMovePendingRef.current = null
    }
  }, [isDragging])

  useEffect(() => {
    if (!isResizing || !resizeRef.current) return
    const { zone, startX, startY, startW, startH, startLeft, startTop } =
      resizeRef.current

    const flushResize = () => {
      resizeMoveRafRef.current = 0
      const e = resizeMovePendingRef.current
      resizeMovePendingRef.current = null
      if (!e) return

      const dx = desktopPoint(e).x - startX
      const dy = desktopPoint(e).y - startY
      let newW = startW
      let newH = startH
      let newL = startLeft
      let newT = startTop

      if (zone.includes('e')) newW = startW + dx
      if (zone.includes('s')) newH = startH + dy
      if (zone.includes('w')) {
        const propW = startW - dx
        newL = startLeft + (startW - propW)
        newW = propW
      }
      if (zone.includes('n')) {
        const propH = startH - dy
        newT = startTop + (startH - propH)
        newH = propH
      }
      if (newL < 0) {
        newW += newL
        newL = 0
      }
      if (newT < MENU_BAR_PX) {
        newH += newT - MENU_BAR_PX
        newT = MENU_BAR_PX
      }
      if (newL + newW > window.innerWidth) newW = window.innerWidth - newL
      if (newT + newH > window.innerHeight - DOCK_SAFE_PX) newH = window.innerHeight - DOCK_SAFE_PX - newT

      newW = Math.max(minW, newW)
      newH = Math.max(minH, newH)

      if (zone.includes('w')) {
        newL = startLeft + startW - newW
      }
      if (zone.includes('n')) {
        newT = startTop + startH - newH
      }

      if (newL < 0) {
        newL = 0
        if (zone.includes('w')) {
          newW = Math.max(minW, startLeft + startW)
        }
      }
      if (newT < MENU_BAR_PX) {
        newT = MENU_BAR_PX
        if (zone.includes('n')) {
          newH = Math.max(minH, startTop + startH - MENU_BAR_PX)
        }
      }
      if (newL + newW > window.innerWidth) {
        newW = Math.max(minW, window.innerWidth - newL)
      }
      if (newT + newH > window.innerHeight - DOCK_SAFE_PX) {
        newH = Math.max(minH, window.innerHeight - DOCK_SAFE_PX - newT)
      }

      setPosition({ x: newL, y: newT })
      setSize({ w: newW, h: newH })
    }

    const onMouseMove = (e) => {
      resizeMovePendingRef.current = e
      if (resizeMoveRafRef.current) return
      resizeMoveRafRef.current = requestAnimationFrame(flushResize)
    }

    const onMouseUp = () => {
      if (resizeMoveRafRef.current) {
        cancelAnimationFrame(resizeMoveRafRef.current)
        resizeMoveRafRef.current = 0
      }
      flushResize()
      setIsResizing(false)
      resizeRef.current = null
      setHoverZone(null)
      resizeMovePendingRef.current = null
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      if (resizeMoveRafRef.current) {
        cancelAnimationFrame(resizeMoveRafRef.current)
        resizeMoveRafRef.current = 0
      }
      resizeMovePendingRef.current = null
    }
  }, [isResizing, minW, minH])

  const onTitleBarMouseDown = (e) => {
    onFocus?.()
    if (e.button !== 0 || isMaximized) return
    const el = windowRef.current
    if (!el) return
    const rect = desktopBox(el)
    const zone = getResizeZone(desktopPoint(e).x, desktopPoint(e).y, rect)
    // North / top corners: must resize, not drag — cursor already shows ns / diagonal handles.
    if (zone === 'n' || zone === 'nw' || zone === 'ne') {
      startResize(e, zone)
      return
    }
    e.preventDefault()
    e.stopPropagation()
    dragOffsetRef.current = {
      x: desktopPoint(e).x - rect.left,
      y: desktopPoint(e).y - rect.top,
    }
    setIsDragging(true)
  }

  const onShellMouseDown = (e) => {
    onFocus?.()
    if (e.button !== 0 || isMaximized) return
    if (e.target.closest('[data-titlebar]')) return
    startResize(e)
  }

  const toggleMaximize = () => {
    if (isMaximized) {
      const { position: p, size: s } = restoredRef.current
      setPosition(p)
      setSize({ w: Math.max(minW, s.w), h: Math.max(minH, s.h) })
      setIsMaximized(false)
    } else {
      restoredRef.current = {
        position: { ...position },
        size: { ...size },
      }
      setPosition({ x: 0, y: MENU_BAR_PX })
      setSize({
        w: window.innerWidth,
        h: window.innerHeight - MENU_BAR_PX,
      })
      setIsMaximized(true)
      setHoverZone(null)
    }
  }

  const shellCursor =
    !isMaximized && hoverZone && !isDragging && !isResizing
      ? RESIZE_CURSORS[hoverZone]
      : undefined

  const windowStyle = isMaximized
    ? {
        left: 0,
        top: MENU_BAR_PX,
        width: '100vw',
        height: `calc(100vh - ${MENU_BAR_PX}px)`,
        zIndex,
      }
    : {
        left: position.x,
        top: position.y,
        width: size.w,
        height: size.h,
        cursor: shellCursor,
        zIndex,
        ...(isDragging || isResizing ? { willChange: 'left, top, width, height' } : {}),
      }

  return (
    <div
      ref={windowRef}
      data-desktop-window
      className={`fixed flex flex-col overflow-hidden font-sans ${chrome.shell} ${
        isMaximized ? 'rounded-none border-t-0' : 'rounded-xl'
      }`}
      style={windowStyle}
      role="dialog"
      aria-labelledby="mac-window-title"
      aria-modal="true"
      onMouseMove={syncHoverZone}
      onMouseLeave={() => !isResizing && setHoverZone(null)}
      onMouseDown={onShellMouseDown}
    >
      <div
        data-titlebar
        className={`relative flex h-11 shrink-0 select-none items-center px-4 ${chrome.titleBar} ${
          isMaximized
            ? 'cursor-default'
            : isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab active:cursor-grabbing'
        }`}
        style={shellCursor ? { cursor: shellCursor } : undefined}
        onMouseDown={onTitleBarMouseDown}
      >
        {/* Traffic lights */}
        <div className="flex items-center gap-[7px]">
          <button
            type="button"
            aria-label="Close window"
            className="h-3 w-3 cursor-pointer rounded-full bg-[#ff5f56] transition-opacity hover:opacity-80"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={onClose}
          />
          <button
            type="button"
            aria-label="Minimize window"
            className={`h-3 w-3 rounded-full bg-[#ffbd2e] transition-opacity ${
              onMinimize ? 'cursor-pointer hover:opacity-80' : 'cursor-default opacity-90'
            }`}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => onMinimize?.()}
            disabled={!onMinimize}
          />
          <button
            type="button"
            aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            className="h-3 w-3 cursor-pointer rounded-full bg-[#27c93f] transition-opacity hover:opacity-80"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={toggleMaximize}
          />
        </div>

        {/* Title intentionally omitted — shown in sidebar */}
      </div>

      <div
        className={`min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-hidden ${
          variant === 'image-preview' ? chrome.bodyImagePreview : chrome.body
        }`}
      >
        {variant === 'image-preview' && imagePreview ? (
          <ImagePreviewContent {...imagePreview} uiTheme={uiTheme} />
        ) : variant === 'side-b-album' && sideBAlbumKey ? (
          <SideBAlbumContent
            uiTheme={uiTheme}
            projectKey={sideBAlbumKey}
            onOpenPreview={(item) =>
              openOrFocusWindow({
                id: `side-b-preview-${sideBAlbumKey}-${item.id}`,
                title: item.caption ?? 'Preview',
                variant: 'image-preview',
                imagePreview: {
                  caption: item.caption,
                  placeholder: item.placeholder,
                  src: item.src,
                  alt: item.caption,
                },
              })
            }
          />
        ) : title === 'Suhail' ? (
          <SuhailContent uiTheme={uiTheme} />
        ) : title === 'Moheetik' ? (
          <MoheetikSplitContent uiTheme={uiTheme} />
        ) : title === 'RECLAB' ? (
          <RECLABContent uiTheme={uiTheme} />
        ) : title === 'Qaffatek' ? (
          <QaffatekContent uiTheme={uiTheme} />
        ) : title === 'Lab' ? (
          <CreativeLabFolderContent uiTheme={uiTheme} onOpenProject={openOrFocusWindow} />
        ) : title === 'cash-obsolete-research' ? (
          <CashResearchContent uiTheme={uiTheme} />
        ) : title === 'Side B' ? (
          <SideBFolderContent uiTheme={uiTheme} />
        ) : title === 'Brewcha' ? (
          <BrewchaContent uiTheme={uiTheme} />
        ) : title === 'Preview — Mayar_Alquwayfili_CV.pdf' ? (
          <CVContent uiTheme={uiTheme} />
        ) : variant === 'notion-slider' ? null : title === 'How to Work with Me' ? (
          <HowToWorkContent
            uiTheme={uiTheme}
            items={manualTasks}
            onSetItems={setManualTasks}
          />
        ) : (
          <div
            className={`p-6 text-sm ${uiTheme === 'dark' ? 'text-[#F9F9F7]/75' : 'text-gray-600'}`}
          >
            <p className={`font-medium ${uiTheme === 'dark' ? 'text-[#F9F9F7]' : 'text-gray-800'}`}>
              {title}
            </p>
          </div>
        )}
      </div>

      {/* Perimeter hit rails — sit above scroll content so 8-way resize works; SE thumb remains on top at the corner. */}
      {!isMaximized && (
        <>
          {/* Widen NW/NE grab beyond EDGE_PX without widening the full-height west/east rails. */}
          <div
            aria-hidden
            className="pointer-events-auto absolute z-[26] touch-none"
            style={{
              top: 0,
              left: 0,
              width: N_HIT_X_PX,
              height: MAC_WINDOW_TITLEBAR_PX + N_CONTENT_RAIL_PX,
            }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute z-[26] touch-none"
            style={{
              top: 0,
              right: 0,
              width: N_HIT_X_PX,
              height: MAC_WINDOW_TITLEBAR_PX + N_CONTENT_RAIL_PX,
            }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute z-[25] touch-none"
            style={{
              top: MAC_WINDOW_TITLEBAR_PX,
              left: EDGE_PX,
              right: EDGE_PX,
              height: N_CONTENT_RAIL_PX,
            }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute z-[25] touch-none"
            style={{
              top: MAC_WINDOW_TITLEBAR_PX,
              left: 0,
              width: EDGE_PX,
              bottom: 0,
            }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute z-[25] touch-none"
            style={{
              top: MAC_WINDOW_TITLEBAR_PX,
              right: 0,
              width: EDGE_PX,
              bottom: 0,
            }}
          />
          <div
            aria-hidden
            className="pointer-events-auto absolute z-[25] touch-none"
            style={{ left: 0, right: 0, bottom: 0, height: EDGE_PX }}
          />
        </>
      )}

      {/* SE corner resize handle — above in-window content (e.g. z-20 media) so it always receives pointer events */}
      {!isMaximized && (
        <div
          aria-hidden
          className="pointer-events-auto absolute bottom-0 right-0 h-4 w-4 cursor-se-resize"
          style={{ zIndex: 30 }}
          onMouseDown={(e) => {
            onFocus?.()
            startResize(e, 'se')
          }}
        />
      )}
    </div>
  )
}

function DraggableFolder({
  id,
  title,
  icon,
  subtitle,
  cursorTipLabel,
  initialX,
  initialY,
  isSelected,
  onSelect,
  onDoubleClick,
  onPositionChange,
  uiTheme = 'light',
  unlockNonce = 0,
  unlockAnimationDelayMs = 0,
}) {
  const [position, setPosition] = useState({ x: initialX, y: initialY })
  const [isDragging, setIsDragging] = useState(false)

  const rootRef = useRef(null)
  const dragOffsetRef = useRef({ x: 0, y: 0 })
  const lastPositionRef = useRef({ x: initialX, y: initialY })
  const folderDragRafRef = useRef(0)
  const folderDragPendingRef = useRef(null)
  const [propsAnchor, setPropsAnchor] = useState({ x: initialX, y: initialY })
  if (propsAnchor.x !== initialX || propsAnchor.y !== initialY) {
    setPropsAnchor({ x: initialX, y: initialY })
    setPosition({ x: initialX, y: initialY })
  }

  useLayoutEffect(() => {
    lastPositionRef.current = position
  }, [position])

  useEffect(() => {
    if (!isDragging) return

    const flushFolderDrag = () => {
      folderDragRafRef.current = 0
      const e = folderDragPendingRef.current
      folderDragPendingRef.current = null
      if (!e) return
      const el = rootRef.current
      if (!el) return
      const parent = el.parentElement
      if (!parent) return

      const pr = desktopBox(parent)
      const itemW = el.offsetWidth
      const itemH = el.offsetHeight
      const off = dragOffsetRef.current

      let nx = desktopPoint(e).x - pr.left - off.x
      let ny = desktopPoint(e).y - pr.top - off.y

      const maxX = Math.max(0, window.innerWidth - pr.left - itemW)
      const maxY = Math.max(0, pr.height - itemH)

      const newPos = {
        x: Math.max(0, Math.min(nx, maxX)),
        y: Math.max(0, Math.min(ny, maxY)),
      }
      lastPositionRef.current = newPos
      setPosition(newPos)
    }

    const onMouseMove = (e) => {
      folderDragPendingRef.current = e
      if (folderDragRafRef.current) return
      folderDragRafRef.current = requestAnimationFrame(flushFolderDrag)
    }

    const onMouseUp = () => {
      if (folderDragRafRef.current) {
        cancelAnimationFrame(folderDragRafRef.current)
        folderDragRafRef.current = 0
      }
      flushFolderDrag()
      setIsDragging(false)
      onPositionChange?.(lastPositionRef.current)
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)

    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      if (folderDragRafRef.current) {
        cancelAnimationFrame(folderDragRafRef.current)
        folderDragRafRef.current = 0
      }
      folderDragPendingRef.current = null
    }
  }, [isDragging, onPositionChange])

  const onMouseDown = (e) => {
    if (e.button !== 0) return
    e.stopPropagation()
    onSelect()

    const el = rootRef.current
    if (!el) return

    const rect = desktopBox(el)
    const off = {
      x: desktopPoint(e).x - rect.left,
      y: desktopPoint(e).y - rect.top,
    }
    dragOffsetRef.current = off
    setIsDragging(true)
  }

  const onClick = (e) => {
    e.stopPropagation()
  }

  const handleDoubleClick = (e) => {
    e.stopPropagation()
    onDoubleClick()
  }

  const titleColor =
    isSelected ? 'text-[#23262D]' : uiTheme === 'dark' ? 'text-[#F9F9F7]' : 'text-[#23262D]'
  const subColor = isSelected
    ? 'text-[#23262D]/80'
    : uiTheme === 'dark'
      ? 'text-[#F9F9F7]/70'
      : 'text-[#23262D]/70'

  return (
    <div
      ref={rootRef}
      style={{
        position: 'absolute',
        left: position.x,
        top: position.y,
        ...(unlockNonce > 0 ? { animationDelay: `${unlockAnimationDelayMs}ms` } : {}),
      }}
      className={unlockNonce > 0 ? 'desktop-folder-unlock-pop' : undefined}
    >
      <AdminFolderCursorTip
        label={cursorTipLabel}
        uiTheme={uiTheme}
        aria-label={`Folder ${id}: ${title}`}
        wrapperClassName={`${DESKTOP_ITEM_FRAME_BASE} ${
          !isDragging ? DESKTOP_ITEM_FRAME_IDLE_TRANSITION : ''
        } cursor-grab select-none active:cursor-grabbing ${desktopItemSelectionClass(
          isSelected,
        )}`}
        onMouseDown={onMouseDown}
        onClick={onClick}
        onDoubleClick={handleDoubleClick}
      >
        <div className="box-border flex h-[72px] w-[72px] shrink-0 items-center justify-center p-1">
          <img
            src={icon ?? FolderIcon}
            className="h-16 w-16 shrink-0"
            alt=""
            draggable={false}
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
        </div>

        <div className="desktop-folder-item-labels flex min-h-0 w-full flex-col items-center justify-center px-0.5 text-center">
          <span
            className={`pointer-events-none line-clamp-2 w-full break-words text-[12px] font-medium leading-tight tracking-wide ${titleColor}`}
          >
            {title}
          </span>
          {subtitle ? (
            <span
              className={`pointer-events-none mt-0.5 w-full break-words text-[11px] leading-snug ${subColor}`}
            >
              {subtitle}
            </span>
          ) : null}
        </div>
      </AdminFolderCursorTip>
    </div>
  )
}

/** Admin chrome + identity sticker — organic % layout (`getOrganicAdminLayout`). */
function getInitialAdminLayout() {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  return getOrganicAdminLayout(vw, vh)
}

/** Desktop folder spawn — organic % layout (no persistence). */
function getInitialFolderPositions() {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  return getOrganicDesktopFolderPositions(vw, vh)
}

function formatNotifBody(body) {
  return <span>{body}</span>
}

export default function App() {
  const [uiTheme, setUiTheme] = useState('light')
  /** Lock / welcome screen — shown on every load; unlocking reveals the desktop (adminFlow untouched). */
  const [isLocked, setIsLocked] = useState(true)
  /** Upside Down (Phase 4): the desktop is turned 180° while `flipped`. */
  const { flipped } = useFlip()
  const handleUnlock = useCallback(() => setIsLocked(false), [])
  const [selectedDesktopItemId, setSelectedDesktopItemId] = useState(null)
  const { openWindows, openOrFocusWindow, bringToFront, minimizeWindow, closeWindow } =
    useWindowManager()
  const [folderPositions, setFolderPositions] = useState(() => getInitialFolderPositions())
  const [adminLayout, setAdminLayout] = useState(() => getInitialAdminLayout())

  /** Manual checklist — fresh defaults every load (no persistence). */
  const [manualTasks, setManualTasks] = useState(() =>
    INITIAL_MANUAL_TASKS.map((t) => ({ ...t })),
  )

  // ─── Admin login flow ─────────────────────────────────────────────────────
  /** idle → triggering_notifications → waiting_accept → loading → accepted */
  const [adminFlow, setAdminFlow] = useState('idle')
  const [adminNotifs, setAdminNotifs] = useState([])
  /** Bumped once on Accept — DESKTOP_FOLDERS only; triggers staggered unlock CSS animation. */
  const [desktopFoldersUnlockNonce, setDesktopFoldersUnlockNonce] = useState(0)
  const timeoutsRef = useRef([])

  const clearAdminTimers = useCallback(() => {
    timeoutsRef.current.forEach((t) => clearTimeout(t))
    timeoutsRef.current = []
  }, [])

  useEffect(() => {
    return () => clearAdminTimers()
  }, [clearAdminTimers])

  useEffect(() => {
    preloadDesktopMountSfx()
    getNotificationSfx()
  }, [])

  useEffect(() => {
    if (adminFlow !== 'triggering_notifications') return

    clearAdminTimers()

    const push = (notif) => {
      setAdminNotifs((prev) => [
        ...prev,
        {
          id: notif.id,
          header: notif.header,
          body: notif.body,
          isActionable: !!notif.isActionable,
        },
      ])
    }

    queueMicrotask(() => {
      setAdminNotifs([
        {
          id: 'n1',
          header: 'Mayar OS',
          body: 'Hello,',
        },
      ])

      timeoutsRef.current.push(
        setTimeout(() => {
          push({
            id: 'n2',
            header: 'Mayar OS',
            body: 'Welcome to Mayar OS',
          })
        }, 1000),
      )

      timeoutsRef.current.push(
        setTimeout(() => {
          push({
            id: 'n3',
            header: 'Mayar OS',
            body: 'Open shared folders?',
            isActionable: true,
          })
          setAdminFlow('waiting_accept')
        }, 2500),
      )
    })
  }, [adminFlow, clearAdminTimers])

  useEffect(() => {
    if (adminFlow !== 'accepted') return
    const t = setTimeout(() => setAdminNotifs([]), 350)
    return () => clearTimeout(t)
  }, [adminFlow])

  const toggleUiTheme = useCallback(() => {
    setUiTheme((t) => (t === 'light' ? 'dark' : 'light'))
  }, [])

  const [isCompactLayout, setIsCompactLayout] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= COMPACT_LAYOUT_MAX_WIDTH_PX : false,
  )

  useEffect(() => {
    const apply = () => setIsCompactLayout(window.innerWidth <= COMPACT_LAYOUT_MAX_WIDTH_PX)
    apply()
    window.addEventListener('resize', apply)
    return () => window.removeEventListener('resize', apply)
  }, [])

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )

  useEffect(() => {
    const syncOffline = () => {
      setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false)
    }
    window.addEventListener('online', syncOffline)
    window.addEventListener('offline', syncOffline)
    syncOffline()
    return () => {
      window.removeEventListener('online', syncOffline)
      window.removeEventListener('offline', syncOffline)
    }
  }, [])

  const handleFolderPositionChange = useCallback((id, pos) => {
    setFolderPositions((p) => ({ ...p, [id]: pos }))
  }, [])

  const handleAdminNotionPos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, notion: pos }))
  }, [])

  const handleAdminV60Pos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, v60: pos }))
  }, [])

  const handleAdminFigmaPos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, figma: pos }))
  }, [])

  const handleIdentityStickerPos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, identitySticker: pos }))
  }, [])

  /** Dock cannot open Manual until the Accept onboarding flow has finished (programmatic open still uses openOrFocusWindow). */
  const handleDockOpen = useCallback(
    (id) => {
      if (id === 'How to Work with Me' && adminFlow !== 'accepted') return
      openOrFocusWindow(id)
    },
    [adminFlow, openOrFocusWindow],
  )

  const handleAdminAccept = useCallback(() => {
    if (adminFlow !== 'waiting_accept') return
    setAdminFlow('loading')
    clearAdminTimers()
    const t = setTimeout(() => {
      setAdminFlow('accepted')
      setDesktopFoldersUnlockNonce((n) => n + 1)
      playDesktopDropSfx()
      timeoutsRef.current.push(
        setTimeout(() => {
          openOrFocusWindow('How to Work with Me')
        }, MANUAL_OPEN_AFTER_FOLDER_REVEAL_MS),
      )
    }, ACCEPT_LOADING_MS)
    timeoutsRef.current.push(t)
  }, [adminFlow, clearAdminTimers, openOrFocusWindow])

  if (isCompactLayout) {
    return (
      <>
        <OfflineOverlay visible={isOffline} uiTheme={uiTheme} />
        <MobileEmptyState uiTheme={uiTheme} />
      </>
    )
  }

  return (
    <div
      className={`fixed inset-0 min-h-0 w-full overflow-hidden font-sans antialiased ${
        uiTheme === 'dark' ? 'bg-[#23262D] text-[#F9F9F7]' : 'bg-[#F9F9F7] text-[#23262D]'
      }`}
    >
      <OfflineOverlay visible={isOffline} uiTheme={uiTheme} />
      {import.meta.env.DEV && !isLocked ? <DevNewVisitorButton /> : null}
      <AnimatePresence>
        {isLocked ? (
          <LockScreen
            key="lock-screen"
            uiTheme={uiTheme}
            onUnlock={handleUnlock}
            onToggleTheme={toggleUiTheme}
            isOffline={isOffline}
          />
        ) : null}
      </AnimatePresence>
      {/* Upside Down: the whole desktop (menu bar, icons, windows, Dock) lives in one layer that turns 180°.
          Always mounted, so flipping never remounts anything. `absolute inset-0` fills the same box as the
          viewport: with no transform it changes nothing (no new stacking context, fixed children still
          use the viewport); while flipped, its fixed children keep their layout inside the turned box. */}
      <div data-flip-root className="absolute inset-0" style={flipped ? { transform: 'rotate(180deg)' } : undefined}>
      {/* While locked, the desktop underneath is inert: no focus, no clicks, hidden from screen readers.
          `display: contents` wrappers keep layout and visuals exactly as before. */}
      <div className="contents" inert={isLocked}>
        <TopStatusBar theme={uiTheme} onToggleTheme={toggleUiTheme} isOffline={isOffline} isLocked={isLocked} />
      </div>

      <main
        inert={isLocked}
        className="absolute inset-x-0 bottom-0 top-7 z-0 min-h-0 min-w-0 overflow-hidden"
        onClick={() => setSelectedDesktopItemId(null)}
      >
        <DraggableDesktopItem
          initialX={adminLayout.identitySticker.x}
          initialY={adminLayout.identitySticker.y}
          onPositionChange={handleIdentityStickerPos}
          onCleanClick={
            adminFlow === 'idle' ? () => setAdminFlow('triggering_notifications') : undefined
          }
          onInteract={() => setSelectedDesktopItemId(null)}
          className="z-[1] cursor-pointer active:cursor-grabbing"
          draggingClassName="cursor-grabbing"
        >
          <div
            role="button"
            tabIndex={0}
            aria-label="Name tag: Mayar Alquwayfili. Click to verify identity and open the workspace invitation."
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.preventDefault()
              if (adminFlow !== 'idle') return
              setAdminFlow('triggering_notifications')
            }}
          >
            <IdentityNameSticker uiTheme={uiTheme} />
          </div>
        </DraggableDesktopItem>

        {adminFlow === 'accepted' && (
          <>
            <DraggableDesktopItem
              initialX={adminLayout.notion.x}
              initialY={adminLayout.notion.y}
              onPositionChange={handleAdminNotionPos}
              className="z-[1] cursor-grab active:cursor-grabbing"
              draggingClassName="cursor-grabbing"
            >
              <AdminFolderCursorTip label="it's all documented." uiTheme={uiTheme}>
                <div
                  className={`${DESKTOP_ITEM_FRAME_BASE} ${DESKTOP_ITEM_FRAME_IDLE_TRANSITION} border-transparent bg-transparent`}
                  role="presentation"
                  onDoubleClick={(e) => e.stopPropagation()}
                >
                  <div className="box-border flex h-[72px] w-[72px] shrink-0 items-center justify-center p-1">
                    <img
                      src={NotionFolderIcon}
                      alt=""
                      draggable={false}
                      className="h-16 w-16 shrink-0 object-contain"
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="flex min-h-[36px] w-full flex-col items-center justify-center px-0.5 text-center">
                    <span
                      className={`line-clamp-2 w-full break-words text-[12px] font-medium leading-tight tracking-wide ${
                        uiTheme === 'dark' ? 'text-[#F9F9F7]' : 'text-[#23262D]'
                      }`}
                    >
                      Notion
                    </span>
                  </div>
                </div>
              </AdminFolderCursorTip>
            </DraggableDesktopItem>

            <DraggableDesktopItem
              initialX={adminLayout.v60.x}
              initialY={adminLayout.v60.y}
              onPositionChange={handleAdminV60Pos}
              className="z-[1] cursor-grab active:cursor-grabbing"
              draggingClassName="cursor-grabbing"
            >
              <AdminFolderCursorTip label="trust the process." uiTheme={uiTheme}>
                <div
                  className={`${DESKTOP_ITEM_FRAME_BASE} ${DESKTOP_ITEM_FRAME_IDLE_TRANSITION} border-transparent bg-transparent`}
                  role="presentation"
                  onDoubleClick={(e) => e.stopPropagation()}
                >
                  <div className="box-border flex h-[72px] w-[72px] shrink-0 items-center justify-center p-1">
                    <img
                      src={V60FolderIcon}
                      alt=""
                      draggable={false}
                      className="h-16 w-16 shrink-0 object-contain"
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="flex min-h-[36px] w-full flex-col items-center justify-center px-0.5 text-center">
                    <span
                      className={`line-clamp-2 w-full break-words text-[12px] font-medium leading-tight tracking-wide ${
                        uiTheme === 'dark' ? 'text-[#F9F9F7]' : 'text-[#23262D]'
                      }`}
                    >
                      Coffee
                    </span>
                  </div>
                </div>
              </AdminFolderCursorTip>
            </DraggableDesktopItem>

            <DraggableDesktopItem
              initialX={adminLayout.figma.x}
              initialY={adminLayout.figma.y}
              onPositionChange={handleAdminFigmaPos}
              className="z-[1] cursor-grab active:cursor-grabbing"
              draggingClassName="cursor-grabbing"
            >
              <AdminFolderCursorTip label="pixel-perfect." uiTheme={uiTheme}>
                <div
                  className={`${DESKTOP_ITEM_FRAME_BASE} ${DESKTOP_ITEM_FRAME_IDLE_TRANSITION} border-transparent bg-transparent`}
                  role="presentation"
                  onDoubleClick={(e) => e.stopPropagation()}
                >
                  <div className="box-border flex h-[72px] w-[72px] shrink-0 items-center justify-center p-1">
                    <img
                      src={FigmaFolderIcon}
                      alt=""
                      draggable={false}
                      className="h-16 w-16 shrink-0 object-contain"
                      width={64}
                      height={64}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="flex min-h-[36px] w-full flex-col items-center justify-center px-0.5 text-center">
                    <span
                      className={`line-clamp-2 w-full break-words text-[12px] font-medium leading-tight tracking-wide ${
                        uiTheme === 'dark' ? 'text-[#F9F9F7]' : 'text-[#23262D]'
                      }`}
                    >
                      Figma
                    </span>
                  </div>
                </div>
              </AdminFolderCursorTip>
            </DraggableDesktopItem>
          </>
        )}

        {DESKTOP_FOLDERS.map((folder, index) => (
          <DraggableFolder
            key={folder.id}
            id={folder.id}
            title={folder.title}
            icon={folder.icon}
            subtitle={folder.subtitle}
            cursorTipLabel={folder.cursorTipLabel}
            initialX={folderPositions[folder.id]?.x ?? folder.x}
            initialY={folderPositions[folder.id]?.y ?? folder.y}
            isSelected={selectedDesktopItemId === folder.id}
            onSelect={() => setSelectedDesktopItemId(folder.id)}
            onDoubleClick={() => openOrFocusWindow(folder.windowTitle ?? folder.title)}
            onPositionChange={(pos) => handleFolderPositionChange(folder.id, pos)}
            uiTheme={uiTheme}
            unlockNonce={desktopFoldersUnlockNonce}
            unlockAnimationDelayMs={index * FOLDER_REVEAL_STAGGER_MS}
          />
        ))}
        {openWindows
          .filter((w) => !w.minimized)
          .map((win) => (
            <MacWindow
              key={win.id}
              id={win.id}
              title={win.title}
              zIndex={win.zIndex}
              initialX={win.initialX}
              initialY={win.initialY}
              variant={win.variant}
              sideBAlbumKey={win.sideBAlbumKey}
              imagePreview={win.imagePreview}
              uiTheme={uiTheme}
              onClose={() => closeWindow(win.id)}
              onMinimize={() => minimizeWindow(win.id)}
              onFocus={() => bringToFront(win.id)}
              openOrFocusWindow={openOrFocusWindow}
              manualTasks={win.title === 'How to Work with Me' ? manualTasks : undefined}
              setManualTasks={win.title === 'How to Work with Me' ? setManualTasks : undefined}
            />
          ))}
      </main>

      <div className="contents" inert={isLocked}>
        <AdminNotifications
          uiTheme={uiTheme}
          items={adminNotifs}
          adminFlow={adminFlow}
          formatBody={formatNotifBody}
          onAccept={handleAdminAccept}
        />

        <Dock
          uiTheme={uiTheme}
          openWindows={openWindows}
          onOpen={handleDockOpen}
          manualUnlocked={adminFlow === 'accepted'}
        />
      </div>
      </div>

      {/* GOTCHA — Catch Me If You Can. Outside the turning layer: it works in screen space and stays upright. */}
      <CatchMeBall theme={uiTheme} active={!isLocked} />
      {/* Upside Down — plays the flip after the catch; its controls stay upright, outside the turning layer. */}
      <FlipControls theme={uiTheme} active={!isLocked} busy={adminFlow !== 'idle' && adminFlow !== 'accepted'} />
    </div>
  )
}
