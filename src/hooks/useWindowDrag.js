import { useEffect, useRef, useState } from 'react'

/**
 * Title-bar dragging shared by every window-like surface (MacWindow, About).
 *
 * `windowRef` is the moving element; `setPosition` receives its new top-left `{ x, y }`, clamped so it
 * stays below the menu bar (`minTop`) and above the Dock (`bottomInset`). Moves are batched to one per
 * animation frame. Call `beginDrag(e)` from the title bar's mousedown.
 */
export function useWindowDrag({ windowRef, setPosition, minTop = 0, bottomInset = 0 }) {
  const [isDragging, setIsDragging] = useState(false)
  const offsetRef = useRef({ x: 0, y: 0 })
  const rafRef = useRef(0)
  const pendingRef = useRef(null)

  useEffect(() => {
    if (!isDragging) return
    const flush = () => {
      rafRef.current = 0
      const e = pendingRef.current
      pendingRef.current = null
      const el = windowRef.current
      if (!e || !el) return
      const maxX = Math.max(0, window.innerWidth - el.offsetWidth)
      const maxY = Math.max(minTop, window.innerHeight - el.offsetHeight - bottomInset)
      setPosition({
        x: Math.max(0, Math.min(e.clientX - offsetRef.current.x, maxX)),
        y: Math.max(minTop, Math.min(e.clientY - offsetRef.current.y, maxY)),
      })
    }
    const cancelFrame = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
    const onMouseMove = (e) => {
      pendingRef.current = e
      if (!rafRef.current) rafRef.current = requestAnimationFrame(flush)
    }
    const onMouseUp = () => {
      cancelFrame()
      flush()
      setIsDragging(false)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      cancelFrame()
      pendingRef.current = null
    }
  }, [isDragging, windowRef, setPosition, minTop, bottomInset])

  /** Start a drag from a left-button mousedown; returns false when it didn't start. */
  const beginDrag = (e) => {
    const el = windowRef.current
    if (!el || e.button !== 0) return false
    const rect = el.getBoundingClientRect()
    e.preventDefault()
    e.stopPropagation()
    offsetRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    setIsDragging(true)
    return true
  }

  return { isDragging, beginDrag }
}

/** While `active`, block text selection: the pointer sweeps across content during a drag or resize. */
export function useBlockTextSelection(active) {
  useEffect(() => {
    if (!active) return
    const body = document.body
    const prev = body.style.userSelect
    const prevWebkit = body.style.webkitUserSelect
    body.style.userSelect = 'none'
    body.style.webkitUserSelect = 'none'
    window.getSelection()?.removeAllRanges()
    return () => {
      body.style.userSelect = prev
      body.style.webkitUserSelect = prevWebkit
    }
  }, [active])
}
