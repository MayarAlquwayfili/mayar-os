import { useState, useRef, useCallback, useLayoutEffect } from 'react'
import AppIconQaffatek from '../assets/AppIconQaffatek.webp'
import QaffatekLogo   from '../assets/Qaffatek/LOGO.webp'
import MockupQsecret  from '../assets/Qaffatek/MockupQsecret.webp'
import MockupWeld     from '../assets/Qaffatek/MockupWeld.webp'
import MockupBint     from '../assets/Qaffatek/MockupBint.webp'
import MockupAjouz    from '../assets/Qaffatek/MockupAjouz.webp'
import MockupTime     from '../assets/Qaffatek/MockupTime.webp'

import QaffatekUserFlowPdf from '../assets/Qaffatek/docs/Qaffatek_UserFlow.pdf'
import PdfEmbed from './PdfEmbed'
import { contentTokens } from '../utils/windowContentTheme'

const META_KEY = 'text-[10px] font-medium uppercase tracking-[0.09em] text-gray-400 mb-1'
const META_VAL = 'text-[13px] font-medium text-gray-900'

const BODY_CLS = 'text-[15px] leading-[1.8] tracking-[0.01em] text-gray-600'

const TOOLS = [
  'Swift',
  'SwiftUI',
  'AVFoundation',
  'Xcode',
  'Figma',
  'Miro',
  'App Store Connect',
  'TestFlight',
]

/**
 * One column (windows under 1100px): the sticky phone can't sit beside the text, so each section
 * shows its own screen inline instead. Same artwork; from 1100px the sticky phone takes over.
 */
function InlineMockup({ src, alt }) {
  return (
    <img
      src={src}
      alt={alt}
      className="mx-auto mt-10 block h-auto w-[min(260px,72%)] select-none [@container(min-width:1100px)]:hidden"
      width={390}
      height={844}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  )
}

export default function QaffatekContent({ uiTheme = 'light' }) {
  const T = contentTokens(uiTheme)
  /** Character titles (The Weld / Bint / Ajouz): Qaffatek navy in light; the shared light foreground in dark. */
  const characterTitle =
    uiTheme === 'dark' ? { className: 'text-gray-900', style: undefined } : { className: '', style: { color: '#0f0a1e' } }
  const scrollRef = useRef(null)

  const [reduceMotion, setReduceMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useLayoutEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduceMotion(mq.matches)
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  const dockMotionClass = reduceMotion
    ? 'transition-transform duration-200 ease-out'
    : 'transition-transform duration-[1500ms] ease-in-out'

  const mockupOpacityClass = reduceMotion
    ? 'transition-none'
    : 'transition-[opacity] duration-[520ms] ease-out'

  // ── Section refs (only sections that drive transitions / button need refs) ──
  const solutionRef = useRef(null) // 02. The Solution (starts sticky phone)
  const visualIdRef = useRef(null) // 02.1 Visual Identity (must fully hide phone)
  const bridgeRef   = useRef(null) // 03. The Bridge
  const weldRef     = useRef(null) // 04. The Weld
  const bintRef     = useRef(null) // 05. The Bint
  const ajouzRef    = useRef(null) // 06. The Ajouz
  const vibeRef     = useRef(null) // 07. The Vibe & Testing → drives Ajouz→Time
  const impactRef   = useRef(null) // 08. The Impact (in-grid, keep phone visible)

  // ── Scroll-driven state ──────────────────────────────────────────────────
  const [visualRP,       setVisualRP]       = useState(0) // read-progress for 02.1 (logo + phone suppression)
  const [phoneInP,       setPhoneInP]       = useState(0) // starts fading in at 02 (Solution)
  const [weldEntranceP, setWeldEntranceP] = useState(0)
  const [weldToBintP,    setWeldToBintP]    = useState(0)
  const [bintToAjouzP,   setBintToAjouzP]   = useState(0)
  const [ajouzToTimeP,   setAjouzToTimeP]   = useState(0)
  const [secretReadProgress, setSecretReadProgress] = useState(0)
  const [phoneEndFade,   setPhoneEndFade]   = useState(1)

  /** Scroll-derived lane / intersection state — updated in handleScroll, not read from refs during render. */
  const [ixVisual, setIxVisual] = useState(false)
  const [ixBridge, setIxBridge] = useState(false)
  const [ixImpact, setIxImpact] = useState(false)
  const [solutionVisAmt, setSolutionVisAmt] = useState(0)

  // ── Helpers ──────────────────────────────────────────────────────────────

  // readProgress: 0 = entering from bottom, 0.5 = centred, 1 = exiting from top
  const readProgress = useCallback((ref) => {
    const c = scrollRef.current
    const el = ref.current
    if (!c || !el) return 0
    const cR = c.getBoundingClientRect()
    const eR = el.getBoundingClientRect()
    const elCenter = eR.top + eR.height / 2 - cR.top
    return Math.min(1, Math.max(0, 1 - elCenter / cR.height))
  }, [])

  // sectionVisible: 0 when section-top == viewport-bottom, rises as section scrolls up
  const sectionVisible = useCallback((ref) => {
    const c = scrollRef.current
    const el = ref.current
    if (!c || !el) return 0
    const cR = c.getBoundingClientRect()
    const eR = el.getBoundingClientRect()
    return Math.min(1, Math.max(0, (cR.bottom - eR.top) / cR.height))
  }, [])

  // isIntersecting: true if any part of the section is within the scroll viewport.
  // This avoids reverse-scroll glitches where sectionVisible() clamps to 1.
  const isIntersecting = useCallback((ref) => {
    const c = scrollRef.current
    const el = ref.current
    if (!c || !el) return false
    const cR = c.getBoundingClientRect()
    const eR = el.getBoundingClientRect()
    return eR.bottom > cR.top && eR.top < cR.bottom
  }, [])

  /** Smooth 0→1 curve (Apple-like crossfade driver, independent of CSS transition). */
  const smooth01 = (t) => {
    const x = Math.min(1, Math.max(0, t))
    return x * x * (3 - 2 * x)
  }

  /**
   * 0→1 as the section’s vertical center crosses `anchorFraction` of the scroll viewport (0 = top, 1 = bottom).
   * 0.5 = legacy center snap; higher = completes while the block is still lower on screen (earlier in the read).
   */
  const handoffProgress = useCallback((ref, anchorFraction) => {
    const c = scrollRef.current
    const el = ref?.current
    if (!c || !el) return 0
    const cR = c.getBoundingClientRect()
    const eR = el.getBoundingClientRect()
    const vAnchor = cR.top + cR.height * anchorFraction
    const eMid = (eR.top + eR.bottom) / 2
    const band = Math.max(48, cR.height * 0.038)
    const t = (vAnchor - eMid + band) / band
    return Math.min(1, Math.max(0, t))
  }, [])

  const handleScroll = useCallback(() => {
    setVisualRP(readProgress(visualIdRef))

    // Phone starts at 02 (Solution). (01 is standalone above the stage.)
    setPhoneInP(Math.min(1, Math.max(0, sectionVisible(solutionRef)) * 1.25))

    setWeldEntranceP(handoffProgress(weldRef, 0.98))
    setWeldToBintP(handoffProgress(bintRef, 0.99))
    setBintToAjouzP(handoffProgress(ajouzRef, 0.99))
    setAjouzToTimeP(handoffProgress(vibeRef, 0.99))

    setSecretReadProgress(readProgress(solutionRef))

    const impactVis = sectionVisible(impactRef)
    const pef = 1 - Math.min(1, Math.max(0, (impactVis - 0.05) / 0.4))
    setPhoneEndFade(pef)

    setIxVisual(isIntersecting(visualIdRef))
    setIxBridge(isIntersecting(bridgeRef))
    setIxImpact(isIntersecting(impactRef))
    setSolutionVisAmt(sectionVisible(solutionRef))
  }, [readProgress, sectionVisible, isIntersecting, handoffProgress])

  useLayoutEffect(() => {
    handleScroll()
  }, [handleScroll])

  // ── Bell-curve for floating elements ────────────────────────────────────
  // bell(p) = sin(p·π)^6 : 0 at entry, peaks at centre, 0 at exit
  const bell    = (p) => Math.pow(Math.sin(p * Math.PI), 6)
  const floatTY = (p) => (0.5 - p) * 72   // ±36 px cinematic drift

  // Secret: hold until 50% solution read, then narrative fade; exits as Weld handoff rises.
  const secretFadeWindow = Math.min(
    1,
    Math.max(0, (secretReadProgress - 0.5) / 0.5),
  )
  const secretScreenFade = 1 - smooth01(secretFadeWindow)

  // ── Mockup opacities (cascading cross-fade) ──────────────────────────────
  const secretOpacity =
    secretScreenFade *
    (1 - smooth01(weldEntranceP)) *
    phoneInP *
    phoneEndFade
  const weldOpacity =
    smooth01(weldEntranceP) * (1 - weldToBintP) * phoneInP * phoneEndFade
  const bintOpacity =
    (weldToBintP * (1 - bintToAjouzP)) * phoneInP * phoneEndFade
  const ajouzOpacity =
    (bintToAjouzP * (1 - ajouzToTimeP)) * phoneInP * phoneEndFade
  const timeOpacity = ajouzToTimeP * phoneInP * phoneEndFade

  const brandOpacity = bell(visualRP)
  const brandTY      = floatTY(visualRP)

  // ── STRICT LANES (state mirrors refs; updated in handleScroll) ───────────
  const phoneSuppressed =
    ixVisual || ixBridge || (ixImpact && phoneEndFade <= 0.02)
  const phoneDocked = solutionVisAmt > 0.1

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className={`h-full overflow-y-auto font-sans ${T.surface} ${T.text} ${T.scrollRoot} ${T.contentProse}`}
    >

      {/* ── Identity header + overview grid ───────────────────────────────── */}
      <div className="w-full max-w-[1200px] mx-auto px-6 [@container(min-width:640px)]:px-8 [@container(min-width:768px)]:px-10 pt-8">
        <header className="flex items-center gap-5 pb-8 border-b border-gray-100">
          <img
            src={AppIconQaffatek}
            alt="Qaffatek app icon"
            className="h-16 w-16 rounded-[14px] shadow-sm"
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-[20px] font-bold tracking-tight text-gray-900">Qaffatek | قفطتك </h1>
              <a
                href="https://apps.apple.com/sa/app/%D9%82%D9%81%D8%B7%D8%AA%D9%83/id6757811186"
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1 text-[12px] font-bold transition-all duration-200 hover:scale-105 hover:opacity-95 active:scale-[0.99] select-none ${T.pillStatus}`}
              >
                <span
                  className={`h-2 w-2 shrink-0 animate-pulse rounded-full ${
                    uiTheme === 'dark' ? 'bg-mos-lime' : 'bg-mos-lime ring-1 ring-mos-ink/30'
                  }`}
                  aria-hidden
                />
                Live on App Store
              </a>
            </div>
            <p className="mt-0.5 text-[13px] font-medium text-gray-500">Family Game</p>
          </div>
        </header>

        <div className="space-y-6 pt-8 pb-8 border-b border-gray-100">
          <div className="grid grid-cols-2 gap-x-10 gap-y-6 [@container(min-width:768px)]:grid-cols-4 [@container(min-width:768px)]:gap-x-12 items-start">
            <div>
              <p className={META_KEY}>Timeline</p>
              <p className={META_VAL}>09/2025 – 03/2026</p>
            </div>
            <div>
              <p className={META_KEY}>My Role</p>
              <p className={META_VAL}>iOS Developer &amp; Product Designer</p>
            </div>
            <div>
              <p className={META_KEY}>Project Type</p>
              <p className={META_VAL}>iOS App (Apple Developer Academy)</p>
            </div>
            <div>
              <p className={META_KEY}>Tools</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {TOOLS.map((t) => (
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
      </div>

      {/* ══ 01. The Challenge — centered block (NO PHONE) ═══════════════════ */}
      <div className="w-full max-w-[800px] mx-auto px-6 [@container(min-width:640px)]:px-8 [@container(min-width:768px)]:px-10 pt-8 pb-24">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
          01. The Challenge
        </p>
        <h2 className="font-bold leading-tight tracking-tight text-gray-900 mb-8">
          <span className="block text-[36px]">When the conversation dies,</span>
          <span className="block text-[32px] text-gray-400 font-normal">and we miss how we used to hang out back then.</span>
        </h2>
        <div className={BODY_CLS}>
          <p className="mb-6">We’ve all been there: the conversation dies, boredom kicks in, and suddenly everyone is staring at their phones.</p>
          <p className="mb-6">Back in school, our breaks were different. All we needed was a pen, some paper, and a game we all knew: "Ghamza." We’d write the roles of the Weld, Bint, and Ajouz on tiny scraps of paper, then spend the whole break trying to catch a wink or hide one.</p>
          <p className="mb-6">Our survey showed that <strong className="font-semibold text-gray-900">70% of respondents</strong> played traditional offline games during family gatherings, while <strong className="font-semibold text-gray-900">60% of youth respondents</strong> said these games help strengthen family bonds.</p>
          <p className="mb-0">We saw an opportunity to bring Ghamza into the digital world, making it easy to play during modern gatherings.</p>
        </div>
      </div>

      {/* ── Main Stage (starts at 02) — 3-column sticky grid ─────────────────
           Window ≥1100px (always, on desktop): [1fr] [400px phone] [1fr]; narrower: one column
           Phone sticky: col 2, rows 1-7 (starts at 02) ── */}
      <div className="w-full max-w-[1200px] mx-auto px-6 [@container(min-width:640px)]:px-8 [@container(min-width:1100px)]:px-10 pb-24">
        <div className="grid grid-cols-1 [@container(min-width:1100px)]:grid-cols-[1fr_400px_1fr] gap-x-10 items-start">

          {/* ══ STICKY PHONE — col 2, rows 1–7 (starts at 02) ═══════════════ */}
          <div
            className="[@container(min-width:1100px)]:col-start-2 [@container(min-width:1100px)]:row-start-1 [@container(min-width:1100px)]:row-end-8 [@container(min-width:1100px)]:sticky top-0
                       hidden [@container(min-width:1100px)]:flex items-center justify-center h-screen"
            style={{ zIndex: 10 }}
          >
            <div
              className={
                'pointer-events-auto relative w-full max-w-[400px] aspect-[390/844] will-change-transform ' +
                dockMotionClass +
                (phoneSuppressed ? ' !opacity-0 !invisible' : '') +
                (phoneDocked ? ' translate-y-0' : ' translate-y-full')
              }
              style={phoneSuppressed ? { visibility: 'hidden' } : undefined}
            >
              <img
                src={MockupQsecret}
                alt="Secret role assignment screen"
                className={
                  'pointer-events-auto absolute inset-0 h-full w-full object-contain ' +
                  mockupOpacityClass
                }
                width={390}
                height={844}
                loading="lazy"
                decoding="async"
                style={{ zIndex: 1, opacity: secretOpacity }}
              />

              <img
                src={MockupWeld}
                alt="The Weld role screen"
                className={
                  'pointer-events-auto absolute inset-0 h-full w-full object-contain ' +
                  mockupOpacityClass
                }
                width={390}
                height={844}
                loading="lazy"
                decoding="async"
                style={{ zIndex: 10, opacity: weldOpacity }}
              />

              <img
                src={MockupBint}
                alt="The Bint role screen"
                className={
                  'pointer-events-auto absolute inset-0 h-full w-full object-contain ' +
                  mockupOpacityClass
                }
                width={390}
                height={844}
                loading="lazy"
                decoding="async"
                style={{ zIndex: 20, opacity: bintOpacity }}
              />

              <img
                src={MockupAjouz}
                alt="The Ajouz role screen"
                className={
                  'pointer-events-auto absolute inset-0 h-full w-full object-contain ' +
                  mockupOpacityClass
                }
                width={390}
                height={844}
                loading="lazy"
                decoding="async"
                style={{ zIndex: 30, opacity: ajouzOpacity }}
              />

              <img
                src={MockupTime}
                alt="Time and vibe screen"
                className={
                  'pointer-events-auto absolute inset-0 h-full w-full object-contain ' +
                  mockupOpacityClass
                }
                width={390}
                height={844}
                loading="lazy"
                decoding="async"
                style={{ zIndex: 40, opacity: timeOpacity }}
              />
            </div>
          </div>

          {/* ══ 02. Visual Identity (The Design) — logo + text (NO PHONE) ═════ */}
          {/* ══ 02. The Solution — RIGHT ══════════════════════════════════════ */}
          <section
            ref={solutionRef}
            className="[@container(min-width:1100px)]:col-start-3 [@container(min-width:1100px)]:row-start-1 flex items-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[130vh] relative z-20"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                02. The Solution
              </p>
              <h2 className="font-bold leading-tight tracking-tight text-gray-900 mb-8">
                <span className="block text-[36px]">A hybrid experience.</span>
                <span className="block text-[32px] text-gray-400 font-normal">One screen. Many secrets.</span>
              </h2>
              <div className={BODY_CLS}>
                <p className="mb-0">
                  We designed the phone to act as the Game Master, secretly assigning each player a role and mission. Once everyone knows their part, the phone is put away, and the real game begins.
                </p>
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mt-12 mb-5">
                2.1 Product Planning
              </p>
              <div className={BODY_CLS}>
                <p className="mb-6 font-semibold text-gray-900">From paper prototype to digital experience.</p>
                <p className="mb-6">Before moving into design, we tested the game using a paper prototype with a group of participants. These trials helped us estimate the average round duration, leading us to introduce a customizable timer ranging from 30 seconds to 3 minutes.</p>
                <p className="mb-0">We then mapped the app's user flow, outlining the journey from adding players to completing a game round.</p>
                <PdfEmbed className="mt-8" uiTheme={uiTheme} src={QaffatekUserFlowPdf} title="Qaffatek User Flow" fileName="Qaffatek_UserFlow.pdf" view="view=Fit" />
              </div>
              <InlineMockup src={MockupQsecret} alt="Secret role assignment screen" />
            </div>
          </section>

          <div className="[@container(min-width:1100px)]:col-start-3 [@container(min-width:1100px)]:row-start-2 hidden [@container(min-width:1100px)]:flex items-center justify-center py-24 min-h-[85vh] relative z-20">
            <div className="pointer-events-auto flex w-full items-center justify-center">
              <img
                src={QaffatekLogo}
                alt="Qaffatek brand mark"
                className="pointer-events-auto h-auto w-[150%] max-w-[500px] select-none"
                width={1200}
                height={400}
                loading="lazy"
                decoding="async"
                style={{
                  opacity: brandOpacity,
                  transform: `translateY(${brandTY}px)`,
                  willChange: 'transform, opacity',
                }}
                draggable={false}
              />
            </div>
          </div>
          <section
            ref={visualIdRef}
            className="[@container(min-width:1100px)]:col-start-1 [@container(min-width:1100px)]:row-start-2 flex items-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[85vh] relative z-20"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                2.2 Visual Identity
              </p>
              <h2 className="font-bold leading-tight tracking-tight text-gray-900 mb-8">
                <span className="block text-[36px]">Rooted in Culture.</span>
                <span className="block text-[32px] text-gray-400 font-normal">From Bisht to Qamis.</span>
              </h2>
              <div className={BODY_CLS}>
                <p className="mb-0">The visual identity draws inspiration from traditional Saudi clothing. We incorporated clothing patterns into the Arabic logo and used familiar attire, such as the Bisht and Qamis, to shape each character’s look.</p>
              </div>
              <img
                src={QaffatekLogo}
                alt="Qaffatek brand mark"
                className="mx-auto mt-10 block h-auto w-full max-w-[420px] select-none [@container(min-width:1100px)]:hidden"
                width={1200}
                height={400}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </div>
          </section>

          {/* ══ 03. The Bridge ═══════════════════════════════════════════════ */}
          <section
            ref={bridgeRef}
            className="[@container(min-width:1100px)]:col-start-1 [@container(min-width:1100px)]:col-end-4 [@container(min-width:1100px)]:row-start-3 flex items-center justify-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[70vh] relative z-20"
          >
            <div className="w-full max-w-[720px] text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                2.3 Meet the Characters
              </p>
              <h2 className="font-bold leading-tight tracking-tight text-gray-900 mb-0">
                <span className="block text-[36px]">Know your role. Watch your back.</span>
                <span className="block text-[32px] text-gray-400 font-normal">Don't get caught.</span>
              </h2>
            </div>
          </section>

          {/* ══ 04. The Weld — RIGHT ════════════════════════════════════════ */}
          <section
            ref={weldRef}
            className="[@container(min-width:1100px)]:col-start-3 [@container(min-width:1100px)]:row-start-4 flex items-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[130vh] relative z-20"
          >
            <div className="min-w-0">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-4"
              >
                2.3.1 The Weld
              </p>
              <h2
                className={`text-[56px] [@container(min-width:640px)]:text-[72px] font-black leading-[0.88] tracking-[-0.03em] mb-7 ${characterTitle.className}`}
                style={characterTitle.style}
              >
                The<br />Weld.
              </h2>
              <p className={BODY_CLS}>
                The secret suitor, whose mission is to wink at the girls without getting caught. But can he make his move without revealing himself?
              </p>
              <InlineMockup src={MockupWeld} alt="The Weld role screen" />
            </div>
          </section>

          {/* ══ 05. The Bint — LEFT ═════════════════════════════════════════ */}
          <section
            ref={bintRef}
            className="[@container(min-width:1100px)]:col-start-1 [@container(min-width:1100px)]:row-start-5 flex items-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[85vh] relative z-20"
          >
            <div className="min-w-0">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-4"
              >
               2.3.2 The Bint
              </p>
              <h2
                className={`text-[56px] [@container(min-width:640px)]:text-[72px] font-black leading-[0.88] tracking-[-0.03em] mb-7 ${characterTitle.className}`}
                style={characterTitle.style}
              >
                The<br />Bint.
              </h2>
              <p className={BODY_CLS}>
                The one who receives the wink and announces her engagement out loud. But can she do it without giving away who winked at her?
              </p>
              <InlineMockup src={MockupBint} alt="The Bint role screen" />
            </div>
          </section>

          {/* ══ 06. The Ajouz — RIGHT ═══════════════════════════════════════ */}
          <section
            ref={ajouzRef}
            className="[@container(min-width:1100px)]:col-start-3 [@container(min-width:1100px)]:row-start-6 flex items-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[85vh] relative z-20"
          >
            <div className="min-w-0">
              <p
                className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-4"
              >
              2.3.3 The Ajouz
              </p>
              <h2
                className={`text-[56px] [@container(min-width:640px)]:text-[72px] font-black leading-[0.88] tracking-[-0.03em] mb-7 ${characterTitle.className}`}
                style={characterTitle.style}
              >
                The<br />Ajouz.
              </h2>
              <p className={BODY_CLS}>
                The protector, keeping a close eye on everyone to catch the Weld. And when she does, she shouts, "Qaffatek!"
              </p>
              <InlineMockup src={MockupAjouz} alt="The Ajouz role screen" />
            </div>
          </section>

          {/* ══ 07. The Vibe & Testing — LEFT ═══════════════════════════════ */}
          <section
            ref={vibeRef}
            className="[@container(min-width:1100px)]:col-start-1 [@container(min-width:1100px)]:row-start-7 flex items-center py-12 [@container(min-width:1100px)]:py-24 [@container(min-width:1100px)]:min-h-[85vh] relative z-20"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-gray-400 mb-5">
                03. The Impact
              </p>
              <h2 className="font-bold leading-tight tracking-tight text-gray-900 mb-8">
                <span className="block text-[36px]">From a paper game to the App Store.</span>
              </h2>
              <div className={BODY_CLS}>
                <p className="mb-0">We tested Qaffatek the best way we knew how: by playing it with people around us. Through these casual rounds with over 30 players, we identified bugs, refined the gameplay, and saw players coming back for another round.</p>
              </div>
              <InlineMockup src={MockupTime} alt="Time and vibe screen" />
            </div>
          </section>

        </div>
      </div>

      {/* ══ 08. The Impact — centered block (NO PHONE) ═══════════════════════ */}
      <section
        ref={impactRef}
        className="relative z-20 mx-auto w-full max-w-[800px] px-6 py-24 text-left [@container(min-width:640px)]:px-8 [@container(min-width:768px)]:px-10"
      >
        <div className={BODY_CLS}>
          <p className="mb-6">Then came the email we had been waiting for: <strong className="font-semibold text-gray-900">Qaffatek was approved for distribution on the App Store.</strong> Our first app launch was no longer just a project milestone; it was a real product in people's hands.</p>
          <p className="mb-6">By November 2026, Qaffatek had reached nearly 1K first-time downloads, bringing a traditional paper-based game into a digital experience designed to bring people together.</p>
          <p className="mb-0">So the next time the conversation dies, the fun is just getting started.</p>
        </div>
      </section>
    </div>
  )
}
