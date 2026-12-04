import { motion } from 'framer-motion'
import FullNameLogo from '../assets/logo/logo-fullname.png'
import AdminFolderCursorTip from './AdminFolderCursorTip'

// Intrinsic size of the supplied full-name logo: rendered at this ratio, never stretched.
const LOGO_W = 2248
const LOGO_H = 2441

/**
 * Desk name mark: Mayar's full-name logo in its original colours, finished with the Dock's glass.
 *
 * The logo's own silhouette (its alpha) cuts every glass layer, so they sit exactly on the artwork:
 *   1. soft shadow beneath
 *   2. the logo itself, as supplied
 *   3. glass sheen: a soft top light over the colour (.mos-logo-sheen)
 *   4. cursor glare: the Dock's --mx/--my light, clipped to the letters ([data-glare])
 *   5. edge light: top-left highlight, bottom-right shade and a hairline rim traced from the
 *      silhouette by the #mos-logo-edge filter, lit by the theme's --mos-hl like the glass edge stack
 *
 * The parent wraps this for drag + clean click to start the admin / workspace flow; the "Mayar ID"
 * cursor tip and hover lift are kept from the old name tag.
 */
export default function IdentityNameSticker({ uiTheme = 'light' }) {
  return (
    <AdminFolderCursorTip
      label="Mayar ID"
      uiTheme={uiTheme}
      wrapperClassName="inline-block w-fit cursor-none select-none"
    >
      <motion.div
        data-glare
        className="mos-logo relative w-[min(270px,60vw)] select-none"
        style={{ aspectRatio: `${LOGO_W} / ${LOGO_H}`, '--logo': `url(${FullNameLogo})` }}
        whileHover={{ y: -4 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      >
        <span aria-hidden className="mos-logo-layer mos-logo-shadow" />
        <img
          src={FullNameLogo}
          alt=""
          draggable={false}
          className="absolute inset-0 block h-full w-full"
          width={LOGO_W}
          height={LOGO_H}
          decoding="async"
        />
        <span aria-hidden className="mos-logo-layer mos-logo-sheen" />
        <span aria-hidden className="mos-logo-layer mos-logo-glare" />
        <img
          src={FullNameLogo}
          alt=""
          aria-hidden
          draggable={false}
          className="mos-logo-edge absolute inset-0 block h-full w-full"
          width={LOGO_W}
          height={LOGO_H}
          decoding="async"
        />
        <svg aria-hidden width="0" height="0" className="absolute">
          <filter id="mos-logo-edge" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
            {/* Top-left highlight: the silhouette minus itself shifted down-right */}
            <feOffset in="SourceAlpha" dx="1.6" dy="2.4" result="dr" />
            <feComposite in="SourceAlpha" in2="dr" operator="out" result="tlBand" />
            <feGaussianBlur in="tlBand" stdDeviation="0.35" result="tlSoft" />
            <feFlood className="mos-logo-flood-hl" result="hl" />
            <feComposite in="hl" in2="tlSoft" operator="in" result="tl" />
            {/* Bottom-right shade: the silhouette minus itself shifted up-left */}
            <feOffset in="SourceAlpha" dx="-1.2" dy="-1.8" result="ul" />
            <feComposite in="SourceAlpha" in2="ul" operator="out" result="brBand" />
            <feGaussianBlur in="brBand" stdDeviation="0.5" result="brSoft" />
            <feFlood className="mos-logo-flood-shade" result="shade" />
            <feComposite in="shade" in2="brSoft" operator="in" result="br" />
            {/* Hairline rim all round */}
            <feMorphology in="SourceAlpha" operator="erode" radius="0.75" result="inner" />
            <feComposite in="SourceAlpha" in2="inner" operator="out" result="rimBand" />
            <feFlood className="mos-logo-flood-rim" result="rimc" />
            <feComposite in="rimc" in2="rimBand" operator="in" result="rim" />
            <feMerge>
              <feMergeNode in="rim" />
              <feMergeNode in="br" />
              <feMergeNode in="tl" />
            </feMerge>
          </filter>
        </svg>
      </motion.div>
    </AdminFolderCursorTip>
  )
}
