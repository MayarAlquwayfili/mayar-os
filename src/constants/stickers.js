import lockedInSticker from '../assets/stickers/LockedIn.png'
import seeYaSticker from '../assets/stickers/SeeYu.png'
import { defaultDeskXY } from './projects'

/** Mayar's stickers (see components/DesktopStickers.jsx). */
export const STICKERS = [
  { id: 'sticker-locked-in', key: 'locked-in', src: lockedInSticker, w: 1076, h: 1200 },
  { id: 'sticker-see-ya', key: 'see-ya', src: seeYaSticker, w: 1200, h: 590 },
]

/** Stickers' default spots on the free desktop (see DEFAULT_DESK_LAYOUT in constants/projects.js). */
export function getDefaultStickerLayout(vw, vh) {
  return Object.fromEntries(STICKERS.map((s) => [s.id, defaultDeskXY(s.id, vw, vh)]))
}
