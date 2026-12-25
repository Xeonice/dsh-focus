'use client'
import { useId, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { Check, ChevronDown, ChevronRight, ChevronLeft } from 'lucide-react'
import { Button, IconButton } from './core.js'
import { usePopup, useValue, clamp, type ChoiceOption, type LinkItem } from './shared.js'

export type AnchorProps = {
  /** 给出当前页目录的名称。 */
  label: string
  /** 用 href 定位目标，current 标记当前位置。 */
  items: readonly LinkItem[]
  /** 嵌入其他路由时调用自定义跳转，保留原生键盘激活行为。 */
  onJump?: (href: string) => void
  /** 再次激活当前地址时重新定位到原章节。 */
  onRepeat?: (href: string) => void
  /** 控制目录在文档中的位置。 */
  className?: string
  /** 监听目录滚动所在的容器。 */
  ref?: Ref<HTMLElement>
}
/** 在长文档中按章节跳转，同时显示阅读位置。 链接对应稳定的标题 ID，当前小节只标记一项。 */
export function Anchor({ label, items, onJump, onRepeat, className = '', ref }: AnchorProps) {
  return (
    <nav aria-label={label} className={'ah-kit ah-anchor ' + className} ref={ref}>
      <b>{label}</b>
      {items.map(({ href, label, current }) =>
        onJump ? (
          <Button
            key={href}
            variant="quiet"
            size="sm"
            aria-current={current ? 'location' : undefined}
            onClick={() => onJump(href)}
          >
            {label}
          </Button>
        ) : (
          <a
            key={href}
            href={href}
            aria-current={current ? 'location' : undefined}
            onClick={(e) => {
              if (e.currentTarget.hash === location.hash && !e.metaKey && !e.ctrlKey) onRepeat?.(href)
            }}
          >
            {label}
          </a>
        ),
      )}
    </nav>
  )
}

export type BreadcrumbProps = {
  /** 从上级到当前页的短名称和地址，末项自动变为纯文本。 */
  items: readonly { label: string; href?: string }[]
  /** 导航区域的无障碍名称。 */
  label?: string
}
/** 展现当前位置及可回到的上级范围。 末项保留对象完整名称，父级链接恢复原有范围。 */
export function Breadcrumb({ items, label = '面包屑' }: BreadcrumbProps) {
  return (
    <nav className="ah-kit ah-crumb" aria-label={label}>
      <ol>
        {items.map((part, i) => (
          <li key={i}>
            {i > 0 && <ChevronRight size={13} aria-hidden="true" />}
            {i === items.length - 1 || !part.href ? (
              <span aria-current={i === items.length - 1 ? 'page' : undefined}>{part.label}</span>
            ) : (
              <a href={part.href}>{part.label}</a>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export type DropdownProps = {
  /** 下拉操作入口的名称。 */
  label: string
  /** 稳定标识、操作名称和可选的禁用状态。 */
  items: readonly (ChoiceOption & { icon?: ReactNode; hint?: string; action?: boolean })[]
  /** 已选中项目的值。提供后，非操作选项为单选菜单项。 */
  value?: string
  /** 自定义触发器内容，未传入时显示当前项或菜单名。 */
  children?: ReactNode
  /** 菜单内的非交互说明。 */
  header?: ReactNode
  /** 触发按钮的布局类名。 */
  className?: string
  /** 触发按钮的操作层级。 */
  variant?: 'secondary' | 'quiet'
  /** 浮层与触发按钮对齐的一侧。 */
  align?: 'start' | 'end'
  /** 首选菜单宽度，仍受视口宽度约束。 */
  width?: number
  /** 将菜单放在当前视口坐标系，避免被可滚动的列表或面板裁切。 */
  fixed?: boolean
  /** 触发器可见文字已经完整说明操作时，用它作为无障碍名称。 */
  nameFromContent?: boolean
  /** 选择操作后返回其标识。 */
  onSelect?: (value: string) => void
  /** 禁止展开菜单。 */
  disabled?: boolean
}
// Keep the focused choice visible without scrolling an embedding document.
// A fixed menu may still be waiting for its asynchronous viewport placement.
function focusChoice(item: HTMLButtonElement) {
  item.focus({ preventScroll: true })
  const menu = item.parentElement
  if (!menu) return
  const row = item.getBoundingClientRect()
  const frame = menu.getBoundingClientRect()
  if (row.top < frame.top) menu.scrollTop += row.top - frame.top - menu.clientTop
  else if (row.bottom > frame.bottom) menu.scrollTop += row.bottom - frame.bottom + menu.clientTop
}

/** 收纳一组低频且上下文明确的操作。 触发器说明对象，危险动作选中后另行确认。 */
export function Dropdown({
  label,
  items,
  onSelect,
  disabled,
  value,
  children,
  header,
  className,
  variant,
  align,
  width,
  fixed,
  nameFromContent,
}: DropdownProps) {
  const { root, trigger, open, dismiss, setOpen } = usePopup(align, fixed),
    id = useId(),
    last = useRef(false)
  const choice = items.find((item) => item.value === value)?.label
  const name = children == null && choice && !label.includes(choice) ? choice + '，' + label : label
  const enabled = () =>
    Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role=menu] > button:enabled') ?? [])
  useLayoutEffect(() => {
    if (open) {
      const choices = enabled()
      const selected = choices.find((button) => button.getAttribute('aria-checked') === 'true')
      const chosen = last.current ? choices.at(-1) : (selected ?? choices[0])
      if (chosen) focusChoice(chosen)
    }
  }, [open])
  return (
    <div className="ah-kit ah-popup" ref={root}>
      <Button
        ref={trigger}
        className={className}
        variant={variant}
        title={label}
        aria-label={nameFromContent ? undefined : name}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={disabled || items.every((o) => o.disabled)}
        onClick={() => {
          last.current = false
          setOpen(!open)
        }}
        onKeyDown={(e) => {
          if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
            e.preventDefault()
            last.current = e.key === 'ArrowUp'
            setOpen(true)
          }
        }}
      >
        {children ?? (
          <>
            {choice ?? label}
            <ChevronDown size={15} aria-hidden="true" />
          </>
        )}
      </Button>
      {open && (
        <div
          id={id}
          className="ah-layer ah-dropdown"
          data-fixed={fixed || undefined}
          style={{ width, position: fixed ? 'fixed' : undefined }}
          aria-label={label}
          role="menu"
          onKeyDown={(e) => {
            const all = enabled(),
              index = all.indexOf(e.target as HTMLButtonElement)
            const next =
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? all.length - 1
                  : e.key === 'ArrowUp'
                    ? (index + all.length - 1) % all.length
                    : e.key === 'ArrowDown'
                      ? (index + 1) % all.length
                      : -1
            if (next >= 0) {
              e.preventDefault()
              focusChoice(all[next])
            }
          }}
        >
          {header}
          {items.map((item) => (
            <button
              key={item.value}
              type="button"
              role={value != null && !item.action ? 'menuitemradio' : 'menuitem'}
              aria-checked={value != null && !item.action ? item.value === value : undefined}
              tabIndex={-1}
              disabled={item.disabled}
              onClick={() => {
                dismiss()
                onSelect?.(item.value)
              }}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.hint && <small>{item.hint}</small>}
              {item.value === value && !item.action && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export type MenuProps = {
  /** 区分不同层级的导航区域。 */
  label: string
  /** 在长列表中让方向键移动焦点，Enter 才打开链接。 */
  arrowNavigation?: boolean
  /** 仅滚动当前菜单以显示选中项，保留页面本身的阅读位置。 */
  revealCurrent?: boolean
  /** 为每个目的地提供链接与标签。复杂条目使用 content 绘制说明，不嵌套其他可点击控件。 */
  items: readonly (LinkItem & {
    icon?: ReactNode
    suffix?: ReactNode
    accessibleLabel?: string
    content?: ReactNode
  })[]
  /** 导航入口的布局类名，例如折叠侧栏。 */
  itemClassName?: string
  /** 顶栏使用水平排列，侧栏使用垂直排列。 */
  direction?: 'row' | 'column'
  /** 点击后关闭移动目录。自定义路由可通过事件接管普通跳转，保留带修饰键的原生链接行为。 */
  onNavigate?: (href: string, event: React.MouseEvent<HTMLAnchorElement>) => void
  /** 控制导航区域的位置。 */
  className?: string
  /** 父级已有 nav 地标时使用普通容器。 */
  embedded?: boolean
}
/** 为顶栏、侧栏和资源目录提供同一种链接导航。 跨地址导航保留链接语义，组内只有一个当前项。 */
export function Menu({
  label,
  items,
  direction = 'column',
  itemClassName,
  onNavigate,
  className = '',
  embedded = false,
  arrowNavigation = false,
  revealCurrent = false,
}: MenuProps) {
  const current = useRef<HTMLAnchorElement>(null)
  const active = items.findIndex((item) => item.current)
  const activeHref = items[active]?.href
  useLayoutEffect(() => {
    const link = current.current
    const list = link?.parentElement
    if (!revealCurrent || !link || !list) return
    const frame = list.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.top < frame.top) list.scrollTop += item.top - frame.top
    else if (item.bottom > frame.bottom) list.scrollTop += item.bottom - frame.bottom
  }, [revealCurrent, active, activeHref, items.length])
  const Root = embedded ? 'div' : 'nav'
  return (
    <Root
      className={'ah-kit ah-menu ' + className}
      data-direction={direction}
      aria-label={embedded ? undefined : label}
    >
      {items.map((item) => (
        <a
          href={item.href}
          key={item.href}
          title={item.title}
          className={itemClassName}
          ref={item.current ? current : undefined}
          onKeyDown={
            arrowNavigation
              ? (event) => {
                  if (
                    event.altKey ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.shiftKey ||
                    event.nativeEvent.isComposing
                  )
                    return
                  const link = event.currentTarget
                  const prev = direction === 'column' ? 'ArrowUp' : 'ArrowLeft'
                  const next = direction === 'column' ? 'ArrowDown' : 'ArrowRight'
                  if (![prev, next, 'Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const target =
                    event.key === prev
                      ? link.previousElementSibling
                      : event.key === next
                        ? link.nextElementSibling
                        : event.key === 'Home'
                          ? link.parentElement?.firstElementChild
                          : link.parentElement?.lastElementChild
                  if (target instanceof link.ownerDocument.defaultView!.HTMLAnchorElement) target.focus()
                }
              : undefined
          }
          aria-label={item.accessibleLabel}
          aria-current={item.current ? (direction === 'row' ? 'location' : 'page') : undefined}
          onClick={(event) => onNavigate?.(item.href, event)}
        >
          {item.content ?? (
            <>
              {item.icon}
              <span>{item.label}</span>
              {item.suffix}
            </>
          )}
        </a>
      ))}
    </Root>
  )
}

export type PaginationProps = {
  /** 当前筛选范围的记录数。 */
  total: number
  /** 单页条数，最少一条。 */
  pageSize?: number
  /** 受控页码，从 1 开始。 */
  page?: number
  /** 默认页码，越界时按最后一页显示。 */
  defaultPage?: number
  /** 请求展示另一页。 */
  onChange?: (page: number) => void
  /** 导航区域名称。 */
  label?: string
}
/** 按相同大小分批浏览记录，明确当前位置。 筛选变化时重置到第一页，列表与分页使用同一份查询结果。 */
export function Pagination({
  total,
  pageSize = 10,
  page,
  defaultPage = 1,
  onChange,
  label = '分页',
}: PaginationProps) {
  const [raw, set] = useValue(page, defaultPage, onChange),
    end = Math.max(1, Math.ceil(total / Math.max(1, Math.floor(pageSize)))),
    active = clamp(Math.floor(raw), 1, end)
  const start = clamp(active - 1, 1, Math.max(1, end - 2))
  const current = useRef<HTMLButtonElement>(null)
  const boundary = useRef<number | null>(null)
  function step(next: number) {
    // A native button loses focus when it becomes disabled at either end.
    boundary.current = next === 1 || next === end ? next : null
    set(next)
  }
  useLayoutEffect(() => {
    if (boundary.current === active) current.current?.focus()
    boundary.current = null
  }, [active])
  return (
    <nav className="ah-kit ah-pages" aria-label={label}>
      <IconButton size="sm" label="上一页" disabled={active <= 1} onClick={() => step(active - 1)}>
        <ChevronLeft size={16} />
      </IconButton>
      {Array.from({ length: Math.min(end, 3) }, (_, i) => start + i).map((n) => (
        <Button
          key={n}
          ref={active === n ? current : undefined}
          size="sm"
          aria-label={'第 ' + n + ' 页'}
          variant={active === n ? 'primary' : 'quiet'}
          aria-current={active === n ? 'page' : undefined}
          onClick={() => {
            if (n !== active) set(n)
          }}
        >
          {n}
        </Button>
      ))}
      <IconButton size="sm" label="下一页" disabled={active >= end} onClick={() => step(active + 1)}>
        <ChevronRight size={16} />
      </IconButton>
      <span aria-live="polite">
        第 {active} / {end} 页
      </span>
    </nav>
  )
}

export type StepsProps = {
  /** 有明确先后顺序的阶段名称。 */
  items: readonly string[]
  /** 当前序号，从 0 开始。 */
  current: number
  /** 当前步骤有需要用户修复的问题。 */
  error?: boolean
  /** 步骤组名称。 */
  label?: string
  /** 允许返回已经完成的步骤。 */
  onChange?: (index: number) => void
}
/** 说明多步配置的完成进度和剩余操作。 每步有可验证的结束条件，返回时保留已填内容。 */
export function Steps({ items, current, error = false, label = '操作步骤', onChange }: StepsProps) {
  const active = clamp(current, 0, items.length - 1)
  return (
    <ol aria-label={label} className="ah-kit ah-steps">
      {items.map((name, i) => (
        <li
          key={i}
          aria-current={active === i ? 'step' : undefined}
          data-done={i < active}
          data-error={active === i && error}
        >
          <span>{i < active ? <Check aria-label="已完成" role="img" size={14} /> : i + 1}</span>
          {onChange && i < active ? (
            <Button size="sm" variant="quiet" onClick={() => onChange(i)}>
              {name}
            </Button>
          ) : (
            <span>
              {name}
              {error && i === active ? ' · 需修正' : ''}
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}
