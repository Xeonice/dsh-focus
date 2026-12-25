import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useGuide } from '../data'

// A page follows viewport media queries. Give it a viewport of its own,
// keeping the CSF instance, live controls, and exported examples identical.
export function ExampleViewport({
  children,
  title,
  queueOnly,
}: {
  children: ReactNode
  title: string
  queueOnly: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [target, show] = useState<HTMLElement | null>(null)
  const { mode } = useGuide()
  useLayoutEffect(() => {
    const wrap = host.current!
    const node = frame.current!
    const doc = node.contentDocument!
    const parent = wrap.ownerDocument
    doc.documentElement.lang = 'zh-CN'
    doc.title = title
    doc.body.className = 'g-preview-body'
    // Include the actual installed rules in the standalone file, static build
    // and Vite preview without a second component bundle or external request.
    const rules = doc.createElement('style')
    rules.textContent =
      Array.from(parent.styleSheets, (sheet) => {
        try {
          return Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n')
        } catch {
          return ''
        }
      }).join('\n') +
      '\nhtml,body{margin:0;padding:0;background:var(--ah-bg-canvas);color:var(--ah-text-primary)} body{font:var(--ah-type-body)/var(--ah-line-body) var(--ah-font-sans)}'
    doc.head.append(rules)
    const mount = doc.createElement('div')
    doc.body.append(mount)
    const resize = () => {
      const available = wrap.clientWidth
      if (!available) return
      const desktop = available >= 680
      const width = desktop ? Math.max(1120, available) : Math.max(320, available)
      const height = desktop ? 720 : 760
      const scale = available / width
      Object.assign(node.style, {
        width: width + 'px',
        height: height + 'px',
        transform: 'scale(' + scale + ')',
      })
      wrap.style.height =
        Math.ceil((desktop && queueOnly ? Math.min(height * 0.75, 512) : height) * scale) + 'px'
    }
    // The host's height follows its width. Batch writes outside the observer's
    // own delivery cycle, otherwise changing breakpoints can trigger a resize loop.
    const view = parent.defaultView!
    let next: number | undefined
    const observer = new ResizeObserver(() => {
      if (next !== undefined) return
      next = view.requestAnimationFrame(() => {
        next = undefined
        resize()
      })
    })
    observer.observe(wrap)
    resize()
    show(mount)
    return () => {
      observer.disconnect()
      if (next !== undefined) view.cancelAnimationFrame(next)
      rules.remove()
      mount.remove()
    }
  }, [queueOnly, title])
  useLayoutEffect(() => {
    if (target) target.ownerDocument.documentElement.dataset.theme = mode
  }, [target, mode])
  return (
    <div ref={host} data-surface="example" className="g-page-viewport">
      <iframe title={title + ' · 交互预览'} ref={frame} />
      {target && createPortal(children, target)}
    </div>
  )
}
