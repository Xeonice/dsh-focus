import { useLayoutEffect, useRef } from 'react'

// Bring the current link into view without moving the reading pane or stealing keyboard focus.
export function useCurrentNavigation(active: string) {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const timer = requestAnimationFrame(() => {
      const link = root.current?.querySelector('[aria-current=page]')
      if (!link) return
      const sidebar = link.closest('.g-sidebar')
      const area = sidebar?.getBoundingClientRect()
      const bounds = link.getBoundingClientRect()
      if (!area) link.scrollIntoView({ block: 'nearest' })
      else if (bounds.top < area.top + 4 || bounds.bottom > area.bottom - 10)
        link.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(timer)
  }, [active])
  return root
}
