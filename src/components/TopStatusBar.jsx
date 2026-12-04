import { useState, useEffect, useRef, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Moon, Sun, WifiOff } from 'lucide-react'
import PersonalLogo from './PersonalLogo'
import IcWifi from '../assets/Ic_wifi.svg'
import IcGithub from '../assets/Ic_Github.svg'
import IcLinkedin from '../assets/Ic_linkedin.svg'
import IcBehance from '../assets/Ic_Behance.svg'

const SOCIAL_LINKS = [
  { href: 'https://github.com/MayarAlquwayfili', icon: IcGithub, label: 'GitHub' },
  { href: 'https://linkedin.com/in/mayar-alquwayfili-2b8214331', icon: IcLinkedin, label: 'LinkedIn' },
  { href: 'https://www.behance.net/mayaralquway', icon: IcBehance, label: 'Behance' },
]

/* Static menu-bar chrome (no hover) */
const STATIC_CLUSTER = 'px-1.5 py-0.5 select-none'

function formatMenuBarClock(d) {
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'short' })
  const day = d.getDate()
  const month = d.toLocaleDateString('en-GB', { month: 'short' })
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${weekday} ${day} ${month} ${h}:${m}`
}

/** Narrow screens: time only, like a phone status bar. */
function formatCompactClock(d) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** Shared with the lock screen utility bar (`sizeClass` lets it match that bar's larger targets). */
export function ThemeToggle({ theme, onToggleTheme, sizeClass = 'h-6 w-6 rounded-md' }) {
  const isLight = theme === 'light'
  return (
    <button
      type="button"
      onClick={() => onToggleTheme?.()}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      data-lens="theme"
      className={`mos-menu-item relative flex ${sizeClass} shrink-0 items-center justify-center outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-mos-accent ${
        isLight ? 'hover:bg-mos-butter/40' : 'hover:bg-mos-butter/15'
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isLight ? (
          <motion.span
            key="moon"
            className="absolute flex items-center justify-center"
            initial={{ opacity: 0, rotate: -56 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, rotate: 56 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          >
            <Moon className="h-4 w-4 text-mos-ink" strokeWidth={2} aria-hidden />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            className="absolute flex items-center justify-center"
            initial={{ opacity: 0, rotate: 56 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, rotate: -56 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
          >
            <Sun className="h-4 w-4 text-mos-butter" strokeWidth={2} aria-hidden />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

export default function TopStatusBar({ theme = 'light', onToggleTheme, onOpenAbout, onLock, isOffline = false, aboutOpen = false }) {
  /* Glass lens: slides under the hovered / focused icon on the right. The left cluster (star, About)
     uses the lighter .mos-menu-glow hover instead, so About never looks permanently selected.
     Styled in index.css (.mos-lens). */
  const headerRef = useRef(null)
  const [lens, setLens] = useState({ x: 0, w: 0, on: false })
  const lensTo = useCallback((el) => {
    const header = headerRef.current
    if (!header || !el) return setLens((l) => ({ ...l, on: false }))
    const h = header.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    setLens({ x: r.left - h.left, w: r.width, on: true })
  }, [])
  const restLens = useCallback(() => lensTo(null), [lensTo])
  useEffect(() => {
    restLens()
  }, [restLens])
  const onLensOver = (e) => {
    const t = e.target.closest?.('[data-lens]')
    if (t) lensTo(t)
  }
  const [now, setNow] = useState(() => new Date())
  const isDark = theme === 'dark'

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // Glass fill, blur, edge light and divider come from .mos-menubar in src/index.css.
  const barCls = isDark ? 'text-mos-paper' : 'text-mos-ink'
  // Hover is the menu-bar lens (.mos-lens), not a fill.
  const socialHover = 'flex shrink-0 items-center justify-center rounded-md p-1 transition-all duration-150 ease-out'
  const iconInvert = isDark ? 'brightness-0 invert opacity-90' : ''

  return (
    <header
      ref={headerRef}
      role="banner"
      onPointerOver={onLensOver}
      onFocus={onLensOver}
      onPointerLeave={restLens}
      onBlur={restLens}
      className={`mos-menubar fixed inset-x-0 top-0 z-[9999] box-border flex h-[28px] min-h-[28px] max-h-[28px] flex-nowrap items-center justify-between border-b px-2 font-sans sm:px-3 ${barCls}`}
    >
      <span
        className="mos-lens"
        aria-hidden
        style={{ transform: `translateX(${lens.x}px)`, width: lens.w, opacity: lens.on ? 1 : 0 }}
      />
      {/* ── Left cluster (personal logo + About) ── */}
      <div
        className={`flex min-w-0 flex-1 flex-nowrap items-center gap-0.5 text-[13px] font-medium leading-none ${
          isDark ? 'text-mos-paper' : 'text-mos-ink'
        }`}
      >
        {/* Star = Home: returns to the lock screen */}
        <button
          type="button"
          onClick={() => onLock?.()}
          aria-label="Lock screen"
          title="Lock screen"
          className={`mos-menu-glow flex cursor-pointer items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-mos-accent ${STATIC_CLUSTER}`}
        >
          <PersonalLogo variant="mono" size={12} />
        </button>
        <button
          type="button"
          onClick={() => onOpenAbout?.()}
          aria-haspopup="dialog"
          aria-expanded={aboutOpen}
          className="mos-menu-glow relative cursor-pointer rounded-md px-1.5 py-0.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-mos-accent"
        >
          About
        </button>
      </div>

      {/* ── Right cluster ── */}
      <div className={`flex shrink-0 flex-nowrap items-center gap-0.5 ${isDark ? 'text-mos-paper' : 'text-mos-ink'}`}>
        {SOCIAL_LINKS.map(({ href, icon, label }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            data-lens={label}
            className={`mos-menu-item relative ${socialHover}`}
          >
            <img
              src={icon}
              alt={label}
              className={`block ${label === 'Behance' ? 'h-5 w-5' : 'h-4 w-4'} ${iconInvert}`}
              draggable={false}
              width={label === 'Behance' ? 20 : 16}
              height={label === 'Behance' ? 20 : 16}
              loading="lazy"
              decoding="async"
            />
          </a>
        ))}

        {/* Under 640px the divider and Wi-Fi glyph give their room to the social links */}
        <span
          className="mos-divider mx-1 h-3 w-px shrink-0 max-sm:hidden"
          aria-hidden
        />

        <span className="sr-only">{isOffline ? 'No network connection' : 'Wi-Fi'}</span>
        {isOffline ? (
          <span
            role="status"
            aria-live="polite"
            className={`flex cursor-default items-center gap-1.5 ${STATIC_CLUSTER} ${
              isDark ? 'text-mos-paper' : 'text-mos-ink'
            }`}
          >
            <WifiOff className="h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden />
            <span
              className={`whitespace-nowrap text-[12px] font-medium leading-none tracking-tight max-sm:hidden sm:text-[13px]`}
            >
              Disconnected
            </span>
          </span>
        ) : (
          <span className={`flex items-center max-sm:hidden ${STATIC_CLUSTER}`}>
            <img
              src={IcWifi}
              alt=""
              aria-hidden
              className={`h-[14px] w-[14px] block ${iconInvert}`}
              draggable={false}
              width={14}
              height={14}
              loading="lazy"
              decoding="async"
            />
          </span>
        )}

        <ThemeToggle theme={theme} onToggleTheme={onToggleTheme} />

        <time
          dateTime={now.toISOString()}
          className={`shrink-0 whitespace-nowrap text-[12px] font-medium tabular-nums leading-none tracking-tight sm:text-[13px] ${STATIC_CLUSTER} ${
            isDark ? 'text-mos-paper' : 'text-mos-ink'
          }`}
        >
          <span className="max-sm:hidden">{formatMenuBarClock(now)}</span>
          <span className="sm:hidden">{formatCompactClock(now)}</span>
        </time>
      </div>
    </header>
  )
}
