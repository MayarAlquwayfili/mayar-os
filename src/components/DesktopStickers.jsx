import DraggableDesktopItem from './DraggableDesktopItem'
import { STICKERS } from '../constants/stickers'

/**
 * Mayar's stickers: decoration on the wallpaper, under the desk items. They open nothing and are
 * hidden from screen readers. On the free desktop they drag like the folders and remember where
 * they were left; on phones and tablets they have their own page in the pager.
 * Sizes and the page composition: .mos-sticker* in src/index.css. They look the same in Light and Dark.
 */
function Sticker({ sticker, className }) {
  return (
    <img
      src={sticker.src}
      alt=""
      width={sticker.w}
      height={sticker.h}
      draggable={false}
      decoding="async"
      className={`mos-sticker ${className}`}
    />
  )
}

/** Free-placement desktop (1368px and wider): draggable stickers around the desk items. */
export function DesktopStickers({ positions, onPositionChange }) {
  return STICKERS.map((s) => (
    <DraggableDesktopItem
      key={s.id}
      initialX={positions[s.id].x}
      initialY={positions[s.id].y}
      onPositionChange={(pos) => onPositionChange(s.id, pos)}
      className="z-0 cursor-grab active:cursor-grabbing"
      draggingClassName="cursor-grabbing"
    >
      <div aria-hidden>
        <Sticker sticker={s} className={`mos-sticker-desk mos-sticker--${s.key}`} />
      </div>
    </DraggableDesktopItem>
  ))
}

/** Flow desktop (phones, tablets): the stickers' own page in the pager. */
export function StickerPage() {
  return (
    <div aria-hidden className="mos-sticker-page pointer-events-none select-none">
      {STICKERS.map((s) => (
        <Sticker key={s.key} sticker={s} className={`mos-sticker--${s.key}`} />
      ))}
    </div>
  )
}
