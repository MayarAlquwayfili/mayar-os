import { AnimatePresence, motion } from 'framer-motion'
import AppIconMoheetik from '../assets/Moheetik/AppIconMoheetik.svg'
import AppIconQaffatek from '../assets/AppIconQaffatek.svg'
import AppIconRECLAB from '../assets/RECLAB/AppIconRECLAB.svg'
import AppIconSuhail from '../assets/Suhail/AppIconSuhail.png'
import TerminalIcon from '../assets/pixel/AppIconTerminalGolden.png'
import ManualFolderIconLight from '../assets/pixel/ManuaFloder.svg'
import ManualFolderIconDark from '../assets/pixel/ManuaFloderDark.svg'
import { accentTokens } from '../utils/windowContentTheme'
import { useGlare } from '../hooks/useGlare'

/**
 * Terminal dock icon — solid golden #FDBD08 tile with a black, centred ">_", one icon for both themes
 * (pink stays reserved for interactive accents). Built from Mayar's artwork (src/assets/AppIconTerminal.png):
 * same canvas, corners and glyph. Other variants in src/assets/pixel/: AppIconTerminalPink / AppIconTerminalBlack,
 * and the earlier themed pair AppIconTerminal (light) + AppIconTerminalDark (dark, set via `iconDark`).
 */
const DOCK_APPS = [
  { id: 'Suhail', label: 'Suhail', icon: AppIconSuhail, iconFit: 'cover' },
  { id: 'Moheetik', label: 'Moheetik', icon: AppIconMoheetik, iconFit: 'cover' },
  { id: 'Qaffatek', label: 'Qaffatek', icon: AppIconQaffatek, iconFit: 'cover' },
  { id: 'RECLAB', label: 'RECLAB', icon: AppIconRECLAB, iconFit: 'cover' },
  { id: 'Terminal', label: 'Terminal', icon: TerminalIcon, iconFit: 'cover', pinned: false },
  {
    id: 'How to Work with Me',
    label: 'Manual',
    icon: ManualFolderIconLight,
    iconFit: 'contain',
  },
]

/** Pinned apps sit left of the divider; unpinned ones (Terminal) sit right of it. */
const DOCK_CORE_APPS = DOCK_APPS.filter((a) => a.id !== 'How to Work with Me' && a.icon && a.pinned !== false)
const DOCK_UNPINNED_APPS = DOCK_APPS.filter((a) => a.icon && a.pinned === false)
const DOCK_MANUAL_APP = DOCK_APPS.find((a) => a.id === 'How to Work with Me')

function isWindowOpenOnDesktop(openWindows, id) {
  const w = openWindows.find((o) => o.id === id)
  return Boolean(w && !w.minimized)
}

function DockTile({
  id,
  label,
  icon,
  iconDark,
  openWindows,
  onOpen,
  iconFit = 'cover',
  uiTheme = 'light',
}) {
  const A = accentTokens(uiTheme)
  const resolvedIcon =
    id === 'How to Work with Me'
      ? uiTheme === 'dark'
        ? ManualFolderIconDark
        : ManualFolderIconLight
      : uiTheme === 'dark' && iconDark
        ? iconDark
        : icon

  return (
    <div className="group relative flex flex-col items-center">
      <div className="pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 select-none opacity-0 transition-opacity duration-150 group-hover:opacity-100">
        <div
          className="mos-tooltip mos-pixel-type relative whitespace-nowrap rounded-lg px-3 py-1 text-[11px] font-medium"
        >
          {label}
          <span
            className="mos-tooltip-arrow absolute -bottom-[5px] left-1/2 h-0 w-0 -translate-x-1/2"
            style={{
              borderLeft: '5px solid transparent',
              borderRight: '5px solid transparent',
              borderTop: '5px solid', // colour: .mos-tooltip-arrow in src/index.css
            }}
          />
        </div>
      </div>

      <button
        type="button"
        aria-label={`Open ${label}`}
        className="mos-tile relative h-[var(--mos-dock-tile)] w-[var(--mos-dock-tile)] rounded-[var(--mos-dock-radius)] transition-[transform] duration-500 hover:-translate-y-2 hover:scale-[1.3] focus:outline-none active:scale-100"
        style={{ transitionTimingFunction: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)' }}
        onClick={() => onOpen?.(id)}
      >
        <img
          src={resolvedIcon}
          alt={label}
          draggable={false}
          className={`h-full w-full rounded-[var(--mos-dock-radius)] ${iconFit === 'contain' ? 'object-contain' : 'object-cover'}`}
          width={54}
          height={54}
          loading="lazy"
          decoding="async"
        />
      </button>

      <span
        className={`mt-1.5 h-1 w-1 rounded-full transition-all duration-500 group-hover:scale-125 ${
          isWindowOpenOnDesktop(openWindows, id) ? `${A.pulseDot} opacity-100` : 'opacity-0'
        }`}
        style={{ transitionTimingFunction: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)' }}
      />
    </div>
  )
}

const manualEnter = { opacity: 0, scale: 0.72, y: 18 }
const manualAnim = { opacity: 1, scale: 1, y: 0 }
const manualExit = { opacity: 0, scale: 0.72, y: 14 }

export default function Dock({
  openWindows = [],
  onOpen,
  supplementalApps = [],
  uiTheme = 'light',
  manualUnlocked = false,
}) {
  useGlare(true)
  const trailingApps = [...DOCK_UNPINNED_APPS, ...supplementalApps]
  return (
    <div
      data-glare
      className="mos-glass mos-glare mos-dock fixed bottom-[var(--mos-dock-bottom)] left-1/2 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-nowrap items-end justify-center gap-[var(--mos-dock-gap)] rounded-[22px] px-[var(--mos-dock-gap)] py-2"
      style={{ zIndex: 5000 }}
      onClick={(e) => e.stopPropagation()}
    >
      {DOCK_CORE_APPS.map((app) => (
        <motion.div key={app.id} layout="position" transition={{ type: 'spring', stiffness: 420, damping: 30 }}>
          <DockTile
            {...app}
            openWindows={openWindows}
            onOpen={onOpen}
            iconFit={app.iconFit ?? 'cover'}
            uiTheme={uiTheme}
          />
        </motion.div>
      ))}

      <AnimatePresence mode="popLayout" initial={false}>
        {manualUnlocked && DOCK_MANUAL_APP ? (
          <motion.div
            key="dock-manual"
            layout="position"
            initial={manualEnter}
            animate={manualAnim}
            exit={manualExit}
            transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.65 }}
          >
            <DockTile
              {...DOCK_MANUAL_APP}
              openWindows={openWindows}
              onOpen={onOpen}
              iconFit={DOCK_MANUAL_APP.iconFit ?? 'contain'}
              uiTheme={uiTheme}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Divider between pinned and unpinned apps: centred on the icon row, only while that group has apps. */}
      <AnimatePresence initial={false}>
        {trailingApps.length > 0 ? (
          <motion.div
            key="dock-divider"
            layout="position"
            initial={{ opacity: 0, scaleY: 0.4 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0.4 }}
            transition={{ duration: 0.2 }}
            className="mos-divider mt-[calc(var(--mos-dock-tile)/6)] h-[calc(var(--mos-dock-tile)*2/3)] w-px shrink-0 self-start rounded-full"
            role="separator"
            aria-orientation="vertical"
          />
        ) : null}
      </AnimatePresence>

      {trailingApps.map((app) => (
        <motion.div key={app.id} layout="position" transition={{ type: 'spring', stiffness: 420, damping: 30 }}>
          <DockTile
            {...app}
            openWindows={openWindows}
            onOpen={onOpen}
            iconFit={app.iconFit ?? 'contain'}
            uiTheme={uiTheme}
          />
        </motion.div>
      ))}
    </div>
  )
}
