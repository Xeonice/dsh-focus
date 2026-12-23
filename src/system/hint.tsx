import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useLayer } from './shared.js'

// Shared placement and dismissal for a Tooltip and for labelled actions.
// A link or button stays the only interactive element inside its hint.
export function Hint({
  content,
  children,
}: {
  content: string
  children: (id: string, show: () => void) => ReactNode
}) {
  const id = useId()
  const [open, set] = useState(false)
  const touched = useRef(false)
  const root = useLayer<HTMLSpanElement>(open, 0)
  useEffect(() => {
    const host = root.current
    if (!open || !host) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      set(false)
      if (host.contains(event.target as Node)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    const doc = host.ownerDocument
    doc.addEventListener('keydown', dismiss, true)
    return () => doc.removeEventListener('keydown', dismiss, true)
  }, [open, root])
  return (
    <span
      ref={root}
      className="ah-kit ah-popup ah-tip"
      onMouseEnter={() => set(true)}
      onPointerDownCapture={(event) => {
        touched.current = event.pointerType === 'touch'
      }}
      onMouseLeave={(event) => {
        const host = event.currentTarget
        if (touched.current && host.contains(host.ownerDocument.activeElement)) return
        set(false)
      }}
      onFocus={() => set(true)}
      onBlur={() => set(false)}
    >
      {children(id, () => set(true))}
      <span role="tooltip" id={id} hidden={!open}>
        {content}
      </span>
    </span>
  )
}
