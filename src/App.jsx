import { useState, useEffect, useLayoutEffect, useRef, useCallback, useId } from 'react'
import { AnimatePresence } from 'framer-motion'
import FolderIcon from './assets/pixel/Folder.svg'
import AppIconMoheetik from './assets/Moheetik/AppIconMoheetik.svg'
import AppIconRECLAB from './assets/RECLAB/AppIconRECLAB.svg'
import MockupRECLABLab from './assets/RECLAB/MockupLab.webp'
import MockupRECLABWinCollection from './assets/RECLAB/MockupWinCollection.webp'
import RECLABPopup from './assets/RECLAB/RECLAB_POPUP.svg'
import RECLABButton from './assets/RECLAB/RECLAB_BUTTON.svg'
import MockupMoheetik01 from './assets/Moheetik/MockupMoheetik01.webp'
import MockupMoheetik02 from './assets/Moheetik/MockupMoheetik02.webp'
import MockupMoheetik03 from './assets/Moheetik/MockupMoheetik03.webp'
import Dock from './components/Dock'
import TopStatusBar from './components/TopStatusBar'
import BrewchaContent from './components/BrewchaContent'
import SideBFolderContent from './components/SideBFolderContent'
import SideBAlbumContent from './components/SideBAlbumContent'
import ImagePreviewContent from './components/ImagePreviewContent'
import QaffatekContent from './components/QaffatekContent'
import SuhailContent from './components/SuhailContent'
import DraggableDesktopItem from './components/DraggableDesktopItem'
import StatusToggle from './components/StatusToggle'
import DesktopPager from './components/DesktopPager'
import { DesktopStickers, StickerPage } from './components/DesktopStickers'
import { STICKERS, getDefaultStickerLayout } from './constants/stickers'
import AdminFolderCursorTip from './components/AdminFolderCursorTip'
import SharedSpacePopup from './components/SharedSpacePopup'
import IdentityNameSticker from './components/IdentityNameSticker'
import OfflineBanner from './components/OfflineBanner'
import LockScreen from './components/LockScreen'
import AboutCard from './components/AboutCard'
import NotionFolderIcon from './assets/Admin/Notion_Folder.svg'
import V60FolderIcon from './assets/Admin/V60_Folder.webp'
import FigmaFolderIcon from './assets/Admin/Figma_Folder.webp'
import { useWindowManager } from './hooks/useWindowManager'
import { useWindowDrag, useBlockTextSelection } from './hooks/useWindowDrag'
import { MENU_BAR_PX, DOCK_SAFE_PX } from './constants/layout'
import { useViewport } from './hooks/useViewport'
import { useVisualViewport } from './hooks/useVisualViewport'
import { readTheme, saveTheme } from './utils/theme'
import { readDeskLayout, saveDeskItem } from './utils/deskLayout'
import {
  MOHEETIK_TOOLS,
  RECLAB_TOOLS,
  DESKTOP_FOLDERS,
  getOrganicAdminLayout,
  getOrganicDesktopFolderPositions,
  defaultDeskXY,
} from './constants/projects'
import { readSharedFolders, saveSharedFolders } from './utils/sharedFolders'
import { windowChrome, contentTokens, accentTokens } from './utils/windowContentTheme'
import { playSfx } from './utils/sfx'
import TerminalContent from './components/TerminalContent'
import { resetTerminalSession } from './utils/terminalSession'


/** Desktop folder unlock stagger (CSS animation-delay only; single landing sound on Accept) — Dock is unaffected */
const FOLDER_REVEAL_STAGGER_S = 0.085
const FOLDER_REVEAL_STAGGER_MS = Math.round(FOLDER_REVEAL_STAGGER_S * 1000)
/** Accept loading overlay duration before folder reveal + landing sound. */
const ACCEPT_LOADING_MS = 2000
/** The shared folders invitation opens on its own after the visitor closes their first project window. */
const PROJECT_WINDOW_TITLES = new Set(['Suhail', 'Moheetik', 'Qaffatek', 'RECLAB', 'Brewcha', 'Side B'])
/** Dock icons that close their window when it is already open (the Terminal only opens / focuses). */
const DOCK_TOGGLE_APPS = new Set(['Suhail', 'Moheetik', 'Qaffatek', 'RECLAB'])
/** Pause after that window closes, so the invitation does not land on top of the close animation. */
const SHARED_OFFER_DELAY_MS = 2500

/** Post-admin-flow desktop items — share selection state with standard folders. */
const DESKTOP_ITEM_FRAME_BASE =
  'box-border flex w-[132px] flex-col items-center gap-2 rounded-xl border p-3 text-center outline-none'
/** Applied only while idle — omit during drag so left/top are not transition-animated. */
const DESKTOP_ITEM_FRAME_IDLE_TRANSITION = 'transition-all duration-200'

function desktopItemSelectionClass(isSelected) {
  return isSelected
    ? 'mos-desk-item mos-desk-selected' // glass lens fill: .mos-desk-selected in src/index.css
    : 'mos-desk-item border-transparent' // hover fill: .mos-desk-item:hover in src/index.css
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
/** Smallest a window can be resized to. Every window, the wide case studies included, shares it: their
 *  layouts follow the window's own width (container queries), so they adapt instead of needing a floor. */
const MIN_W = 500
const MIN_H = 400

function minWindowSizeForTitle() {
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
    const cRect = container.getBoundingClientRect()
    const eRect = el.getBoundingClientRect()
    const elCenter = eRect.top + eRect.height / 2 - cRect.top
    return Math.min(1, Math.max(0, 1 - elCenter / cRect.height))
  }, [])

  // sectionVisible: starts the moment the section's TOP enters the viewport from below.
  // Returns 0 at first pixel of visibility, rising to 1 as the section scrolls upward.
  const sectionVisible = useCallback((ref) => {
    const container = scrollRef.current
    const el = ref.current
    if (!container || !el) return 0
    const cRect = container.getBoundingClientRect()
    const eRect = el.getBoundingClientRect()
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
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 [@container(min-width:768px)]:grid-cols-4 pb-8 border-b border-gray-100">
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
        <h2 className="text-[28px] [@container(min-width:640px)]:text-[34px] font-bold tracking-tight leading-[1.2] text-gray-900 mb-8">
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
          className="grid min-w-0 grid-cols-1 items-start [@container_(min-width:768px)_and_(max-width:1179px)]:grid-cols-[1fr_1.5fr] [@container_(min-width:768px)_and_(max-width:1179px)]:gap-x-[min(0.75rem,2vw)]
                     [@container(min-width:1180px)]:grid-cols-[1fr_min(45vw,400px)_1.2fr] [@container(min-width:1180px)]:gap-x-8 [@container(min-width:1280px)]:gap-x-10"
        >

          {/* ══ STICKY PHONE — tablet col 1 · desktop col 2 · rows 1–3 ═══ */}
          <div
            className="min-w-0 max-w-full [@container_(min-width:768px)_and_(max-width:1179px)]:col-start-1 [@container_(min-width:768px)_and_(max-width:1179px)]:row-start-1 [@container_(min-width:768px)_and_(max-width:1179px)]:row-end-4
                       [@container(min-width:1180px)]:col-start-2 [@container(min-width:1180px)]:row-start-1 [@container(min-width:1180px)]:row-end-4 [@container(min-width:768px)]:sticky top-0
                       flex items-center justify-center [@container(min-width:768px)]:h-screen min-h-0 py-8 [@container(min-width:768px)]:py-0"
            style={{ zIndex: 10 }}
          >
            <div className="relative mx-auto aspect-[400/866] w-full max-w-[min(90vw,400px)] shrink-0 [@container_(min-width:768px)_and_(max-width:1179px)]:max-w-full">
              {/* MockupLab — static through S02 + S03, fades as S04 scrolls */}
              <img
                src={MockupRECLABLab}
                alt="RECLAB Lab screen"
                className="absolute inset-0 h-full w-full object-contain [@container(max-width:767px)]:!opacity-100"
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
                className="absolute inset-0 h-full w-full object-contain [@container(max-width:767px)]:hidden"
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
                className="[@container(max-width:1179px)]:hidden"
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
                className="[@container(max-width:1179px)]:hidden"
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
            className="min-w-0 max-w-full overflow-x-hidden [@container_(min-width:768px)_and_(max-width:1179px)]:col-start-2 [@container_(min-width:768px)_and_(max-width:1179px)]:row-start-1 [@container(min-width:1180px)]:col-start-3 [@container(min-width:1180px)]:row-start-1 flex items-center py-10 [@container(min-width:768px)]:py-16 [@container(min-width:768px)]:min-h-[85vh]"
          >
            <div className="min-w-0 w-full max-w-full break-words [@container(min-width:1180px)]:max-w-[min(100%,32rem)]">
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
              {/* Until the window fits the three-column stage, the floating details sit in their section */}
              <img src={RECLABButton} alt="RECLAB record button" width={560} height={200} loading="lazy" decoding="async"
                className="mx-auto mt-8 block h-auto w-[min(280px,80%)] drop-shadow-[0_8px_20px_rgba(0,0,0,0.12)] [@container(min-width:1180px)]:hidden" />
            </div>
          </section>

          {/* ══ S03 — tablet col 2 row 2 · desktop col 1 ═════════════════ */}
          <section
            ref={sec3Ref}
            className="min-w-0 max-w-full overflow-x-hidden [@container_(min-width:768px)_and_(max-width:1179px)]:col-start-2 [@container_(min-width:768px)_and_(max-width:1179px)]:row-start-2 [@container(min-width:1180px)]:col-start-1 [@container(min-width:1180px)]:row-start-2 flex items-center py-10 [@container(min-width:768px)]:py-16 [@container(min-width:768px)]:min-h-[85vh]"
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
              <img src={RECLABPopup} alt="RECLAB randomizer popup" width={600} height={400} loading="lazy" decoding="async"
                className="mx-auto mt-8 block h-auto w-[min(300px,85%)] drop-shadow-[0_8px_20px_rgba(0,0,0,0.12)] [@container(min-width:1180px)]:hidden" />
            </div>
          </section>

          {/* ══ S04 — tablet col 2 row 3 · desktop col 3 ═════════════════ */}
          <section
            ref={sec4Ref}
            className="min-w-0 max-w-full overflow-x-hidden [@container_(min-width:768px)_and_(max-width:1179px)]:col-start-2 [@container_(min-width:768px)_and_(max-width:1179px)]:row-start-3 [@container(min-width:1180px)]:col-start-3 [@container(min-width:1180px)]:row-start-3 flex items-center py-10 [@container(min-width:768px)]:py-16 [@container(min-width:768px)]:min-h-[85vh]"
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
              <img src={MockupRECLABWinCollection} alt="RECLAB Win Collection" width={400} height={866} loading="lazy" decoding="async"
                className="mx-auto mt-10 block h-auto w-[min(260px,72%)] [@container(min-width:768px)]:hidden" />
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}

/** The CV's PDF (public/), offered once, at the top of the CV window. */
const CV_PDF_HREF = `${import.meta.env.BASE_URL}Mayar_Alquwayfili_CV.pdf`
const CV_PDF_NAME = 'Mayar_Alquwayfili_CV.pdf'

function DownloadGlyph() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  )
}

function CVContent({ uiTheme = 'light' }) {
  const T = contentTokens(uiTheme)
  const A = accentTokens(uiTheme)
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
          <p className="mt-1 text-[14px] italic text-gray-500">Product Designer</p>
          {/* <wbr />: narrow windows wrap between contact items, never inside one */}
          <p className="mt-2 text-[13px] leading-relaxed text-gray-500">
            <a href="mailto:mf.alquwayfili@gmail.com" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">mf.alquwayfili@gmail.com</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;<wbr />
            <a href="tel:0554767478" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">0554767478</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;<wbr />Riyadh&nbsp;&nbsp;·&nbsp;&nbsp;<wbr />
            <a href="https://linkedin.com/in/mayar-alquwayfili-2b8214331" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">LinkedIn</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;<wbr />
            <a href="https://github.com/MayarAlquwayfili" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">GitHub</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;<wbr />
            <a href="https://mayaralquwayfili.github.io/mayar-os/" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">Portfolio</a>
            &nbsp;&nbsp;·&nbsp;&nbsp;<wbr />
            <a href="https://www.behance.net/mayaralquway" target="_blank" rel="noopener noreferrer" className="text-gray-500 transition-colors hover:text-gray-800 hover:underline underline-offset-2">Behance</a>
          </p>
          {/* The CV's one download: the Pixel Pop accent button (as Shared Space's Explore), up top */}
          <a
            href={CV_PDF_HREF}
            download={CV_PDF_NAME}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => playSfx('confirm')}
            className={`mt-4 inline-flex min-h-[36px] items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold outline-none transition-all hover:brightness-110 active:brightness-95 focus-visible:ring-2 focus-visible:ring-mos-accent focus-visible:ring-offset-1 ${A.btnSolid} ${A.textOnAccent}`}
          >
            <DownloadGlyph />
            Download PDF
          </a>
        </header>

        {/* ── Profile ── */}
        <Section title="Profile">
          <p className="text-[13.5px] leading-7 text-gray-700">
          Product Designer and Apple Developer Academy alumna with a background in economics and iOS development. Experienced in designing digital products, with a focus on UX/UI design, user research, prototyping, and design systems. Brings a technical perspective to product design, connecting design decisions with implementation.
          </p>
        </Section>

        {/* ── Education ── */}
        <Section title="Education">
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Apple Developer Academy at TUWAIQ"
            meta="Education Scholarship"
            date="Aug 2025 – Jun 2026"
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Princess Nourah Bint Abdulrahman University"
            meta="Bachelor's degree, Economics"
            date="2022 – Dec 2026"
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
              "Designed an iOS desert safety app that prepares trip details in advance, preserves the user's last-known location, and automatically alerts emergency contacts when a trip becomes overdue and the user loses network connectivity.",
              'Created the app’s visual identity and built a design system in Figma, featuring advanced reusable components.',
              'Selected to present the project on stage at the Apple Developer Academy graduation.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Qaffatek — Apple Developer Academy"
            titleHref="https://apps.apple.com/sa/app/%D9%82%D9%81%D8%B7%D8%AA%D9%83/id6757811186"
            meta="Product Designer & iOS Developer"
            date="Sep 2025 – Mar 2026"
            bullets={[
              'Launched an iOS game on the App Store, transforming a traditional paper-based game into a seamless digital experience.',
              'Developed the app using SwiftUI and MVVM architecture, refining the experience through TestFlight beta feedback.',
              'Designed the interface in Figma, allowing players to quickly understand their roles and focus on real-world interaction.',
              'Achieved nearly 1K first-time downloads on the App Store by November 2026.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="RECLAB App — Personal Project"
            meta="Product Designer & iOS Developer"
            date="Jan 2026 – Feb 2026"
            bullets={[
              'Developed an iOS personal-logging app for multipotentialites to document and track their diverse interests and experiments.',
              'Designed a native, card-based interface in Figma and implemented it using SwiftUI.',
            ]}
          />
          <CVEntry
            bulletBeforeAccent={bulletDot}
            title="Moheetik App — Apple Developer Academy"
            meta="Lead iOS Developer & Product Designer"
            date="Nov 2025 – Jan 2026"
            bullets={[
              'Designed and developed an assistive iOS app that helps visually impaired users navigate independently through real-time Arabic audio and haptic feedback.',
              'Built a custom Core ML model from scratch to detect doors and stairs.',
              'Presented the functional MVP to the Authority for People with Disability (APD).',
            ]}
          />
        </Section>

        {/* ── Certifications ── */}
        <Section title="Certifications">
          <ul className="space-y-2 text-[13px] text-gray-700">
            <li className="flex items-baseline justify-between gap-4 leading-relaxed">
              <span>User Experience (UX) Design Virtual Work Experience, Foodics x Misk Skills</span>
              <span className="shrink-0 text-gray-400">Oct 2025</span>
            </li>
            <li className="flex items-baseline justify-between gap-4 leading-relaxed">
              <span>Certificate in Introduction to Securities &amp; Investment (Kingdom of Saudi Arabia) (CME-1), CISI</span>
              <span className="shrink-0 text-gray-400">Aug 2025</span>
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
             ['Product Design', 'Product Discovery, User Research, Interaction Design, Information Architecture, Systems Thinking, Prototyping, Design Systems, Accessibility & Inclusive Design, Design Iteration'],
             ['Product Strategy & Analysis', 'Product Strategy, Product Roadmapping, Business Analysis, Market & Competitive Analysis, Data Analysis & Insights'],
             ['Execution & Collaboration', 'UI Quality Assurance (UI QA), Usability Evaluation, Developer Handoff, Cross-functional Collaboration'],
             ['Tools', 'Figma, Xcode, Miro, Notion, Trello'],
            ].map(([cat, items]) => (
              <p key={cat}>
                <span className="font-semibold text-gray-900">{cat}:&nbsp;</span>{items}
              </p>
            ))}
          </div>
        </Section>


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

/** A window's name for screen readers: the CV preview reads as the file's name. */
function windowAccessibleTitle(title) {
  return title?.startsWith('Preview — ') ? title.slice('Preview — '.length) : title
}

/** Focus the Terminal prompt after its window is opened or brought to the front. */
function focusTerminalInput() {
  // Touch screens: the visitor taps the prompt to bring up the keyboard (see TerminalContent).
  if (window.matchMedia?.('(pointer: coarse)').matches) return
  requestAnimationFrame(() => document.getElementById('mos-terminal-input')?.focus({ preventScroll: true }))
}

/** On very short screens a free window keeps at least this much height, even if it then meets the Dock. */
const WINDOW_MIN_ROOM_PX = 160

/** A Dock tap this soon after the tap that opened the same window is ignored (an accidental double tap). */
const DOCK_DOUBLE_TAP_MS = 400

/** A newly opened window ignores presses for this long, so the rest of a double tap can't land on its content. */
const WINDOW_OPEN_GUARD_MS = 400

// Per-title window presets: { w, h, centered }
const WINDOW_PRESETS = {
  Terminal: { w: 640, h: 420, centered: true },
  /** Suhail — wide enough for the 0.8fr / 1.2fr split, embedded PDF toolbars and paired screens. */
  Suhail: { w: 1200, h: 720, centered: true },
  Qaffatek: { w: 1400, h: 750, centered: true },
  RECLAB: { w: 1400, h: 750, centered: true },
  'Side B': { w: 960, h: 640, centered: true },
  SIDE_B_ALBUM: { w: 720, h: 520, centered: true },
  IMAGE_PREVIEW: { w: 820, h: 680, centered: true },
}

function MacWindow({
  id: _id,
  title,
  zIndex,
  initialX,
  initialY,
  onClose,
  onFocus,
  openOrFocusWindow,
  variant = 'default',
  sideBAlbumKey,
  imagePreview,
  uiTheme = 'light',
  /** Small or touch screens: the window is a sheet between the menu bar and the Dock; no drag or resize. */
  sheet = false,
}) {
  const chrome = windowChrome(uiTheme)
  const titleId = useId()

  const preset =
    variant === 'side-b-album'
      ? WINDOW_PRESETS.SIDE_B_ALBUM ?? {}
      : variant === 'image-preview'
        ? WINDOW_PRESETS.IMAGE_PREVIEW ?? {}
        : WINDOW_PRESETS[title] ?? {}
  const { w: baseMinW, h: baseMinH } = minWindowSizeForTitle(title)
  /** The viewport, followed live so a window refits when the browser is resized (see the refit effect). */
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  // The room a free window may use: under the menu bar, above the Dock.
  const availW = vp.w
  const availH = Math.max(WINDOW_MIN_ROOM_PX, vp.h - MENU_BAR_PX - DOCK_SAFE_PX)
  // Never let a window's floor exceed that room.
  const minW = Math.min(baseMinW, availW)
  const minH = Math.min(baseMinH, availH)
  const defaultW = preset.w ?? 700
  const defaultH = preset.h ?? 500
  const initialW = Math.min(Math.max(minW, defaultW), availW)
  const initialH = Math.min(Math.max(minH, defaultH), availH)

  const [position, setPosition] = useState(() => {
    if (preset.centered) {
      return {
        x: Math.max(0, Math.round((availW - initialW) / 2)),
        y: MENU_BAR_PX + Math.max(0, Math.round((availH - initialH) / 2)),
      }
    }
    return {
      x: Math.min(initialX ?? 60, Math.max(0, availW - initialW)),
      y: Math.max(MENU_BAR_PX, Math.min(initialY ?? 48, MENU_BAR_PX + availH - initialH)),
    }
  })
  const [size, setSize] = useState({ w: initialW, h: initialH })
  const [isResizing, setIsResizing] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)
  const [hoverZone, setHoverZone] = useState(null)

  const restoredRef = useRef({
    position: { x: 0, y: 0 },
    size: { w: initialW, h: initialH },
  })

  // Refit when the browser is resized: a window never stays larger than the room above the Dock, or
  // partly off screen, so all of its content stays reachable. A size the visitor chose is kept when it
  // still fits; the window only shrinks or slides as far as it must. (Sheets and maximized windows
  // follow the viewport through CSS.)
  const fitsViewportRef = useRef(false)
  useEffect(() => {
    fitsViewportRef.current = sheet || isMaximized
  }, [sheet, isMaximized])
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      setVp({ w: vw, h: vh })
      const el = windowRef.current
      if (fitsViewportRef.current || !el) return
      const roomH = Math.max(WINDOW_MIN_ROOM_PX, vh - MENU_BAR_PX - DOCK_SAFE_PX)
      const w = Math.max(Math.min(baseMinW, vw), Math.min(el.offsetWidth, vw))
      const h = Math.max(Math.min(baseMinH, roomH), Math.min(el.offsetHeight, roomH))
      if (w !== el.offsetWidth || h !== el.offsetHeight) setSize({ w, h })
      setPosition((p) => {
        const x = Math.max(0, Math.min(p.x, vw - w))
        const y = Math.max(MENU_BAR_PX, Math.min(p.y, MENU_BAR_PX + roomH - h))
        return x === p.x && y === p.y ? p : { x, y }
      })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [baseMinW, baseMinH])
  const resizeRef = useRef(null)
  const resizeMoveRafRef = useRef(0)
  const resizeMovePendingRef = useRef(null)

  const windowRef = useRef(null)

  // The rest of a double tap (or double click) that opened this window must not act on its content:
  // e.g. on a phone, the second tap on the CV file would land on its Download PDF button. Presses in
  // the first moments after opening are ignored; keyboard activation (detail 0) never is.
  const openedAtRef = useRef(0)
  useEffect(() => {
    openedAtRef.current = performance.now()
  }, [])
  const swallowDoubleTapRest = (e) => {
    if (e.detail === 0 || performance.now() - openedAtRef.current >= WINDOW_OPEN_GUARD_MS) return
    e.preventDefault()
    e.stopPropagation()
  }

  // Focus goes into the window when it opens, and back to whatever opened it (a Dock icon, a desktop
  // file) when it closes, as long as focus was still inside the window. Same model as the About card.
  useEffect(() => {
    const el = windowRef.current
    const opener = document.activeElement
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true })
    return () => {
      const active = document.activeElement
      const focusWasInside = !active || active === document.body || el?.contains(active)
      if (focusWasInside && opener instanceof HTMLElement && opener.isConnected && opener !== document.body) {
        opener.focus({ preventScroll: true })
      }
    }
  }, [])

  const { isDragging, beginDrag } = useWindowDrag({
    windowRef,
    setPosition,
    minTop: MENU_BAR_PX,
    bottomInset: DOCK_SAFE_PX,
  })

  const syncHoverZone = useCallback((e) => {
    if (!windowRef.current || isMaximized || isDragging || isResizing || sheet) {
      setHoverZone(null)
      return
    }
    const rect = windowRef.current.getBoundingClientRect()
    const z = getResizeZone(e.clientX, e.clientY, rect)
    setHoverZone(z)
  }, [isMaximized, isDragging, isResizing, sheet])

  useBlockTextSelection(isDragging || isResizing)

  const startResize = useCallback((e, zoneOverride) => {
    const el = windowRef.current
    if (!el || e.button !== 0) return false
    const rect = el.getBoundingClientRect()
    const zone = zoneOverride ?? getResizeZone(e.clientX, e.clientY, rect)
    if (!zone) return false
    e.preventDefault()
    e.stopPropagation()
    resizeRef.current = {
      zone,
      startX: e.clientX,
      startY: e.clientY,
      startW: rect.width,
      startH: rect.height,
      startLeft: rect.left,
      startTop: rect.top,
    }
    setIsResizing(true)
    return true
  }, [])

  useEffect(() => {
    if (!isResizing || !resizeRef.current) return
    const { zone, startX, startY, startW, startH, startLeft, startTop } =
      resizeRef.current

    const flushResize = () => {
      resizeMoveRafRef.current = 0
      const e = resizeMovePendingRef.current
      resizeMovePendingRef.current = null
      if (!e) return

      const dx = e.clientX - startX
      const dy = e.clientY - startY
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
    if (e.button !== 0 || isMaximized || sheet) return
    const el = windowRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const zone = getResizeZone(e.clientX, e.clientY, rect)
    // North / top corners: must resize, not drag — cursor already shows ns / diagonal handles.
    if (zone === 'n' || zone === 'nw' || zone === 'ne') {
      startResize(e, zone)
      return
    }
    beginDrag(e)
  }

  const onShellMouseDown = (e) => {
    onFocus?.()
    if (e.button !== 0 || isMaximized || sheet) return
    if (e.target.closest('[data-titlebar]')) return
    startResize(e)
  }

  const toggleMaximize = () => {
    if (isMaximized) {
      // Back to the frame it had, refitted if the browser changed size while it was maximized.
      const { position: p, size: s } = restoredRef.current
      const w = Math.max(minW, Math.min(s.w, availW))
      const h = Math.max(minH, Math.min(s.h, availH))
      setPosition({
        x: Math.max(0, Math.min(p.x, availW - w)),
        y: Math.max(MENU_BAR_PX, Math.min(p.y, MENU_BAR_PX + availH - h)),
      })
      setSize({ w, h })
      setIsMaximized(false)
    } else {
      restoredRef.current = {
        position: { ...position },
        size: { ...size },
      }
      setPosition({ x: 0, y: MENU_BAR_PX })
      setSize({ w: availW, h: availH })
      setIsMaximized(true)
      setHoverZone(null)
    }
  }

  const shellCursor =
    !isMaximized && hoverZone && !isDragging && !isResizing
      ? RESIZE_CURSORS[hoverZone]
      : undefined

  const windowStyle = sheet
    ? {
        // Sheet: fills the screen with a gap that grows with it (and clears notches), from under the
        // menu bar to above the Dock, whose height also follows the screen; "maximize" reaches the bottom.
        left: 'max(var(--mos-sheet-gap), env(safe-area-inset-left, 0px))',
        right: 'max(var(--mos-sheet-gap), env(safe-area-inset-right, 0px))',
        // --mos-sheet-top / -bottom (index.css) follow an open on-screen keyboard too.
        top: 'var(--mos-sheet-top)',
        bottom: isMaximized
          ? 'max(var(--mos-sheet-gap), env(safe-area-inset-bottom, 0px), var(--kb-bottom, 0px))'
          : 'var(--mos-sheet-bottom)',
        zIndex,
      }
    : isMaximized
    ? {
        // Fills the room between the menu bar and the Dock (it never sits under the Dock).
        left: 0,
        top: MENU_BAR_PX,
        width: '100vw',
        height: availH,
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
      data-glare
      className={`fixed flex flex-col overflow-hidden font-sans outline-none ${chrome.shell} ${
        isMaximized && !sheet ? 'rounded-none border-t-0' : 'rounded-xl'
      }`}
      style={windowStyle}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onMouseMove={syncHoverZone}
      onMouseLeave={() => !isResizing && setHoverZone(null)}
      onMouseDown={onShellMouseDown}
      onMouseDownCapture={swallowDoubleTapRest}
      onClickCapture={swallowDoubleTapRest}
      onDoubleClickCapture={swallowDoubleTapRest}
    >
      <div
        data-titlebar
        className={`relative flex h-11 shrink-0 select-none items-center px-4 ${chrome.titleBar} ${
          isMaximized || sheet
            ? 'cursor-default'
            : isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab active:cursor-grabbing'
        }`}
        style={shellCursor ? { cursor: shellCursor } : undefined}
        onMouseDown={onTitleBarMouseDown}
      >
        {/* Traffic lights */}
        <div className={`flex items-center ${sheet ? 'mos-lights-touch gap-[14px]' : 'gap-[7px]'}`}>
          <button
            type="button"
            aria-label="Close window"
            className="mos-light h-3 w-3 cursor-pointer rounded-full bg-mos-tomato transition-opacity hover:opacity-80"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={onClose}
          />
          {/* Minimize: part of the window's look only — it does nothing (no minimised state). */}
          <button
            type="button"
            aria-label="Minimize window"
            aria-hidden
            tabIndex={-1}
            disabled
            className="mos-light h-3 w-3 cursor-default rounded-full bg-mos-amber"
            onMouseDown={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
            className="mos-light h-3 w-3 cursor-pointer rounded-full bg-mos-lime transition-opacity hover:opacity-80"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={toggleMaximize}
          />
        </div>

        {/* No visible title (the design shows none); screen readers get the window's name. */}
        <h2 id={titleId} className="sr-only">
          {windowAccessibleTitle(title)}
        </h2>
      </div>

      {/* Size container: wide case-study stages follow the window's own width, not the screen's */}
      <div
        className={`min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-hidden [container-type:inline-size] ${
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
        ) : title === 'Side B' ? (
          <SideBFolderContent uiTheme={uiTheme} />
        ) : title === 'Brewcha' ? (
          <BrewchaContent uiTheme={uiTheme} />
        ) : title === 'Preview — Mayar_Alquwayfili_CV.pdf' ? (
          <CVContent uiTheme={uiTheme} />
        ) : title === 'Terminal' ? (
          <TerminalContent uiTheme={uiTheme} onClose={onClose} />
        ) : (
          <div
            className={`p-6 text-sm ${uiTheme === 'dark' ? 'text-mos-paper/75' : 'text-gray-600'}`}
          >
            <p className={`font-medium ${uiTheme === 'dark' ? 'text-mos-paper' : 'text-gray-800'}`}>
              {title}
            </p>
          </div>
        )}
      </div>

      {/* Perimeter hit rails — sit above scroll content so 8-way resize works; SE thumb remains on top at the corner.
          Sheets don't resize, so they get none (the rails would also block touch scrolling at the edges). */}
      {!isMaximized && !sheet && (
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
      {!isMaximized && !sheet && (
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
  id: _id,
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
  /** Flow layout (below the desktop breakpoint): placed by the grid, no dragging, a single tap opens. */
  flow = false,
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

      const pr = parent.getBoundingClientRect()
      const itemW = el.offsetWidth
      const itemH = el.offsetHeight
      const off = dragOffsetRef.current

      let nx = e.clientX - pr.left - off.x
      let ny = e.clientY - pr.top - off.y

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
    if (e.button !== 0 || flow) return
    e.stopPropagation()
    onSelect()

    const el = rootRef.current
    if (!el) return

    const rect = el.getBoundingClientRect()
    const off = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
    dragOffsetRef.current = off
    setIsDragging(true)
  }

  const onClick = (e) => {
    e.stopPropagation()
    if (flow) {
      onSelect()
      onDoubleClick()
    }
  }

  const handleDoubleClick = (e) => {
    e.stopPropagation()
    onDoubleClick()
  }

  /** Keyboard: Enter or Space opens the file, like a double-click (or a tap in flow). */
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    e.stopPropagation()
    onSelect()
    onDoubleClick()
  }

  /* mos-desk-title / mos-desk-sub: re-coloured on the glass selection (index.css) */
  const titleColor =
    isSelected ? 'mos-desk-title text-mos-ink' : uiTheme === 'dark' ? 'text-mos-paper' : 'text-mos-ink'
  const subColor = isSelected
    ? 'mos-desk-sub text-mos-ink/80'
    : uiTheme === 'dark'
      ? 'text-mos-paper/70'
      : 'text-mos-ink/70'

  return (
    <div
      ref={rootRef}
      style={{
        // Flow layout: the desktop grid places the folder (index.css .mos-desk-flow).
        ...(flow ? { position: 'relative' } : { position: 'absolute', left: position.x, top: position.y }),
        ...(unlockNonce > 0 ? { animationDelay: `${unlockAnimationDelayMs}ms` } : {}),
      }}
      className={unlockNonce > 0 ? 'desktop-folder-unlock-pop' : undefined}
    >
      <AdminFolderCursorTip
        label={cursorTipLabel}
        uiTheme={uiTheme}
        role="button"
        tabIndex={0}
        aria-label={`Open ${title}`}
        wrapperClassName={`mos-focus-ring ${DESKTOP_ITEM_FRAME_BASE} ${
          !isDragging ? DESKTOP_ITEM_FRAME_IDLE_TRANSITION : ''
        } ${flow ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'} select-none ${desktopItemSelectionClass(
          isSelected,
        )}`}
        onMouseDown={onMouseDown}
        onClick={onClick}
        onDoubleClick={handleDoubleClick}
        onKeyDown={onKeyDown}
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
            className={`pointer-events-none line-clamp-3 w-full break-words text-[12px] font-medium leading-tight tracking-wide ${titleColor}`}
          >
            {withFileNameBreaks(title)}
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

/** A long file name wraps only after an underscore (Mayar_ / Alquwayfili_ / CV.pdf), never mid-word. */
function withFileNameBreaks(name) {
  const parts = name.split('_')
  return parts.map((part, i) => (i < parts.length - 1 ? [part, '_', <wbr key={i} />] : part))
}

/** The free-placement desktop area (under the menu bar), which saved positions are relative to. */
function deskArea() {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  return { vw, vh, w: vw, h: vh - MENU_BAR_PX }
}

/** Flow desktop pages (phones, tablets): each group opens a page, in this order. */
const FLOW_PAGE_GROUPS = [
  ['identity', 'cv', 'status'],
  ['brewcha', 'side-b'],
  ['notion', 'v60', 'figma'],
  ['stickers'],
]

/** Saved-layout ids of the admin layout's draggable items (the name logo is `identity`). */
const DRAGGABLE_ADMIN_ITEMS = { notion: 'notion', v60: 'v60', figma: 'figma', identity: 'identitySticker' }

/** Admin chrome + identity sticker — organic % layout (`getOrganicAdminLayout`), then saved drags. */
function getInitialAdminLayout() {
  const { vw, vh, w, h } = deskArea()
  const layout = getOrganicAdminLayout(vw, vh)
  const saved = readDeskLayout(w, h)
  for (const [id, key] of Object.entries(DRAGGABLE_ADMIN_ITEMS)) if (saved[id]) layout[key] = saved[id]
  return layout
}

/** Desktop folder spawn — organic % layout, then wherever the visitor last dragged each folder. */
function getInitialFolderPositions() {
  const { vw, vh, w, h } = deskArea()
  const saved = readDeskLayout(w, h)
  const organic = getOrganicDesktopFolderPositions(vw, vh)
  return Object.fromEntries(Object.entries(organic).map(([id, pos]) => [id, saved[id] ?? pos]))
}

/** Desktop stickers — their default corners, then wherever the visitor last dragged each one. */
function getInitialStickerLayout() {
  const { vw, vh, w, h } = deskArea()
  const saved = readDeskLayout(w, h)
  const defaults = getDefaultStickerLayout(vw, vh)
  return Object.fromEntries(STICKERS.map((s) => [s.id, saved[s.id] ?? defaults[s.id]]))
}

/** The status toggle — its default spot, then wherever the visitor last dragged it. */
function getInitialStatusPos() {
  const { vw, vh, w, h } = deskArea()
  return readDeskLayout(w, h).status ?? defaultDeskXY('status', vw, vh)
}

/** Remember a dragged desk item (free placement only). */
function rememberDeskItem(id, pos) {
  const { w, h } = deskArea()
  saveDeskItem(id, pos, w, h)
}


export default function App() {
  /** Light / Dark, restored from the last visit (utils/theme). */
  const [uiTheme, setUiTheme] = useState(readTheme)
  /** Expose the theme to the Pixel Pop CSS tokens (glass, wallpaper) via <html data-theme>, and remember it. */
  useEffect(() => {
    document.documentElement.dataset.theme = uiTheme
    saveTheme(uiTheme)
  }, [uiTheme])
  /** Lock / welcome screen — shown on every load; unlocking reveals the desktop (adminFlow untouched). */
  const [isLocked, setIsLocked] = useState(true)
  const handleUnlock = useCallback(() => {
    playSfx('unlock')
    setIsLocked(false)
  }, [])
  /** Toolbar star = Home: back to the lock screen. After the first unlock the lock screen drops back in. */
  const [relocked, setRelocked] = useState(false)
  const handleLock = useCallback(() => {
    playSfx('lock')
    setRelocked(true)
    setIsLocked(true)
  }, [])

  // Unlocking hands focus to the desktop's first item (its first file), so keyboard and screen reader
  // visitors start on the desktop rather than nowhere. Left alone if something already took focus
  // (the About card, opened from #about, focuses itself).
  useEffect(() => {
    if (isLocked) return undefined
    const raf = requestAnimationFrame(() => {
      const active = document.activeElement
      const unclaimed = !active || active === document.body || active.closest('.mos-lock')
      if (!unclaimed) return
      const first =
        document.querySelector('main [role="button"][tabindex="0"]') ??
        document.querySelector('[aria-label^="Open "]')
      first?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(raf)
  }, [isLocked])

  /** About card (menu bar "About"). Linkable as #about; it shows once the desktop is unlocked. */
  const [isAboutOpen, setIsAboutOpen] = useState(() => window.location.hash === '#about')
  const setAboutHash = (open) => {
    const { pathname, search } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${search}${open ? '#about' : ''}`)
  }
  const openAbout = useCallback(() => {
    setIsAboutOpen(true)
    setAboutHash(true)
  }, [])
  const closeAbout = useCallback(() => {
    setIsAboutOpen(false)
    setAboutHash(false)
  }, [])
  useEffect(() => {
    const onHashChange = () => setIsAboutOpen(window.location.hash === '#about')
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  const [selectedDesktopItemId, setSelectedDesktopItemId] = useState(null)
  const { openWindows, openOrFocusWindow, bringToFront, closeWindow } = useWindowManager()
  const [folderPositions, setFolderPositions] = useState(() => getInitialFolderPositions())
  const [adminLayout, setAdminLayout] = useState(() => getInitialAdminLayout())
  const [stickerLayout, setStickerLayout] = useState(() => getInitialStickerLayout())
  const [statusPos, setStatusPos] = useState(() => getInitialStatusPos())

  // ─── Shared folders invitation ─────────────────────────────────────────────
  /**
   * idle → offered → loading → accepted. A small centred floating window (SharedSpacePopup) offers the
   * shared folders (Notion, Coffee, Figma). It opens by itself only, 2.5s after the visitor closes their
   * first project window. Explore reveals the folders; Not now closes it and it never opens again.
   * Both answers are remembered across visits (utils/sharedFolders).
   */
  const [adminFlow, setAdminFlow] = useState(() => (readSharedFolders() === 'accepted' ? 'accepted' : 'idle'))
  /** Bumped once on Explore — DESKTOP_FOLDERS only; triggers staggered unlock CSS animation. */
  const [desktopFoldersUnlockNonce, setDesktopFoldersUnlockNonce] = useState(0)
  const timeoutsRef = useRef([])
  /** The invitation opens on its own at most once per visit. */
  const autoOfferedRef = useRef(false)

  const clearAdminTimers = useCallback(() => {
    timeoutsRef.current.forEach((t) => clearTimeout(t))
    timeoutsRef.current = []
  }, [])

  useEffect(() => {
    return () => clearAdminTimers()
  }, [clearAdminTimers])

  // While the invitation is up, fetch the shared folders' icons so they appear with their labels.
  useEffect(() => {
    if (adminFlow !== 'offered') return
    for (const src of [NotionFolderIcon, V60FolderIcon, FigmaFolderIcon]) new Image().src = src
  }, [adminFlow])

  const offerSharedFolders = useCallback(() => {
    setAdminFlow((f) => (f === 'idle' ? 'offered' : f))
  }, [])

  /** After the first project window closes, unless the visitor already answered on this or an earlier visit. */
  const handleWindowClosed = useCallback(
    (title) => {
      if (!PROJECT_WINDOW_TITLES.has(title) || autoOfferedRef.current) return
      autoOfferedRef.current = true
      if (readSharedFolders()) return
      timeoutsRef.current.push(setTimeout(offerSharedFolders, SHARED_OFFER_DELAY_MS))
    },
    [offerSharedFolders],
  )

  const handleSharedDismiss = useCallback(() => {
    if (adminFlow !== 'offered') return
    clearAdminTimers()
    saveSharedFolders('dismissed')
    setAdminFlow('idle')
  }, [adminFlow, clearAdminTimers])


  const toggleUiTheme = useCallback(() => {
    playSfx(uiTheme === 'light' ? 'themeDark' : 'themeLight')
    setUiTheme(uiTheme === 'light' ? 'dark' : 'light')
  }, [uiTheme])

  /** One adaptive model for every screen: flow grid below the desktop breakpoint, sheets on small/touch screens. */
  const { flow: deskFlow, sheets: sheetWindows } = useViewport()
  useVisualViewport()
  // Free placement is computed for the viewport it starts in. Coming out of the flow grid (a window
  // widened, a tablet rotated), lay the desktop out afresh for the new size; nothing was dragged in flow.
  const [placedFlow, setPlacedFlow] = useState(deskFlow)
  if (placedFlow !== deskFlow) {
    setPlacedFlow(deskFlow)
    if (!deskFlow) {
      setFolderPositions(getInitialFolderPositions())
      setAdminLayout(getInitialAdminLayout())
      setStickerLayout(getInitialStickerLayout())
      setStatusPos(getInitialStatusPos())
    }
  }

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
    rememberDeskItem(id, pos)
  }, [])

  const handleStickerPos = useCallback((id, pos) => {
    setStickerLayout((l) => ({ ...l, [id]: pos }))
    rememberDeskItem(id, pos)
  }, [])

  const handleStatusPos = useCallback((pos) => {
    setStatusPos(pos)
    rememberDeskItem('status', pos)
  }, [])

  const handleIdentityStickerPos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, identitySticker: pos }))
    rememberDeskItem('identity', pos)
  }, [])

  const handleAdminNotionPos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, notion: pos }))
    rememberDeskItem('notion', pos)
  }, [])

  const handleAdminV60Pos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, v60: pos }))
    rememberDeskItem('v60', pos)
  }, [])

  const handleAdminFigmaPos = useCallback((pos) => {
    setAdminLayout((a) => ({ ...a, figma: pos }))
    rememberDeskItem('figma', pos)
  }, [])

  /** Close one window: the red light, Escape, or a second click on its Dock icon. */
  const closeAppWindow = useCallback(
    (win) => {
      if (win.id === 'Terminal') resetTerminalSession()
      closeWindow(win.id)
      handleWindowClosed(win.title)
    },
    [closeWindow, handleWindowClosed],
  )

  /** Dock: a project's icon opens its window, and closes it again if it is already open. */
  const lastDockOpenRef = useRef({ id: null, at: 0 })
  const handleDockOpen = useCallback(
    (id, { pointer = false } = {}) => {
      const open = openWindows.find((w) => w.id === id)
      if (open && DOCK_TOGGLE_APPS.has(id)) {
        // A second tap or click right after the one that opened this window is a double tap, not a
        // request to close it again. Keyboard activation is never held back.
        const last = lastDockOpenRef.current
        if (pointer && last.id === id && performance.now() - last.at < DOCK_DOUBLE_TAP_MS) return
        closeAppWindow(open)
        return
      }
      lastDockOpenRef.current = { id, at: performance.now() }
      openOrFocusWindow(id)
      if (id === 'Terminal') focusTerminalInput()
    },
    [openWindows, openOrFocusWindow, closeAppWindow],
  )

  /** Escape closes the topmost window, unless a layer above the windows (About, Shared Space,
   *  a PDF preview, the lock screen) is open: those handle Escape themselves. */
  useEffect(() => {
    if (isLocked || isAboutOpen || adminFlow === 'offered' || adminFlow === 'loading') return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || openWindows.length === 0) return
      if (document.querySelector('[aria-modal="true"]')) return
      const top = openWindows.reduce((a, b) => (b.zIndex > a.zIndex ? b : a))
      closeAppWindow(top)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isLocked, isAboutOpen, adminFlow, openWindows, closeAppWindow])

  /** ⌘K / Ctrl+K opens the Terminal, or focuses it if it is already open (never a duplicate). */
  useEffect(() => {
    if (isLocked) return undefined
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
      if (e.key !== 'k' && e.key !== 'K') return
      e.preventDefault()
      openOrFocusWindow('Terminal')
      focusTerminalInput()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isLocked, openOrFocusWindow])

  const handleAdminAccept = useCallback(() => {
    if (adminFlow !== 'offered') return
    setAdminFlow('loading')
    clearAdminTimers()
    const t = setTimeout(() => {
      setAdminFlow('accepted')
      saveSharedFolders('accepted')
      setDesktopFoldersUnlockNonce((n) => n + 1)
      playSfx('land')
    }, ACCEPT_LOADING_MS)
    timeoutsRef.current.push(t)
  }, [adminFlow, clearAdminTimers])

  /** The desk items, in reading order: the name logo, the project folders, then the shared folders
   *  (after Accept). Desktop places each one freely; the flow layout pages them (DesktopPager). */
  const deskItems = [
    {
      id: 'identity',
      group: 'identity',
      node: (
        <DraggableDesktopItem
          key="identity"
          initialX={adminLayout.identitySticker.x}
          initialY={adminLayout.identitySticker.y}
          onPositionChange={handleIdentityStickerPos}
          flow={deskFlow}
          onInteract={() => setSelectedDesktopItemId(null)}
          className={`z-[1] ${deskFlow ? 'mos-flow-logo' : 'cursor-grab active:cursor-grabbing'}`}
          draggingClassName="cursor-grabbing"
        >
          {/* Decoration only: the logo drags like the stickers and opens nothing. */}
          <div className="mos-logo-wrap" role="img" aria-label="Mayar Alquwayfili">
            <IdentityNameSticker uiTheme={uiTheme} />
          </div>
        </DraggableDesktopItem>
      ),
    },
    {
      // Professional status: one expandable toggle (a full row on the flow desktop's first page).
      id: 'status',
      group: 'status',
      wide: true,
      node: (
        <DraggableDesktopItem
          key="status"
          initialX={statusPos.x}
          initialY={statusPos.y}
          onPositionChange={handleStatusPos}
          flow={deskFlow}
          onInteract={() => setSelectedDesktopItemId(null)}
          className={`z-[2] ${deskFlow ? 'w-full' : 'cursor-grab active:cursor-grabbing'}`}
          draggingClassName="cursor-grabbing"
        >
          <StatusToggle />
        </DraggableDesktopItem>
      ),
    },
    ...DESKTOP_FOLDERS.map((folder, index) => ({
      id: folder.id,
      group: 'projects',
      node: (
        <DraggableFolder
          key={folder.id}
          id={folder.id}
          title={folder.title}
          icon={folder.icon}
          subtitle={folder.subtitle}
          cursorTipLabel={folder.cursorTipLabel}
          initialX={folderPositions[folder.id]?.x ?? folder.x}
          initialY={folderPositions[folder.id]?.y ?? folder.y}
          flow={deskFlow}
          isSelected={selectedDesktopItemId === folder.id}
          onSelect={() => setSelectedDesktopItemId(folder.id)}
          onDoubleClick={() => openOrFocusWindow(folder.windowTitle ?? folder.title)}
          onPositionChange={(pos) => handleFolderPositionChange(folder.id, pos)}
          uiTheme={uiTheme}
          unlockNonce={desktopFoldersUnlockNonce}
          unlockAnimationDelayMs={index * FOLDER_REVEAL_STAGGER_MS}
        />
      ),
    })),
    ...(adminFlow === 'accepted'
      ? [
          { id: 'notion', icon: NotionFolderIcon, label: 'Notion', tip: "it's all documented.", onPos: handleAdminNotionPos },
          { id: 'v60', icon: V60FolderIcon, label: 'Coffee', tip: 'trust the process.', onPos: handleAdminV60Pos },
          { id: 'figma', icon: FigmaFolderIcon, label: 'Figma', tip: 'pixel-perfect.', onPos: handleAdminFigmaPos },
        ].map((a) => ({
          id: a.id,
          group: 'shared',
          node: (
            <DraggableDesktopItem
              key={a.id}
              initialX={adminLayout[a.id].x}
              initialY={adminLayout[a.id].y}
              onPositionChange={a.onPos}
              flow={deskFlow}
              className={`z-[1] ${deskFlow ? '' : 'cursor-grab active:cursor-grabbing'}`}
              draggingClassName="cursor-grabbing"
            >
              <AdminFolderCursorTip label={a.tip} uiTheme={uiTheme}>
                <div
                  className={`${DESKTOP_ITEM_FRAME_BASE} ${DESKTOP_ITEM_FRAME_IDLE_TRANSITION} border-transparent bg-transparent`}
                  role="presentation"
                  onDoubleClick={(e) => e.stopPropagation()}
                >
                  <div className="box-border flex h-[72px] w-[72px] shrink-0 items-center justify-center p-1">
                    <img
                      src={a.icon}
                      alt=""
                      draggable={false}
                      className="h-16 w-16 shrink-0 object-contain"
                      width={64}
                      height={64}
                      decoding="async"
                    />
                  </div>
                  <div className="flex min-h-[36px] w-full flex-col items-center justify-center px-0.5 text-center">
                    <span
                      className={`line-clamp-2 w-full break-words text-[12px] font-medium leading-tight tracking-wide ${
                        uiTheme === 'dark' ? 'text-mos-paper' : 'text-mos-ink'
                      }`}
                    >
                      {a.label}
                    </span>
                  </div>
                </div>
              </AdminFolderCursorTip>
            </DraggableDesktopItem>
          ),
        }))
      : []),
    // The stickers' own page, last in the pager (flow desktop only; the free desktop draws
    // DesktopStickers on the wallpaper instead).
    ...(deskFlow ? [{ id: 'stickers', group: 'stickers', fullPage: true, node: <StickerPage key="stickers" /> }] : []),
  ]

  return (
    <div
      className={`mos-app-root fixed inset-0 min-h-0 w-full overflow-hidden font-sans antialiased ${
        uiTheme === 'dark' ? 'mos-wallpaper text-mos-paper' : 'mos-wallpaper text-mos-ink'
      }`}
    >
      <OfflineBanner offline={isOffline} uiTheme={uiTheme} />
      <AnimatePresence>
        {isLocked ? (
          <LockScreen
            key="lock-screen"
            uiTheme={uiTheme}
            onUnlock={handleUnlock}
            onToggleTheme={toggleUiTheme}
            animateIn={relocked}
          />
        ) : null}
      </AnimatePresence>
      {/* While locked, the desktop underneath is inert: no focus, no clicks, hidden from screen readers.
          `display: contents` wrappers keep layout and visuals exactly as before. */}
      <div className="contents" inert={isLocked}>
        <TopStatusBar
          theme={uiTheme}
          onToggleTheme={toggleUiTheme}
          onOpenAbout={openAbout}
          onLock={handleLock}
          isOffline={isOffline}
          aboutOpen={isAboutOpen}
        />
      </div>

      <main
        inert={isLocked}
        className={`absolute inset-x-0 bottom-0 top-7 z-0 min-h-0 min-w-0 ${
          'overflow-hidden'
        }`}
        onClick={() => setSelectedDesktopItemId(null)}
      >
        {deskFlow ? (
          <DesktopPager
            items={deskItems}
            pageGroups={FLOW_PAGE_GROUPS}
            uiTheme={uiTheme}
            dotsHidden={sheetWindows && openWindows.length > 0}
          />
        ) : (
          <>
            <DesktopStickers positions={stickerLayout} onPositionChange={handleStickerPos} />
            {/* Same stacking order as before: logo, shared folders, project folders; the status toggle on top. */}
            {['identity', 'shared', 'projects', 'status'].flatMap((g) =>
              deskItems.filter((it) => it.group === g).map((it) => it.node),
            )}
          </>
        )}
        {openWindows.map((win) => (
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
              onClose={() => closeAppWindow(win)}
              onFocus={() => bringToFront(win.id)}
              openOrFocusWindow={openOrFocusWindow}
              sheet={sheetWindows}
            />
          ))}
      </main>

      <div className="contents" inert={isLocked}>
        <SharedSpacePopup
          uiTheme={uiTheme}
          state={adminFlow}
          onExplore={handleAdminAccept}
          onDismiss={handleSharedDismiss}
        />

        <Dock
          uiTheme={uiTheme}
          openWindows={openWindows}
          onOpen={handleDockOpen}
        />

        {isAboutOpen && !isLocked ? <AboutCard uiTheme={uiTheme} onClose={closeAbout} /> : null}
      </div>
    </div>
  )
}
