# Digital Payments Research — archived

Removed from the live portfolio on 3 Dec 2026. The project's content stays archived in Notion; this folder keeps
the implementation so it can be brought back or reused. Nothing here is imported, built or linted.

**The project:** "The Rise of Digital Payments and Their Impact on Korean SMEs", an economics research case
study (Multiple Linear Regression, Tableau, market analysis) with three figures.

## Contents

| Path | What it is |
| --- | --- |
| `snapshot/src/components/CashResearchContent.jsx` | The case study window content. |
| `snapshot/src/assets/Cash/` | Its figures: `Figure1.webp`, `Table1.webp`, `Figure3.webp`. |
| `snapshot/src/assets/PayFolder.svg` | Its desktop folder icon. |
| `snapshot/src/App.jsx`, `constants/projects.js`, `components/Reveal.jsx`, `components/CreativeLabFolderContent.jsx` | Those four files exactly as they were just before the removal. |
| `removal.patch` | The removal: the snapshot versions of those four files → the cleaned-up versions. |
| `BASE_COMMIT` | The Git commit the work sat on. The component, figures and icon are also in Git history there. |

## How it was wired in (all removed)

- **Desktop folder:** "Digital Payments Research", tooltip "Economics Research", the PayFolder icon. It was an entry in `DESKTOP_FOLDERS`, placed at 16% / 69% by `getOrganicDesktopFolderPositions`.
- **Creative Lab listing:** an entry in `LAB_FOLDER_CONTENTS` ("Research Project", generic folder icon).
- **Window:** title id `cash-obsolete-research`, preset `{ w: 1080, h: 800, centered: true }`, which rendered `CashResearchContent` in `MacWindow`.
- **Two comments** named the project: `Reveal.jsx`, which still exists because Suhail uses it, and `CreativeLabFolderContent.jsx`.

## Restoring

1. Copy the snapshot's component and assets back into `src/` (`CashResearchContent.jsx`, `assets/Cash/`, `assets/PayFolder.svg`).
2. From the project root, run `patch -R -p1 < archive/digital-payments-research/removal.patch` to put back the folder, Lab entry, window, sizing and comments. If those files have changed since, apply the hunks by hand. They are small, and the snapshot copies show the full context.

**Creative Lab was removed later.** The Lab window, its `CreativeLabFolderContent.jsx` and `LAB_FOLDER_CONTENTS` no longer exist, so the hunks for them in `removal.patch` won't apply. Skip those hunks; they only restored the Lab listing.

Not part of this archive:
- **Side B's `Pay_B_01.jpg`:** it belongs to the Side B gallery and was never removed.
- **The CV:** the CV entry was dropped separately, because the latest CV no longer lists the research.
