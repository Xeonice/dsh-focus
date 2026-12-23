import { useCallback, useRef, useState, useEffect } from 'react'

export function useGuideActions() {
  const [message, send] = useState('')
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const notify = useCallback((msg: string) => {
    send(msg)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => send(''), 2300)
  }, [])
  const copy = useCallback(
    async (value: string) => {
      let ok = false
      try {
        await navigator.clipboard.writeText(value)
        ok = true
      } catch {
        const area = document.createElement('textarea')
        const old = document.activeElement
        area.className = 'ah-sr'
        area.value = value
        document.body.append(area)
        try {
          area.select()
          ok = document.execCommand('copy')
        } catch {}
        area.remove()
        if (old instanceof HTMLElement) old.focus({ preventScroll: true })
      }
      notify(
        ok
          ? value.length < 48
            ? '已复制 ' + value
            : '已复制到剪贴板'
          : '浏览器未允许复制，请手动选择文本。',
      )
    },
    [notify],
  )

  return { copy, notify, message }
}

// Only intercept the shortcut when the document body has focus. Storybook's
// tree and its built-in shortcuts stay available outside the reading pane.
export function useGuideSearch(show?: () => void) {
  useEffect(() => {
    if (!show) return
    const open = (event: KeyboardEvent) => {
      if (
        event.isComposing ||
        event.defaultPrevented ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'k'
      )
        return
      event.preventDefault()
      event.stopPropagation()
      if (!document.querySelector('dialog[open]')) show()
    }
    window.addEventListener('keydown', open, true)
    return () => window.removeEventListener('keydown', open, true)
  }, [show])
}
