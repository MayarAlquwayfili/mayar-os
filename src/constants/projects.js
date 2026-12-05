import SideBFolderIcon from '../assets/pixel/SideBFolder.svg'
import BrwchaFolderIcon from '../assets/pixel/BrwchaFolder.svg'
import PdfFloderIcon from '../assets/pixel/PdfFloder.svg'
import { deskXYFromFraction } from '../utils/deskLayout'


// ─── Tool stacks ──────────────────────────────────────────────────────────────

export const MOHEETIK_TOOLS = ['SwiftUI', 'CoreML', 'ARKit', 'Figma', 'Miro', 'Cursor (AI)']

export const RECLAB_TOOLS = ['Figma', 'SwiftUI', 'SwiftData', 'UIKit', 'ImageIO', 'Cursor (AI)']

export const QAFFATEK_TOOLS = ['Figma', 'SwiftUI', 'SwiftData', 'UIKit', 'ImageIO', 'Cursor']

// ─── Side B archive albums (add `src` when assets are ready; omit for gray placeholders) ─

export const moheetik_b_images = [
  { id: 'mk-1', caption: 'Draft 01', placeholder: 'Moheetik Sketch 1' },
  { id: 'mk-2', caption: 'Sketch', placeholder: 'Moheetik Sketch 2' },
  { id: 'mk-3', caption: 'Reference', placeholder: 'Moheetik Reference A' },
  { id: 'mk-4', caption: 'Draft 02', placeholder: 'Moheetik Wire 1' },
  { id: 'mk-5', caption: 'Notes', placeholder: 'Moheetik Process Notes' },
  { id: 'mk-6', caption: 'Exploration', placeholder: 'Moheetik Exploration 1' },
]

export const qaffatek_b_images = [
  { id: 'qf-1', caption: 'Draft 01', placeholder: 'Qaffatek Sketch 1' },
  { id: 'qf-2', caption: 'Sketch', placeholder: 'Qaffatek UI Draft' },
  { id: 'qf-3', caption: 'Reference', placeholder: 'Qaffatek Reference' },
  { id: 'qf-4', caption: 'Iteration', placeholder: 'Qaffatek Iteration 2' },
  { id: 'qf-5', caption: 'Detail', placeholder: 'Qaffatek Detail Pass' },
]

export const reclab_b_images = [
  { id: 'rc-1', caption: 'Draft 01', placeholder: 'RECLAB Lab Flow 1' },
  { id: 'rc-2', caption: 'Sketch', placeholder: 'RECLAB Sketch A' },
  { id: 'rc-3', caption: 'Reference', placeholder: 'RECLAB Reference' },
  { id: 'rc-4', caption: 'Prototype', placeholder: 'RECLAB Prototype Shot' },
  { id: 'rc-5', caption: 'Behind scenes', placeholder: 'RECLAB BTS 1' },
]

export const brewcha_b_images = [
  { id: 'br-1', caption: 'Draft 01', placeholder: 'BrewCha Moodboard 1' },
  { id: 'br-2', caption: 'Sketch', placeholder: 'BrewCha Workshop Sketch' },
  { id: 'br-3', caption: 'Reference', placeholder: 'BrewCha Reference' },
  { id: 'br-4', caption: 'Sticker', placeholder: 'BrewCha Sticker Concept' },
  { id: 'br-5', caption: 'Layout', placeholder: 'BrewCha Layout Draft' },
  { id: 'br-6', caption: 'Photo', placeholder: 'BrewCha Photo Placeholder' },
]

/** Album grid per Side B project folder key (matches SideBFolderContent `id`). */
export const SIDE_B_ALBUM_IMAGES = {
  moheetik: moheetik_b_images,
  qaffatek: qaffatek_b_images,
  reclab: reclab_b_images,
  brewcha: brewcha_b_images,
}

// ─── Organic desktop placement (percent → safe rect below menu / above dock) ─

/** Menu bar height: the desk area (which default spots are fractions of) starts below it. */
const MENU_BAR_PX = 28

/**
 * Default desk layout (free desktop, 1368px and wider), as fractions of the desk area — the visitor's
 * own drags (utils/deskLayout) take over from these. Mayar's arrangement: Locked In! top-left, the
 * folders across the left half, the name logo in the middle, the shared folders to the right and
 * See Ya Tomorrow! low on the right. Same units as saved drags, so the layout scales with the screen.
 */
export const DEFAULT_DESK_LAYOUT = {
  'sticker-locked-in': { fx: 0.0487, fy: 0.0886 },
  brewcha: { fx: 0.059, fy: 0.4235 },
  'side-b': { fx: 0.2095, fy: 0.2749 },
  cv: { fx: 0.4132, fy: 0.139 },
  identity: { fx: 0.4253, fy: 0.3063 },
  v60: { fx: 0.6765, fy: 0.4278 },
  notion: { fx: 0.7685, fy: 0.1968 },
  figma: { fx: 0.8501, fy: 0.3615 },
  'sticker-see-ya': { fx: 0.7671, fy: 0.6834 },
  status: { fx: 0.045, fy: 0.66 },
}

/** Default spot of one desk item, in px, for a `vw` × `vh` window. */
export function defaultDeskXY(id, vw, vh) {
  const { fx, fy } = DEFAULT_DESK_LAYOUT[id]
  return deskXYFromFraction(id, fx, fy, vw, vh - MENU_BAR_PX)
}

/** Project folders' default spots. */
export function getOrganicDesktopFolderPositions(vw, vh) {
  return {
    'side-b': defaultDeskXY('side-b', vw, vh),
    cv: defaultDeskXY('cv', vw, vh),
    brewcha: defaultDeskXY('brewcha', vw, vh),
  }
}

/** Name logo and shared folders' default spots. */
export function getOrganicAdminLayout(vw, vh) {
  return {
    identitySticker: defaultDeskXY('identity', vw, vh),
    notion: defaultDeskXY('notion', vw, vh),
    figma: defaultDeskXY('figma', vw, vh),
    v60: defaultDeskXY('v60', vw, vh),
  }
}

// ─── Desktop folder definitions (fallback x/y ≈ 1200×800 viewport; live positions from getOrganicDesktopFolderPositions)

export const DESKTOP_FOLDERS = [
  {
    id: 'side-b',
    title: 'Side B',
    windowTitle: 'Side B',
    icon: SideBFolderIcon,
    cursorTipLabel: 'behind the screen',
    x: 652,
    y: 99,
  },
  {
    id: 'brewcha',
    title: 'Brewcha',
    windowTitle: 'Brewcha',
    icon: BrwchaFolderIcon,
    cursorTipLabel: 'Matcha & V60 Workshop',
    x: 107,
    y: 296,
  },
  {
    id: 'cv',
    title: 'Mayar_Alquwayfili_CV.pdf',
    windowTitle: 'Preview — Mayar_Alquwayfili_CV.pdf',
    icon: PdfFloderIcon,
    cursorTipLabel: 'PNU x ADA',
    x: 331,
    y: 176,
  },
]
