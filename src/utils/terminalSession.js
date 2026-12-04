/**
 * Terminal session kept across minimise (minimised windows unmount).
 * Cleared when the Terminal window is closed (traffic light or `exit`), per the spec.
 */
let session = null

export const readTerminalSession = () => session
export const saveTerminalSession = (snapshot) => {
  session = snapshot
}
export const resetTerminalSession = () => {
  session = null
}
