/** Desktop chrome geometry shared by windows and window-like surfaces. */

/** Menu bar height; windows never move above it. */
export const MENU_BAR_PX = 28
/** Dock: bottom-4 (16px) + py-2 (16px) + icon (54px) + dot gap + dot = ~96px clearance. */
export const DOCK_SAFE_PX = 96

/** Below this width the desktop items flow into a responsive grid instead of free placement
 *  (includes iPad Pro 12.9" landscape, ~1366px). At and above it the desktop is unchanged. */
export const FLOW_LAYOUT_MAX_WIDTH_PX = 1367
/** Windows become sheets on narrow screens (below this) and on touch screens in flow layout. */
export const SHEET_WINDOW_MAX_WIDTH_PX = 767
