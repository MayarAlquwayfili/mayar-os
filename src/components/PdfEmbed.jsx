import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, FileText, Maximize2, X } from 'lucide-react'
import { contentTokens } from '../utils/windowContentTheme'

/**
 * Compact document card for an original PDF.
 * - Expand: opens the unchanged PDF in a large modal using the browser's built-in viewer
 *   (page navigation + zoom where supported).
 * - Download: serves the original file under its original name.
 * - Touch screens: phone browsers show only the first page of a PDF in a frame (or none), so
 *   Expand opens the original in the device's own PDF viewer instead of the modal.
 */
export default function PdfEmbed({
  src,
  title,
  fileName,
  /** Initial viewer state as a PDF open parameter, e.g. 'view=FitH', 'view=Fit', 'zoom=40'. */
  view = 'view=FitH',
  uiTheme = 'light',
  className = 'pt-2',
}) {
  const T = contentTokens(uiTheme)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  /** The Preview button, focused again when the preview closes. */
  const openerRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    // The preview is modal: the app behind it (#root; the preview is portalled to <body>) takes no
    // focus or clicks while it is open, and focus returns to the Preview button afterwards.
    const opener = openerRef.current
    const root = document.getElementById('root')
    if (root) root.inert = true
    return () => {
      window.removeEventListener('keydown', onKey)
      if (root) root.inert = false
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open, close])

  const iconBtn = `inline-flex h-8 w-8 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-80 ${T.pillDefault}`

  return (
    <div className={`min-w-0 text-left ${className}`}>
      <div
        className={`flex w-full min-w-0 items-center gap-3 rounded-xl border px-3 py-2.5 ${T.border} ${T.surfaceAlt}`}
      >
        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${T.pillDefault}`}
          aria-hidden
        >
          <FileText className="h-4 w-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-gray-900">{title}</p>
          <p className="text-[10px] font-medium uppercase tracking-[0.09em] text-gray-400">PDF</p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            if (window.matchMedia?.('(pointer: coarse)').matches) {
              window.open(src, '_blank', 'noopener')
              return
            }
            openerRef.current = e.currentTarget
            setOpen(true)
          }}
          className={iconBtn}
          aria-label={`Preview ${title}`}
          title="Preview"
        >
          <Maximize2 className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <a
          href={src}
          download={fileName}
          className={iconBtn}
          aria-label={`Download ${fileName}`}
          title="Download PDF"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={2} />
        </a>
      </div>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="pdf-modal"
              className="fixed inset-0 z-[10000] flex items-center justify-center p-6 mos-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) close()
              }}
              role="dialog"
              aria-modal="true"
              aria-label={title}
            >
              <motion.div
                className={`flex h-[88vh] w-[min(1200px,92vw)] flex-col overflow-hidden rounded-2xl border shadow-2xl ${T.border} ${T.surface} ${T.text}`}
                initial={{ scale: 0.98, y: 8 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.98, y: 8 }}
                transition={{ duration: 0.18 }}
              >
                <div className={`flex items-center gap-3 border-b px-4 py-3 ${T.border}`}>
                  <FileText className="h-4 w-4 shrink-0 opacity-60" strokeWidth={1.75} aria-hidden />
                  <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">{title}</p>
                  <a
                    href={src}
                    download={fileName}
                    className={iconBtn}
                    aria-label={`Download ${fileName}`}
                    title="Download PDF"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={2} />
                  </a>
                  <button
                    type="button"
                    onClick={close}
                    className={iconBtn}
                    aria-label="Close preview"
                    title="Close"
                    autoFocus
                  >
                    <X className="h-4 w-4" strokeWidth={2} />
                  </button>
                </div>
                <iframe
                  src={`${src}#${view}&toolbar=1&navpanes=0`}
                  title={title}
                  className="min-h-0 w-full flex-1 border-0"
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  )
}
