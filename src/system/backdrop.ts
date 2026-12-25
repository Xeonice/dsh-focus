import { useRef, type KeyboardEvent, type SyntheticEvent, type MouseEvent, type PointerEvent } from 'react'

// Native ::backdrop events target the dialog itself, just like a click on its padding.
function outside(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom
}

// showModal makes the background inert, but Tab at either end can still
// enter the browser toolbar. Only intercept the two boundaries, leaving
// ordinary Tab order and composite controls to the browser.
export function containTab(event: KeyboardEvent<HTMLElement>) {
  if (
    event.key !== 'Tab' ||
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  )
    return
  const root = event.currentTarget
  if (!(event.target instanceof HTMLElement) || !root.contains(event.target)) return
  const controls = [
    ...root.querySelectorAll<HTMLElement>(
      'button, input, textarea, select, a[href], summary, iframe, [contenteditable], [tabindex]',
    ),
  ].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(':disabled') &&
      !el.closest('[inert]') &&
      el.getClientRects().length &&
      getComputedStyle(el).visibility === 'visible',
  )
  // Each radio group contributes one tab stop, even if all inputs have tabIndex 0.
  const stops = controls.filter((el) => {
    if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true
    const group = controls.filter(
      (other): other is HTMLInputElement =>
        other instanceof HTMLInputElement &&
        other.type === 'radio' &&
        other.name === el.name &&
        other.form === el.form,
    )
    return el === (group.find((radio) => radio.checked) ?? group[0])
  })
  const first = stops[0],
    last = stops.at(-1)
  if (!first || !last) {
    event.preventDefault()
    root.querySelector<HTMLElement>('h2[tabindex]')?.focus()
  } else if (event.shiftKey && (event.target === first || event.target.matches('h2[tabindex="-1"]'))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && event.target === last) {
    event.preventDefault()
    first.focus()
  }
}

// A child can disappear or become unfocusable without re-rendering Dialog.
// Keep a valid selection (including aria-disabled loading buttons) and never
// move focus from another open dialog or onto a destructive action.
export function watchDialogFocus(root: HTMLDialogElement) {
  const observer = new MutationObserver((records) => {
    if (!root.open || !root.isConnected) return
    const doc = root.ownerDocument
    const active = doc.activeElement
    if (active && active !== doc.body) {
      if (!root.contains(active) || !records.some(({ target }) => target.contains(active))) return
      if (
        !active.matches(':disabled') &&
        !active.closest('[hidden],[inert],[aria-hidden="true"]') &&
        active.getClientRects().length &&
        getComputedStyle(active).visibility === 'visible'
      )
        return
    }
    root.querySelector<HTMLElement>('h2[tabindex="-1"]')?.focus({ preventScroll: true })
  })
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['disabled', 'hidden', 'inert', 'aria-hidden', 'class', 'style'],
  })
  return () => observer.disconnect()
}

/** A text selection or a drag across the dialog edge must never discard the form. */
export function useDialogDismiss(onClose: () => void, dismissOnBackdrop: boolean, busy = false) {
  const enabled = dismissOnBackdrop && !busy
  const pressed = useRef<number | null>(null)
  return {
    onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
      if (event.key === 'Tab') return containTab(event)
      if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return
      event.preventDefault()
      if (!busy) onClose()
    },
    onCancel(event: SyntheticEvent<HTMLDialogElement>) {
      event.preventDefault()
      if (!busy) onClose()
    },
    onPointerDownCapture(event: PointerEvent<HTMLDialogElement>) {
      const onMask = event.button === 0 && event.isPrimary && outside(event)
      if (onMask && !enabled) event.preventDefault()
      pressed.current = enabled && onMask ? event.pointerId : null
    },
    onPointerUpCapture(event: PointerEvent<HTMLDialogElement>) {
      if (pressed.current !== event.pointerId || !outside(event)) pressed.current = null
    },
    onPointerCancelCapture() {
      pressed.current = null
    },
    onClick(event: MouseEvent<HTMLDialogElement>) {
      const startedOutside = pressed.current !== null
      pressed.current = null
      if (enabled && startedOutside && !event.defaultPrevented && outside(event)) onClose()
    },
  }
}
