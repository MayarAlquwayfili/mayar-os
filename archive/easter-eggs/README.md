# Mayar OS — Easter Egg system (archived)

Archived on 3 Dec 2026, when the live portfolio was cut back to a single Easter Egg (COFFEE).
Nothing here is imported by the app, built or linted. It's kept so the ideas and code can be reused.

## What's in this folder

| Path | What it is |
| --- | --- |
| `snapshot/src/…` | Every file the Easter Egg work added or changed, exactly as it was at archive time, in the app's `src/` layout. |
| `tracked-files.patch` | `git diff` of the files that already existed in Git (App, Dock, TopStatusBar, …) against the base commit. |
| `BASE_COMMIT` | The commit the snapshot and patch sit on top of. |

None of this work was ever committed: the snapshot is the only copy of it.

### Restoring

- **Whole system as it was:** check out `BASE_COMMIT`, then copy `snapshot/src` over `src`. Or apply `tracked-files.patch` and copy only the new files.
- **One idea in a new project:** each piece below lists its files. The stores (`keyring`, `network`, `flip`) are small and self-contained. The components import them by relative path.

## The system

Six keys, each earned by solving a puzzle. Typed on the lock screen, a key was also a password that always let the visitor in. A Key Collection in the menu bar tracked progress towards a planned Finish Line / Master Key, which was never built. Visitors could always enter (empty Enter or Skip), and no puzzle ever blocked access.

### Keys

| Key | Where | How it's solved | Files |
| --- | --- | --- | --- |
| COFFEE | Lock screen clock | Clicking the clock cycles 24h → 12h → time as a hex colour → `#C0FFEE`. **Still live**, see below. | `LockScreen.jsx` |
| WATERMELON | Lock screen | A watermelon button in the utility bar ("A slice of summer.") puts `water` in the field's placeholder. The answer is watermelon. | `LockScreen.jsx` (`WatermelonButton`), `keyIcons.jsx` |
| SPARKLE | Lock screen | A sticky-note corner peeks from behind the avatar. Pulling it out shows a to-do list with three items crossed out and "add more ✦". Hovering the ✦ writes "sparkle". | `LockScreen.jsx` (`StickyNote`, `StarReveal`) |
| MAYAR | Wi-Fi menu (lock screen and menu bar) | A real-looking network list with decoys. "Mayar's iPhone" is a locked hotspot; the password is mayar. | `NetworkMenu.jsx`, `utils/network.js` |
| GOTCHA | Desktop | Catch Me If You Can: a ball appears 25–45s into a visit, once the visitor is active. It peeks from behind an open window (or pops out from under the Dock), then plays: it notices the pointer, flees, teases, naps. Catching it says "OKAY OKAY, YOU GOT ME!" / "gotcha." | `CatchMeBall.jsx` |
| B-SIDE | Desktop, Side B folder | The Side B gallery opens upside down with an upright footer ("Every record has two sides.", "Turn it over"). Turned over, a sleeve asks "This side is called ____". The answer is B-SIDE. Restoring the flipped desktop also counts as turning it over. | `SideBFolderContent.jsx`, `utils/flip.js` |

### Supporting pieces

- **Upside Down (Phase 4):** after GOTCHA is caught, the whole desktop (menu bar, icons, windows, Dock) turns 180°. The message is "Side A's over. Flipping the record…". An upright rotate button sits bottom-right with the hint "Every OS has a fix for this. Press Esc or rotate it back.", and Escape restores.
  - **Behaviour:** it plays once per visitor. It never plays mid-press, mid-drag, while typing, or during the shared-folders sequence. A flip left pending by an earlier visit waits for a calm moment. Reduced motion crossfades instead of turning.
  - **Files:** `FlipControls.jsx` and `utils/flip.js` (store plus screen-to-desktop coordinate mapping).
  - **App wiring** (in `tracked-files.patch`): the `data-flip-root` wrapper, and the mapped coordinates for window drag and resize, folder and sticker drag, and in-window scroll effects (App, `DraggableDesktopItem.jsx`, `QaffatekContent.jsx`).
- **Key Collection:** the menu-bar counter and popover (six tiles, a detail line, Finish Line slot). Files: `KeyCollection.jsx`, `keyIcons.jsx`.
- **Keyring:** shared live store of earned keys (`utils/keyring.js`), saved as `mayar-os:keyring` = `{ v, keys, updatedAt }`.
- **Hints:** a progressive hint ladder (idle-timed, three levels) with contextual wrong-answer clues. All the copy is in `utils/eggHints.js`, and the timing in `hooks/useHintLadder.js`.
- **One desktop hint at a time:** `utils/desktopHints.js` shows one hint at a time, by priority: Flip, then Side B, then Ball.
- **Featured puzzle rotation:** `utils/featured.js` features one lock-screen puzzle per visit (WATERMELON and SPARKLE take turns).
- **Dev toolbar** (development only, stripped from production builds):
  - `EasterEggDevToolbar.jsx` tests any egg in isolation, simulates visit 1 or 2, and offers Reset and "New visitor";
  - `utils/devEggs.js` bridges desktop egg tests;
  - `utils/devSandbox.js` keeps test changes in memory so real saved progress is never touched;
  - `utils/devVisitor.js` holds the "New visitor" wipe.

### Saved state (localStorage unless noted)

`mayar-os:keyring`, `mayar-os:network`, `mayar-os:flip` (`{ pending, seen, turned }`), `mayar-os:featured-last`, and in sessionStorage `mayar-os:featured`.
The live app still reads `mayar-os:keyring`, but only to remember COFFEE. It leaves any other saved keys untouched, so an earlier visitor's progress is still there if the system comes back.

### Status at archive time

- **Phases 1–3:** done and approved.
- **Phase 4 (Upside Down and B-SIDE):** implemented, and lint and build passed. Browser-verified: the flipped layout (drag, resize, stacking, tooltip), flip timing and guards, Escape and the rotate button, the B-SIDE turn and sleeve, Key Collection progress, and both dev tests.
- **Not verified:** the reduced-motion crossfades and in-window scroll effects while flipped.
- **Never built:** the Finish Line / Master Key.
