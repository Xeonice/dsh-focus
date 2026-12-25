import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ComponentRef,
  type ElementType,
  type FocusEvent,
} from 'react'
import { autoUpdate, computePosition, offset, flip, shift, size } from '@floating-ui/dom'

/** 获取组件的完整公开属性。 */
export type GetProps<T extends ElementType> = ComponentPropsWithRef<T>
/** 获取单个属性，剔除 undefined 和 null。 */
export type GetProp<T extends ElementType, K extends keyof GetProps<T>> = NonNullable<GetProps<T>[K]>
/** 已支持 ref 的组件所指向的元素或实例。 */
export type GetRef<T extends ElementType> = ComponentRef<T>
export type ChoiceOption = { value: string; label: string; disabled?: boolean }
export type Branch = ChoiceOption & { children?: readonly Branch[] }
export type LinkItem = { href: string; label: string; current?: boolean; title?: string }
export type Gap = 0 | 4 | 8 | 12 | 16 | 20 | 24 | 32

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const gaps: Record<Gap, string> = {
  0: 'var(--ah-space-0)',
  4: 'var(--ah-space-4)',
  8: 'var(--ah-space-8)',
  12: 'var(--ah-space-12)',
  16: 'var(--ah-space-16)',
  20: 'var(--ah-space-20)',
  24: 'var(--ah-space-24)',
  32: 'var(--ah-space-32)',
}
export const gapToken = (gap: Gap) => gaps[gap]

// Some engines leave a partly visible button clipped when focus enters it.
// Move only the list so the header and sibling detail keep their positions.
export function revealQueueRow(list: HTMLElement, row: HTMLElement) {
  if (!list.clientHeight || list.scrollHeight <= list.clientHeight) return
  const top = list.getBoundingClientRect().top + list.clientTop
  const bottom = top + list.clientHeight
  const box = row.getBoundingClientRect()
  if (box.top < top || box.height > list.clientHeight) list.scrollTop += Math.floor(box.top - top)
  else if (box.bottom > bottom) list.scrollTop += Math.ceil(box.bottom - bottom)
}

export function onQueueFocus(event: FocusEvent<HTMLElement>) {
  if (event.target.matches('button[aria-pressed]')) revealQueueRow(event.currentTarget, event.target)
}

/** 同一个表单项在生命周期内保持受控或非受控。 */
export function useValue<T>(controlled: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [local, setLocal] = useState(initial)
  return [
    controlled === undefined ? local : controlled,
    (next: T) => {
      if (controlled === undefined) setLocal(next)
      onChange?.(next)
    },
  ] as const
}

/** 只在浮层展开时观测滚动边界，保留原来的 DOM 位置与主题上下文。 */
export function useLayer<T extends HTMLElement = HTMLDivElement>(
  open: boolean,
  gap = 4,
  align: 'start' | 'end' = 'start',
  fixed = false,
) {
  const root = useRef<T>(null)
  useLayoutEffect(() => {
    const host = root.current
    if (!open || !host) return
    const layer = host.querySelector<HTMLElement>(':scope > .ah-layer, :scope > [role="tooltip"]')
    if (!layer) return
    const gutter = 8
    let revision = 0
    const update = () => {
      const ticket = ++revision
      void computePosition(host, layer, {
        placement: align === 'end' ? 'bottom-end' : 'bottom-start',
        strategy: fixed ? 'fixed' : 'absolute',
        middleware: [
          offset(gap),
          flip({ padding: gutter }),
          shift({ padding: gutter }),
          size({
            padding: gutter,
            apply({ availableHeight }) {
              if (ticket !== revision) return
              const max = host.ownerDocument.documentElement.clientHeight / 2
              layer.style.maxHeight = Math.max(0, Math.min(availableHeight, max)) + 'px'
            },
          }),
        ],
      }).then(({ x, y }) => {
        if (ticket !== revision) return
        Object.assign(layer.style, { left: x + 'px', right: 'auto', top: y + 'px' })
      })
    }
    const stop = autoUpdate(host, layer, update)
    return () => {
      revision++
      stop()
    }
  }, [open, gap, align, fixed])
  return root
}

/** 在当前 document 处理弹层，兼容嵌入在 iframe 的 Storybook。 */
export function usePopup(align: 'start' | 'end' = 'start', fixed = false) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const root = useLayer(open, 4, align, fixed)
  const dismiss = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  useEffect(() => {
    const el = root.current
    if (!open || !el) return
    const doc = el.ownerDocument
    // A still-actionable confirmation detached from its trigger loses context.
    const visible = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting) setOpen(false)
    })
    visible.observe(trigger.current ?? el)
    const outside = (event: Event) => {
      if (!el.contains(event.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !e.isComposing &&
        !e.defaultPrevented &&
        (e.target as Element).closest('.ah-popup') === el
      ) {
        e.stopPropagation()
        e.preventDefault()
        dismiss()
      }
    }
    doc.addEventListener('pointerdown', outside)
    doc.addEventListener('focusin', outside)
    el.addEventListener('keydown', escape)
    return () => {
      visible.disconnect()
      doc.removeEventListener('pointerdown', outside)
      doc.removeEventListener('focusin', outside)
      el.removeEventListener('keydown', escape)
    }
  }, [open])
  return { open, setOpen, dismiss, root, trigger }
}
