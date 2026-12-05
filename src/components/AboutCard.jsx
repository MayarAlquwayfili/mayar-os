import { useEffect, useRef, useState } from 'react'
import { useWindowDrag, useBlockTextSelection } from '../hooks/useWindowDrag'
import { MENU_BAR_PX, DOCK_SAFE_PX } from '../constants/layout'
import { contentTokens, windowChrome } from '../utils/windowContentTheme'
import PersonalLogo from './PersonalLogo'

/**
 * About — an "About This Mac"-style card opened from "About" in the menu bar.
 *
 * Not in the window manager: it can't be resized or minimised and has no Dock entry. It opens centred
 * and drags by its title bar with the same handler as every window. It sits above windows and the Dock
 * but under the menu bar. The red light or Escape closes it, and focus goes back to whatever opened it.
 */

/** System-spec rows: label → value. */
const SPECS = [
  ['Power Source', '#C0FFEE'],
  ['Focus Mode', 'Do Not Disturb'],
  ['Auto-Update', 'New skills'],
  ['Auto-Reply', 'Why not?'],
  ['Storage', 'Never cleared'],
]

export default function AboutCard({ uiTheme = 'light', onClose }) {
  const chrome = windowChrome(uiTheme)
  const T = contentTokens(uiTheme)
  const closeRef = useRef(null)
  const cardRef = useRef(null)
  /** Top-left once dragged; null keeps it centred. */
  const [position, setPosition] = useState(null)
  const { isDragging, beginDrag } = useWindowDrag({
    windowRef: cardRef,
    setPosition,
    minTop: MENU_BAR_PX,
    bottomInset: DOCK_SAFE_PX,
  })
  useBlockTextSelection(isDragging)

  useEffect(() => {
    const opener = document.activeElement
    closeRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [onClose])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 top-7 z-[8500] flex items-center justify-center p-4">
      <section
        ref={cardRef}
        role="dialog"
        aria-labelledby="about-card-name"
        data-glare
        style={
          position
            ? { position: 'fixed', left: position.x, top: position.y, maxHeight: `calc(100vh - ${MENU_BAR_PX}px)` }
            : undefined
        }
        className={`pointer-events-auto flex max-h-full w-[380px] max-w-full flex-col overflow-hidden rounded-xl font-sans ${chrome.shell}`}
      >
        <div
          data-titlebar
          className={`relative flex h-11 shrink-0 select-none items-center px-4 ${chrome.titleBar} ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab active:cursor-grabbing'
          }`}
          onMouseDown={beginDrag}
        >
          <div className="flex items-center gap-[7px]">
            <button
              ref={closeRef}
              type="button"
              aria-label="Close About"
              className="h-3 w-3 cursor-pointer rounded-full mos-light bg-mos-tomato outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-mos-accent focus-visible:ring-offset-1"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={onClose}
            />
            <span className="mos-light h-3 w-3 rounded-full bg-mos-amber" aria-hidden />
            <span className="mos-light h-3 w-3 rounded-full bg-mos-lime" aria-hidden />
          </div>
          <span className="pointer-events-none absolute inset-x-0 text-center text-[13px] font-semibold">About</span>
        </div>

        <div className={`flex min-h-0 flex-col items-center overflow-y-auto px-8 pb-7 pt-8 text-center ${chrome.body} ${T.scrollRootThin}`}>
          <PersonalLogo variant="color" size={88} />
          <h2 id="about-card-name" className={`mt-5 text-[20px] font-bold tracking-tight ${T.textStrong}`}>
            Mayar
          </h2>
          <p className={`mt-0.5 text-[13px] ${T.textMuted}`}>Product Designer · 2026</p>

          <dl className="mt-5 grid grid-cols-[1fr_1fr] gap-x-3 gap-y-1 text-[13px] leading-5">
            {SPECS.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className={`text-right ${T.textMuted}`}>{label}</dt>
                <dd className={`text-left ${T.text}`}>{value}</dd>
              </div>
            ))}
          </dl>

          {/* Signature line: semantic token --color-mos-signature (deep pink light, hot pink dark). */}
          <p className={`mt-6 text-[12px] italic ${uiTheme === 'dark' ? 'text-mos-signature-night' : 'text-mos-signature'}`}>
            Not a waste of time. I had fun doing it!
          </p>
        </div>
      </section>
    </div>
  )
}
