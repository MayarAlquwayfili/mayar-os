/**
 * The visitor's answer to the shared folders invitation, kept in localStorage across visits:
 *   'accepted'  Notion, Coffee and Figma are on the desktop from then on.
 *   'dismissed' "Not now": the invitation never opens on its own again.
 *   null        not answered yet.
 * Storage failures fall back to "not answered" silently.
 */

const SHARED_FOLDERS_KEY = 'mayar-os:shared-folders'

export function readSharedFolders() {
  try {
    const v = window.localStorage.getItem(SHARED_FOLDERS_KEY)
    return v === 'accepted' || v === 'dismissed' ? v : null
  } catch {
    return null
  }
}

export function saveSharedFolders(answer) {
  try {
    window.localStorage.setItem(SHARED_FOLDERS_KEY, answer)
  } catch {
    /* storage unavailable — the answer lasts for this visit only */
  }
}
