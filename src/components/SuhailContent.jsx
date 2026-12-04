import AppIconSuhail from '../assets/Suhail/AppIconSuhail.png'
import SuhailTripDetails from '../assets/Suhail/Suhail_TripDetails.png'
import SuhailVehicleDetails from '../assets/Suhail/Suhail_VehicleDetails.png'
import SuhailTripStatus from '../assets/Suhail/Suhail_TripStatus.png'
import SuhailAppIdentity from '../assets/Suhail/Suhail_AppIdentity.png'
import SuhailGraduation from '../assets/Suhail/Suhail_Graduation.jpg'
import SuhailSilverMedal from '../assets/Suhail/Suhail_SilverMedal.jpg'
import SuhailExhibition from '../assets/Suhail/Suhail_Exhibition.jpg'
import SuhailContrastCheck from '../assets/Suhail/Suhail_ContrastCheck.png'
import SuhailSiteMapPdf from '../assets/Suhail/docs/Suhail_SiteMap.pdf'
import SuhailUserFlowPdf from '../assets/Suhail/docs/Suhail_UserFlow.pdf'
import SuhailDesignSystemPdf from '../assets/Suhail/docs/Suhail_DesignSystem.pdf'
import SuhailComponentsPdf from '../assets/Suhail/docs/Suhail_Components.pdf'
import SuhailHandoffPdf from '../assets/Suhail/docs/Suhail_Handoff_TripDetails.pdf'
import PdfEmbed from './PdfEmbed'
import { FadeBlock, ScreenReveal } from './Reveal'
import { contentTokens } from '../utils/windowContentTheme'

/** Same type scale as the Moheetik case study window (App.jsx). */
const BODY_CLS = 'text-[13.5px] leading-[1.8] tracking-[0.01em] text-gray-700'
const META_KEY_CLS = 'text-[10px] font-medium uppercase tracking-[0.09em] text-gray-400 mb-1'
const META_VAL_CLS = 'text-[13px] font-medium text-gray-900'
const H2_CLS = 'text-[24px] font-bold leading-tight tracking-tight text-gray-900 mb-4'
const SUB_CLS = 'text-[13.5px] font-semibold text-gray-900'
const IMG_CLS = 'mx-auto h-auto max-h-[560px] w-auto max-w-full object-contain drop-shadow-none'

const APP_STORE_URL = 'https://apps.apple.com/sa/app/suhail/id6775820204'

const META = [
  { label: 'Timeline', value: '03/2026 – Present' },
  { label: 'My Role', value: 'Product Designer' },
  { label: 'Project Type', value: 'iOS App (Apple Developer Academy)' },
]

const TOOLS = ['Figma', 'Miro']

const IMPACT_PHOTOS = [
  { src: SuhailGraduation, alt: 'Apple Developer Academy 2026 graduation sashes and certificates', w: 900, h: 1600 },
  { src: SuhailSilverMedal, alt: 'SAIF 2026 silver medal awarded to Suhail', w: 678, h: 936 },
  { src: SuhailExhibition, alt: 'Suhail exhibition booth at SAIF 2026', w: 900, h: 1600 },
]

function Screen({ src, alt, width, height, className = IMG_CLS }) {
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
    />
  )
}

export default function SuhailContent({ uiTheme = 'light' }) {
  const T = contentTokens(uiTheme)
  return (
    <div
      className={`pointer-events-auto h-full overflow-y-auto text-left font-sans ${T.surface} ${T.text} ${T.scrollRoot} ${T.contentProse}`}
    >
      <div className="w-full max-w-[1200px] mx-auto px-6 py-8 sm:px-8 md:px-10">

        {/* ── Identity ───────────────────────────────────────── */}
        <header className="flex items-center gap-5 pb-6 mb-8 border-b border-gray-100">
          <img
            src={AppIconSuhail}
            alt="Suhail app icon"
            className="h-16 w-16 rounded-[14px] shadow-sm"
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-[20px] font-bold tracking-tight text-gray-900">Suhail | سهيل</h1>
              <a
                href={APP_STORE_URL}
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
            <p className="mt-0.5 text-[13px] font-medium text-gray-500">Safety &amp; Navigation</p>
          </div>
        </header>

        {/* ── Overview Grid ──────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4 pb-8 mb-10 border-b border-gray-100">
          {META.map(({ label, value }) => (
            <div key={label}>
              <p className={META_KEY_CLS}>{label}</p>
              <p className={META_VAL_CLS}>{value}</p>
            </div>
          ))}
          <div>
            <p className={META_KEY_CLS}>Tools</p>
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

        {/* ── 01. The Challenge ──────────────────────────────── */}
        <section className="py-10 mx-auto max-w-[800px] text-center">
          <p className={META_KEY_CLS + ' mb-3'}>01 — The Challenge</p>
          <h2 className={H2_CLS}>
            A map can guide you through the desert.<br />
            <span className="text-gray-400">
              But when you go missing, does anyone know where to look?
            </span>
          </h2>
          <div className={`${BODY_CLS} space-y-4`}>
            <p>
              Desert trips are part of everyday life in Saudi Arabia. Yet, heading into
              remote areas often means losing cellular coverage, making it difficult to
              share your location or ask for help when something goes wrong.
            </p>
            <p>
              Our survey revealed a significant safety gap: 90% of 85 respondents said they
              enter areas with no cellular coverage, while 30% leave for their trips without
              any safety trace.
            </p>
            <p>
              The challenge extends beyond individual travelers. According to Enjad&apos;s
              Annual Report (1444 AH), the organization recorded over 27,600 distress calls.
              Among 133 missing-person cases, 30 people were found deceased, while 13 were
              never found.
            </p>
            <p>
              To understand what happens on the other side of a rescue operation, we
              interviewed a volunteer rescuer from{' '}
              <strong className="font-semibold text-gray-900">Enjad</strong>, a Saudi
              nonprofit organization specializing in desert rescue.
            </p>
            <p>
              The interview highlighted how rescue teams can begin searching without knowing
              essential details, such as the missing person&apos;s destination and vehicle.
              Even accessing the last known location can involve lengthy communication
              between families, the police, and rescue teams.
            </p>
            <p className="font-semibold text-gray-900">
              One of the biggest challenges isn&apos;t just finding the person. It&apos;s
              finding the information needed to find them.
            </p>
          </div>
        </section>

        {/* ── 02. The Solution — mockup left, text right ──────── */}
        <section className="py-10 border-t border-gray-100 grid grid-cols-1 md:grid-cols-[0.8fr_1.2fr] items-center gap-6 md:gap-[6%]">
          <div className="min-w-0">
            <div className="flex items-start justify-center gap-3">
              <ScreenReveal className="w-1/2 max-w-[260px]">
                <Screen src={SuhailVehicleDetails} alt="Vehicle Details: car model, color, 4WD and plate" width={782} height={1600} className="h-auto w-full object-contain" />
              </ScreenReveal>
              <ScreenReveal className="w-1/2 max-w-[260px]" delay={0.12}>
                <Screen src={SuhailTripDetails} alt="Trip Details: trip name, destination, time and group" width={782} height={1600} className="h-auto w-full object-contain" />
              </ScreenReveal>
            </div>
          </div>
          <div className="min-w-0">
            <p className={META_KEY_CLS + ' mb-3'}>02 — The Solution</p>
            <h2 className={H2_CLS}>
              Prepare before the journey.<br />
              <span className="text-gray-400">Be ready when it matters.</span>
            </h2>
            <div className={`${BODY_CLS} space-y-4`}>
              <p>
                Suhail helps travelers prepare for emergencies by recording essential trip
                details before heading into remote areas. Travelers can register their trip,
                add vehicle information, set an expected return time, and provide emergency
                contacts.
              </p>
              <p>
                This creates a safety record in advance, giving emergency contacts the
                information they need if something goes wrong.
              </p>
            </div>
          </div>
        </section>

        {/* ── 03. Automated Alerts — text left, mockup right ──── */}
        <section className="py-10 border-t border-gray-100 grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] items-center gap-6 md:gap-[6%]">
          <div className="min-w-0">
            <p className={META_KEY_CLS + ' mb-3'}>03 — Automated Alerts</p>
            <h2 className={H2_CLS}>Knowing when a trip becomes overdue.</h2>
            <p className={BODY_CLS}>
              Suhail triggers an emergency alert when two conditions are met: the trip has
              reached its expected return time, and the user has lost network connectivity.
              Emergency contacts are then notified with the essential trip details and the
              user&apos;s last known location, helping them take action.
            </p>
          </div>
          <div className="min-w-0">
            <ScreenReveal>
              <Screen src={SuhailTripStatus} alt="Active trip card with return time and emergency contacts, shown in Active and Overdue states" width={937} height={1600} />
            </ScreenReveal>
          </div>
        </section>

        {/* ── 04. Designing the Experience — centered, no mockup ── */}
        <section className="py-10 border-t border-gray-100">
          <div className="mx-auto min-w-0 max-w-[800px] text-center">
            <p className={META_KEY_CLS + ' mb-3'}>04 — Designing the Experience</p>
            <div className={`${BODY_CLS} space-y-4`}>
              <p className={META_KEY_CLS + ' !mt-0'}>04.1 — Product Planning</p>
              <p className={SUB_CLS}>
                Establishing the product structure before moving into UI design.
              </p>
              <p>
                As part of the team&apos;s early planning phase, we developed the app&apos;s
                information architecture and user flows to outline its core journeys, screen
                transitions, and key interactions.
              </p>
              <p>
                These flows established the foundation for the design phase, translating the
                product requirements into a structured experience.
              </p>
              <PdfEmbed uiTheme={uiTheme} src={SuhailSiteMapPdf} title="Page Hierarchy" fileName="Suhail_SiteMap.pdf" view="view=Fit" />
              <PdfEmbed uiTheme={uiTheme} src={SuhailUserFlowPdf} title="Full UI User Flow" fileName="Suhail_UserFlow.pdf" view="view=Fit" />

              <p className={META_KEY_CLS + ' !mt-8'}>04.2 — App Identity</p>
              <p className={SUB_CLS}>Turning the product concept into a visual identity.</p>
              <p>
                I developed Suhail&apos;s visual identity, translating the product&apos;s core
                idea of guidance and connectivity into a cohesive visual language. Throughout
                the process, I shared design directions with the team, gathered feedback, and
                refined details collaboratively.
              </p>
              <p>
                Inspired by Canopus, the star travelers have long used for navigation,
                Suhail&apos;s identity brings together the idea of guidance and connectivity.
              </p>
              <p>
                The central symbol combines a guiding star with a communication tower and
                signal waves, while the color palette draws inspiration from the desert
                landscape and night sky — expressed through deep navy, warm sand, and
                terracotta tones.
              </p>
              <FadeBlock className="pt-2">
                <img
                  src={SuhailAppIdentity}
                  alt="Suhail identity board: color palette (#2C2E4B, #EBE3D9, #CA7C4C, #F9F7F2), dune pattern, app icon, Arabic and English logo with the line خويك لو أنقطعت, and the star-tower logo mark"
                  className="h-auto w-full rounded-xl"
                  width={2400}
                  height={1598}
                  loading="lazy"
                  decoding="async"
                />
              </FadeBlock>

              <p className={META_KEY_CLS + ' !mt-8'}>04.3 — Design System</p>
              <p className={SUB_CLS}>Building a consistent design language across the app.</p>
              <p>
                I developed a reusable design system for Suhail, establishing a consistent
                visual foundation across the app.
              </p>
              <p className={SUB_CLS}>Design Foundations</p>
              <p>
                I established the visual foundations following Apple&apos;s Human Interface
                Guidelines (HIG), covering typography, color palette, layout, and iconography.
                I also conducted color contrast and color blindness checks to review visual
                accessibility.
              </p>
              <PdfEmbed uiTheme={uiTheme} src={SuhailDesignSystemPdf} title="Design System" fileName="Suhail_DesignSystem.pdf" />
              <figure className="mx-auto max-w-[320px] pt-2">
                <img
                  src={SuhailContrastCheck}
                  alt="Contrast check: text #2C2E4B on background #F9F7F2 scores 12.26"
                  className="h-auto w-full rounded-xl"
                  width={2220}
                  height={1572}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption className="mt-3 text-[11px] font-medium uppercase tracking-[0.09em] text-gray-400">
                  Contrast Check
                </figcaption>
              </figure>
              <p className={SUB_CLS}>Component Library</p>
              <p>
                I built reusable components tailored to Suhail&apos;s needs, covering interface
                elements, trip forms, vehicle details, emergency contacts, and history
                components.
              </p>
              <PdfEmbed uiTheme={uiTheme} src={SuhailComponentsPdf} title="Component Library" fileName="Suhail_Components.pdf" view="zoom=40" />

              <p className={META_KEY_CLS + ' !mt-8'}>04.4 — Design Handoff</p>
              <p className={SUB_CLS}>From Hi-Fi designs to development-ready specifications.</p>
              <p>
                I documented the Hi-Fi screens with annotations covering interaction behavior,
                input validation, conditional elements, and screen states to guide
                implementation.
              </p>
              <PdfEmbed uiTheme={uiTheme} src={SuhailHandoffPdf} title="Design Handoff — Trip Details" fileName="Suhail_Handoff_TripDetails.pdf" />
            </div>
          </div>
        </section>

        {/* ── 05. Impact — text, then the three recognition photos ── */}
        <section className="py-10 border-t border-gray-100">
          <div className="min-w-0 max-w-[800px]">
            <p className={META_KEY_CLS + ' mb-3'}>05 — Impact</p>
            <h2 className={H2_CLS}>From an idea to a complete iOS app.</h2>
            <div className={`${BODY_CLS} space-y-4`}>
              <p>
                Suhail evolved from an initial concept into a fully functional iOS app,
                published on the{' '}
                <a
                  href={APP_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-gray-900 underline-offset-2 hover:underline"
                >
                  App Store
                </a>
                .
              </p>
              <p>
                It was also selected as one of 40 projects to be presented at the Apple
                Developer Academy | TUWAIQ graduation ceremony.
              </p>
              <p>
                The project also received a{' '}
                <strong className="font-semibold text-gray-900">Silver Medal at SAIF 2026</strong>.
              </p>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {IMPACT_PHOTOS.map((p, i) => (
              <FadeBlock key={p.src} delay={i * 0.08} className="overflow-hidden rounded-xl aspect-[3/4]">
                <img
                  src={p.src}
                  alt={p.alt}
                  className="h-full w-full object-cover"
                  width={p.w}
                  height={p.h}
                  loading="lazy"
                  decoding="async"
                />
              </FadeBlock>
            ))}
          </div>
        </section>

      </div>
    </div>
  )
}
