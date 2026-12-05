import { motion } from 'framer-motion'
import LogoLight from '../assets/logo/logo-name-light.webp'
import LogoDark from '../assets/logo/logo-name-dark.webp'
import AdminFolderCursorTip from './AdminFolderCursorTip'

/** Source artwork size (~/Downloads/Logo.png); the baked images keep its proportions. */
export const LOGO_W = 17603
export const LOGO_H = 19250

/**
 * Mayar's name logo: a flat sticker on the desktop, no glass. Light and Dark show the same artwork in
 * colours that sit with each theme (see .mos-logo-art in src/index.css); both images are in the page so
 * the switch is instant and fades with the rest of the theme.
 */
export default function IdentityNameSticker({ uiTheme = 'light' }) {
  return (
    <AdminFolderCursorTip label="Mayar ID" uiTheme={uiTheme} wrapperClassName="inline-block w-fit cursor-none select-none">
      <motion.div
        className="mos-logo relative w-[min(270px,60vw)] select-none"
        style={{ aspectRatio: `${LOGO_W} / ${LOGO_H}` }}
        whileHover={{ y: -4 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      >
        <div aria-hidden className="mos-logo-art">
          <img src={LogoLight} alt="" draggable={false} decoding="async" className="mos-logo-light" />
          <img src={LogoDark} alt="" draggable={false} decoding="async" className="mos-logo-dark" />
        </div>
      </motion.div>
    </AdminFolderCursorTip>
  )
}
