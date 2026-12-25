'use client'
import {
  useEffect,
  useLayoutEffect,
  type AnchorHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useImperativeHandle,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type CSSProperties,
} from 'react'
import { useDialogDismiss, watchDialogFocus } from './backdrop.js'
import { statusText, type RunStatus } from './status.js'
export { statusText, type RunStatus }
export { KijunMark, type KijunMarkProps } from './mark.js'

const cx = (...names: Array<string | undefined | false>) => names.filter(Boolean).join(' ')
type NativeButton = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** 传给底层 button，供弹窗关闭后恢复焦点。 */
  ref?: Ref<HTMLButtonElement>
}

export type ThemeProps = HTMLAttributes<HTMLDivElement> & {
  /** 传入解析后的外观，同一作用域始终使用同一主题。 */
  mode: 'light' | 'dark'
  /** 主题生效范围内的内容。 */
  children?: ReactNode
}
/** 让同一组件树使用一套明确的浅色或深色语义值。 在应用根节点设 data-theme，弹层放在同一个主题边界内。组件预览可嵌套 Theme。 */
export function Theme({ mode, className, ...props }: ThemeProps) {
  return <div {...props} className={cx('ah-theme', className)} data-theme={mode} />
}

export type ButtonProps = NativeButton & {
  /** 常规操作使用 secondary，同一操作区最多一个 primary。 */
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger'
  /** 常规最小高度 36px，小号最小高度 30px。 */
  size?: 'sm' | 'md'
  /** 提交时保留布局、名称和焦点，阻止重复点击。 */
  loading?: boolean
  /** 默认 button。仅在明确提交表单时设置 submit。 */
  type?: NativeButton['type']
  /** 关联不可操作的说明。 */
  disabled?: boolean
  /** 点击处理函数。 */
  onClick?: NativeButton['onClick']
  /** 使用明确的动词与对象。图标按钮需另传 label。 */
  children: ReactNode
}
/** 触发当前区域最重要的动作。 同一操作区只保留一个主操作。执行前写清后果，让用户知道下一步打开审查还是实际执行。 */
export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  loading,
  disabled,
  type = 'button',
  children,
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      className={cx('ah-button', className)}
      data-variant={variant}
      data-size={size}
      aria-busy={loading || undefined}
      aria-disabled={loading || props['aria-disabled']}
      onClick={(e) => {
        if (loading || props['aria-disabled'] === true || props['aria-disabled'] === 'true') {
          e.preventDefault()
          e.stopPropagation()
          return
        }
        // A pointer click in WebKit can leave focus on body or on a different field.
        // Establish the opener before a controlled dialog records its return target.
        if (
          props['aria-haspopup'] === 'dialog' &&
          e.currentTarget.ownerDocument.activeElement !== e.currentTarget
        )
          e.currentTarget.focus({ preventScroll: true })
        onClick?.(e)
      }}
    >
      <span className="ah-button-label">{children}</span>
      {loading && <i className="ah-spinner" aria-hidden="true" />}
    </button>
  )
}

export type IconButtonProps = Omit<ButtonProps, 'aria-label'> & {
  /** 可访问名称，不随展开收起或开关状态改变。 */
  label: string
  /** 只用于可切换操作。 */
  'aria-pressed'?: NativeButton['aria-pressed']
}
/** 为高频、有通用图形含义的操作节省空间。 使用 16px 或 18px 线性图标，给出精确动作和目标。重复的更多菜单应包含所在行的对象名。 */
export function IconButton({
  label,
  title = label,
  variant = 'quiet',
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <Button
      {...props}
      className={cx('ah-icon', className)}
      aria-label={label}
      title={title}
      variant={variant}
    >
      <span aria-hidden="true">{children}</span>
    </Button>
  )
}

export type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  /** 目标地址。保留浏览器打开新标签、复制链接及键盘跳转的能力。 */
  href: string
  /** 正文链接使用 text，带独立样式的导航使用 inline，整行可点击的内容使用 block，明确的下一步可用按钮外观。 */
  variant?: 'text' | 'inline' | 'block' | 'primary' | 'secondary' | 'quiet'
  /** 按钮外观的尺寸。 */
  size?: ButtonProps['size']
  /** 说明链接目标的内容，图标链接应同时提供可访问名称。 */
  children: ReactNode
  /** 链接的焦点引用。 */
  ref?: Ref<HTMLAnchorElement>
}
/** 跨地址导航始终生成真实链接。执行写操作时使用 Button。 */
export function Link({ variant = 'text', size = 'md', className, children, ...props }: LinkProps) {
  const button = variant !== 'text' && variant !== 'inline' && variant !== 'block'
  return (
    <a
      {...props}
      className={cx('ah-link', button && 'ah-button', className)}
      data-variant={variant}
      data-size={button ? size : undefined}
    >
      {button ? <span className="ah-button-label">{children}</span> : children}
    </a>
  )
}

type LabelProps = {
  /** 常驻可见字段名。 */
  label: string
  /** 输入前说明格式和约束。 */
  hint?: ReactNode
  /** 提供可执行的修正方式，自动关联输入项。 */
  error?: string
  /** 输入项的唯一标识。省略后生成，标签与帮助文本沿用同一标识。 */
  id?: string
  /** 表单提交前必须填写或选择，同时显示必填标记。 */
  required?: boolean
  /** 停止编辑并退出焦点序列。需要保留可复制内容时优先选择只读。 */
  disabled?: boolean
  /** 空格分隔的说明元素 ID，会与组件内部的帮助和错误提示合并。 */
  'aria-describedby'?: string
}
type ControlIds = { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }
function Labeled({
  meta,
  children,
}: {
  meta: LabelProps & { hideLabel?: boolean; count?: string }
  children: (ids: ControlIds) => ReactNode
}) {
  const auto = useId()
  const { id = auto, label, hint, error, required } = meta
  const describedBy = cx(meta['aria-describedby'], !!hint && id + '-hint', !!error && id + '-error')
  return (
    <div className="ah-field">
      <label htmlFor={id} className={meta.hideLabel ? 'ah-sr' : undefined}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
        {meta.count && <small aria-hidden="true">{meta.count}</small>}
      </label>
      {children({
        id,
        'aria-describedby': describedBy || undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {hint && (
        <div className="ah-hint" id={id + '-hint'}>
          {hint}
        </div>
      )}
      {error && (
        <div className="ah-error" id={id + '-error'} role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
export type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'children' | 'size' | 'aria-invalid'> &
  LabelProps & {
    /** 只有图形或上方标题已明确用途时才视觉隐藏标签。 */
    hideLabel?: boolean
    /** 关联输入元素，用于将焦点移到首个错误字段。 */
    ref?: Ref<HTMLInputElement>
    /** 只读时仍可聚焦并复制。 */
    readOnly?: boolean
    /** 输入前的短示例，常驻标签仍需保留。 */
    placeholder?: string
    /** 非受控输入的初始值。不要同时提供 value。 */
    defaultValue?: InputHTMLAttributes<HTMLInputElement>['defaultValue']
    /** 受控输入的当前值。编辑时必须通过 onChange 同步。 */
    value?: InputHTMLAttributes<HTMLInputElement>['value']
    /** 文本变化时读取 event.currentTarget.value。 */
    onChange?: InputHTMLAttributes<HTMLInputElement>['onChange']
  }
/** 输入单行名称、目标值、分支或预算，保留可见标签。 提示先说明格式，错误指出哪个值不对和如何恢复。标识符保留大小写，拒绝提交时保留草稿。 */
export function Field({ label, hint, error, className, hideLabel, type = 'text', ...props }: FieldProps) {
  return (
    <Labeled meta={{ label, hint, error, hideLabel, ...props }}>
      {(ids) => <input {...props} {...ids} className={cx('ah-control', className)} type={type} />}
    </Labeled>
  )
}

export type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'children' | 'aria-invalid'> &
  LabelProps & {
    /** 聚焦多行输入区。 */
    ref?: Ref<HTMLTextAreaElement>
    /** 初始可见文本行数，默认 3 行。 */
    rows?: number
    /** 受控文本，换行和空格原样保留。 */
    value?: string
    /** 输入后同步文本。 */
    onChange?: TextareaHTMLAttributes<HTMLTextAreaElement>['onChange']
    /** 多行文本长度上限。 */
    maxLength?: number
    /** 受控输入时在标签右侧展示当前字数与上限。 */
    showCount?: boolean
  }
/** 输入目标、变更理由等多行内容。使用与 Field 一致的标签、帮助和错误关联。 */
export function TextArea({ label, hint, error, className, rows = 3, showCount, ...props }: TextAreaProps) {
  const count =
    showCount && props.value != null
      ? props.value.length + (props.maxLength != null ? ' / ' + props.maxLength : '')
      : undefined
  return (
    <Labeled meta={{ label, hint, error, count, ...props }}>
      {(ids) => <textarea {...props} {...ids} rows={rows} className={cx('ah-control', className)} />}
    </Labeled>
  )
}

export type SelectFieldProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'multiple' | 'size' | 'aria-invalid'
> &
  LabelProps & {
    /** 关联原生选择元素。 */
    ref?: Ref<HTMLSelectElement>
    /** 原生 option 或 optgroup 元素。 */
    children?: ReactNode
    /** 非受控选择的初始标识，需与 option 的 value 一致。 */
    defaultValue?: SelectHTMLAttributes<HTMLSelectElement>['defaultValue']
    /** 受控选择的标识。选项变化后需重新确认此值仍有效。 */
    value?: SelectHTMLAttributes<HTMLSelectElement>['value']
    /** 从 event.currentTarget.value 读取选中的标识。 */
    onChange?: SelectHTMLAttributes<HTMLSelectElement>['onChange']
  }
/** 从一组已知选项中选择一个值，节约纵向空间。 用 option 的 value 存储稳定 ID，文本展示使用者能识别的名称。较长集合改用可搜索的选择器。 */
export function SelectField({ label, hint, error, className, ...props }: SelectFieldProps) {
  return (
    <Labeled meta={{ label, hint, error, ...props }}>
      {(ids) => (
        <span className="ah-select">
          <select {...props} {...ids} className={cx('ah-control', className)} />
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="m4.5 6.25 3.5 3.5 3.5-3.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </Labeled>
  )
}

export type CheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'role' | 'children' | 'aria-checked'
> & {
  /** 常驻可见名称，点击文字也能操作。 */
  label: string
  /** 选中部分子项时使用。 */
  mixed?: boolean
  /** 受控模式下当前是否选中，需配合 onChange 使用。 */
  checked?: boolean
  /** 非受控模式下的初始选中状态。 */
  defaultChecked?: boolean
  /** 禁止用户更改，现有取值仍然可见。 */
  disabled?: boolean
  /** 从 event.currentTarget.checked 读取布尔值，更新受控状态。 */
  onChange?: InputHTMLAttributes<HTMLInputElement>['onChange']
}
function Choice({ label, mixed, asSwitch = false, ...props }: CheckboxProps & { asSwitch?: boolean }) {
  const check = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (check.current) check.current.indeterminate = !!mixed
  }, [mixed])
  return (
    <label className={cx('ah-choice', asSwitch && 'ah-switch')}>
      <input
        {...props}
        type="checkbox"
        role={asSwitch ? 'switch' : undefined}
        ref={check}
        aria-checked={mixed ? 'mixed' : undefined}
        onChange={(e) => {
          props.onChange?.(e)
          if (mixed) e.currentTarget.indeterminate = true
        }}
      />
      <span aria-hidden="true" className="ah-check" />
      <span>{label}</span>
    </label>
  )
}
/** 选择独立项目，或用半选态汇总列表选择范围。 父项反映可选子项的真实状态。半选点击默认补全当前范围，并在批量操作栏写明选中数。 */
export function Checkbox(props: CheckboxProps) {
  return <Choice {...props} />
}
export type SwitchProps = Omit<CheckboxProps, 'mixed'>
/** 立即切换一个可逆、低风险的二元偏好。 本地偏好可以立即生效。若写入失败，恢复旧值并在原处说明影响。 */
export function Switch(props: SwitchProps) {
  return <Choice {...props} asSwitch />
}

export type StatusTone = 'neutral' | 'active' | 'waiting' | 'positive' | 'negative'
const tones: Record<RunStatus, StatusTone> = {
  queued: 'neutral',
  planning: 'active',
  running: 'active',
  waiting_approval: 'waiting',
  waiting_input: 'waiting',
  paused: 'neutral',
  succeeded: 'positive',
  failed: 'negative',
  aborted: 'neutral',
  budget_exceeded: 'negative',
}
/** Exactly one shape: {status, label?} or {label, tone}. */
export type StatusProps = (
  | {
      /** 使用运行枚举，自动映射中文名称及状态点。 */
      status: RunStatus
      /** 可选显示文案，留空则展示状态的标准名称。 */
      label?: string
      /** 自定义标识需要指定 tone 和 label，并省略 status。 */
      tone?: never
    }
  | {
      /** 资源状态请使用 label 与 tone。 */
      status?: never
      /** 资源状态必填的可见文字。 */
      label: string
      /** 状态点的语义，必须配合文字。 */
      tone: StatusTone
    }
) & {
  /** 仅用于外部布局，状态样式由 status 或 tone 确定。 */
  className?: string
}
/** 运行传 status，可选 label。自定义状态必须同时传 label 和 tone，不能与 status 组合。 */
export function Status({ status, tone, label, className }: StatusProps) {
  return (
    <span className={cx('ah-status', className)} data-tone={status ? tones[status] : tone}>
      <i aria-hidden="true" />
      {label || (status && statusText[status])}
    </span>
  )
}

type Option = { value: string; label: string; disabled?: boolean }
type SelectOne = {
  /** 读屏用的分组名称。 */
  label: string
  /** 当前项的稳定标识。 */
  value: string
  /** 只切换当前选择，不在此处提交业务变更。 */
  onChange: (value: string) => void
}
export type SegmentedControlProps = SelectOne & {
  /** 每个选项有唯一 value、显示名称 label 和可选的 disabled。 */
  options: readonly (Option & { count?: number })[]
  /** 表单提交使用的组名。省略时创建独立单选组。 */
  name?: string
}
/** 用紧邻的少量互斥选项切换周期或展示粒度。 建议 2–5 项。切换时间范围同步更新曲线、时间刻度和摘要的统计说明。 */
export function SegmentedControl({ label, options, value, onChange, name }: SegmentedControlProps) {
  const id = useId()
  return (
    <div className="ah-segment" role="radiogroup" aria-label={label}>
      {options.map((item) => (
        <label key={item.value}>
          <input
            type="radio"
            name={name || id}
            checked={item.value === value}
            value={item.value}
            disabled={item.disabled}
            onChange={() => onChange(item.value)}
          />
          <span>
            {item.label}
            {item.count != null && <small>{item.count}</small>}
          </span>
        </label>
      ))}
    </div>
  )
}

// Move only among controls at this level. Each panel may contain its own controls.
function step(
  e: KeyboardEvent,
  items: readonly { disabled?: boolean }[],
  from: number,
  axis: 'row' | 'column',
  shortcuts = false,
) {
  if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
  const enabled = items.map((item, i) => (item.disabled ? -1 : i)).filter((i) => i >= 0)
  if (!enabled.length) return
  const now = enabled.indexOf(from)
  const prev = axis === 'row' ? 'ArrowLeft' : 'ArrowUp'
  const next = axis === 'row' ? 'ArrowRight' : 'ArrowDown'
  const i =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? enabled.length - 1
        : e.key === prev || (shortcuts && e.key === 'k')
          ? (now - 1 + enabled.length) % enabled.length
          : e.key === next || (shortcuts && e.key === 'j')
            ? (now + 1) % enabled.length
            : -1
  if (i < 0) return
  e.preventDefault()
  return enabled[i]
}
export type TabsProps = SelectOne & {
  /** 与切换项并列的可见标题，供嵌入面板使用。 */
  heading?: ReactNode
  /** 按显示顺序提供 value、label、content 和可选的 disabled。 */
  items: readonly (Option & { content: ReactNode })[]
}
/** 同一对象的互斥内容视图，如变更、日志和产物。 仅对本地、低延迟且切换没有副作用的内容使用自动激活。保留各页签的局部输入。 */
export function Tabs({ items, label, value, onChange, heading }: TabsProps) {
  const id = useId(),
    nodes = useRef<Array<HTMLButtonElement | null>>([])
  const selected = items.findIndex((item) => !item.disabled && item.value === value)
  const active = selected === -1 ? items.findIndex((item) => !item.disabled) : selected
  return (
    <div className="ah-tabs">
      <div className="ah-tabs-head">
        {heading}
        <div className="ah-segment" role="tablist" aria-label={label}>
          {items.map((item, i) => (
            <button
              key={item.value}
              id={id + '-tab-' + i}
              type="button"
              role="tab"
              ref={(el) => {
                nodes.current[i] = el
              }}
              disabled={item.disabled}
              aria-controls={id + '-panel-' + i}
              aria-selected={active === i}
              tabIndex={i === active ? 0 : -1}
              onClick={() => onChange(item.value)}
              onKeyDown={(e) => {
                const n = step(e, items, i, 'row')
                if (n !== undefined) {
                  nodes.current[n]?.focus()
                  onChange(items[n].value)
                }
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {items.map((item, i) => (
        <div
          key={item.value}
          role="tabpanel"
          id={id + '-panel-' + i}
          aria-labelledby={id + '-tab-' + i}
          hidden={active !== i}
          tabIndex={0}
        >
          {item.content}
        </div>
      ))}
    </div>
  )
}

export type QueueItemData = {
  /** 分组标识，对应 groups 中的 id。 */
  group?: string
  id: string
  title: string
  subtitle: string
  icon?: ReactNode
  meta?: string
  tone?: StatusTone
  status: string
  disabled?: boolean
}
export type QueueProps = SelectOne & {
  /** 按顺序显示分组标题。标题可传文字或任意级别的标题元素，字号和间距一致。折叠的组仅传标题，不传隐藏行。 */
  groups?: readonly { id: string; heading: ReactNode }[]
  /** 状态与副标题并排、在末尾显示，或由分组标题描述并保留读屏文案。 */
  statusPlacement?: 'inline' | 'end' | 'group'
  /** 当前选择对应的检查面板 ID。 */
  controls?: string
  /** 选择项的布局类名。 */
  itemClassName?: string
  /** 仅在用户允许单字母快捷键时启用 J / K。 */
  shortcuts?: boolean
  /** 每条记录必须有 id、title、subtitle、status。可选 icon、meta、tone、disabled。 */
  items: readonly QueueItemData[]
}
/** 保留任务或资源列表，在当前上下文中连续检查对象。 选中时整行着色，详情面板同步对象、操作和权限。显示对应状态名或用可见分组标题说明状态。 */
export function Queue({
  label,
  value,
  items,
  onChange,
  groups,
  controls,
  itemClassName,
  statusPlacement = 'inline',
  shortcuts = false,
}: QueueProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  // Compute keyboard order from the rendered groups, never the data provider's sort order.
  const sections = groups?.map((g) => ({ ...g, rows: items.filter((item) => item.group === g.id) }))
  const rows = sections?.flatMap((group) => group.rows) ?? items
  const row = (item: QueueItemData, i: number) => (
    <button
      type="button"
      key={item.id}
      className={itemClassName}
      data-id={item.id}
      data-tone={item.tone || 'neutral'}
      aria-pressed={item.id === value}
      aria-controls={controls}
      disabled={item.disabled}
      ref={(el) => {
        refs.current[i] = el
      }}
      onClick={() => onChange(item.id)}
      onKeyDown={(e) => {
        const n = step(e, rows, i, 'column', shortcuts)
        if (n !== undefined) {
          refs.current[n]?.focus()
          onChange(rows[n].id)
        }
      }}
    >
      {item.icon && (
        <span className="ah-queue-icon" aria-hidden="true">
          {item.icon}
        </span>
      )}
      <span className="ah-queue-title">
        <strong>{item.title}</strong>
        <small>
          {item.subtitle}
          {statusPlacement === 'inline' && (
            <>
              {' '}
              · <span className="ah-queue-status">{item.status}</span>
            </>
          )}
        </small>
      </span>
      <span className="ah-queue-meta">
        {item.meta && <span>{item.meta}</span>}
        {statusPlacement === 'end' ? (
          <span className="ah-queue-signal">
            <i aria-hidden="true" />
            <span className="ah-queue-status">{item.status}</span>
          </span>
        ) : (
          <i aria-hidden="true" />
        )}
        {statusPlacement === 'group' && <span className="ah-sr">{item.status}</span>}
      </span>
    </button>
  )
  const indexById = new Map(rows.map((item, i) => [item.id, i]))
  return (
    <div className="ah-queue" role="group" aria-label={label}>
      {sections
        ? sections.map((g) => (
            <div className="ah-queue-group" key={g.id}>
              {g.heading && <div className="ah-queue-heading">{g.heading}</div>}
              {g.rows.map((item) => row(item, indexById.get(item.id)!))}
            </div>
          ))
        : rows.map(row)}
    </div>
  )
}

// WebKit can skip a scroll area when all actions are disabled. Short details
// should not add a tab stop, even when they replace a longer record.
function syncPanelTabStop(node: HTMLElement) {
  const scrolls = node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1
  if (scrolls && node.tabIndex !== 0) node.tabIndex = 0
  if (!scrolls && node.hasAttribute('tabindex')) node.removeAttribute('tabindex')
}

export type SplitViewProps = {
  /** 定位或恢复检查面板内部的阅读位置。 */
  panelRef?: Ref<HTMLElement>
  /** 检查区域标识，和 Queue 的 controls 保持一致。 */
  panelId?: string
  /** 自适应外层的队列与检查区域布局类名。 */
  classNames?: { queue?: string; panel?: string }
  /** 可选择的对象列表或对应空态。 */
  queue: ReactNode
  /** 当前对象的详情。对象变化时同步替换证据与操作。 */
  children: ReactNode
  /** 外层容器的布局类名。 */
  className?: string
  /** 供读屏识别详情区域的名称。 */
  label: string
}
/** 首页将一组对象与单个对象的检查面板并置。 嵌入组件以容器 890px 为堆叠阈值。完整首页按视口 950px 调整，给收起的导航轨留 60px。 */
export function SplitView({
  queue,
  children,
  label,
  className,
  classNames,
  panelId,
  panelRef,
}: SplitViewProps) {
  const panel = useRef<HTMLElement>(null)
  useImperativeHandle(panelRef, () => panel.current!, [])
  useLayoutEffect(() => {
    const node = panel.current
    if (!node) return
    const sync = () => syncPanelTabStop(node)
    const sizes = new ResizeObserver(sync)
    const observe = () => {
      sizes.disconnect()
      sizes.observe(node)
      for (const child of node.children) sizes.observe(child)
      sync()
    }
    const content = new MutationObserver(observe)
    content.observe(node, { childList: true })
    observe()
    return () => {
      content.disconnect()
      sizes.disconnect()
    }
  }, [])
  return (
    <div
      className={cx('ah-split', className)}
      onKeyDownCapture={(event) => {
        // A nested detail can change height without replacing its root. Native
        // Tab may run before ResizeObserver. Keep the browser's own tab order.
        if (event.key === 'Tab' && panel.current) syncPanelTabStop(panel.current)
      }}
    >
      <div className="ah-split-inner">
        <div data-kijun-region="queue" className={cx('ah-split-index', classNames?.queue)}>
          {queue}
        </div>
        <section
          data-kijun-region="panel"
          ref={panel}
          id={panelId}
          className={cx('ah-panel', classNames?.panel)}
          aria-label={label}
        >
          {children}
        </section>
      </div>
    </div>
  )
}

export type NoticeProps = {
  /** 放置在表单、侧栏或检查面板内的布局类名。 */
  className?: string
  /** 按信息、预警、错误或成功选择反馈语义。 */
  tone?: 'info' | 'warning' | 'error' | 'success'
  /** 简明说明当前状态或变化。 */
  title?: string
  /** 补充影响或恢复方法。 */
  children?: ReactNode
  /** 提供与此事直接相关的操作。 */
  action?: ReactNode
  /** 异步更新使用 polite，紧急且必须立即处理时才使用 assertive。 */
  live?: 'off' | 'polite' | 'assertive'
}
/** 就近解释系统事件对当前对象的影响，并给出处理动作。 状态变化保留到原因消失。需要行动时提供可理解的入口，如查看分流事件。 */
export function Notice({ tone = 'info', title, children, action, live = 'off', className }: NoticeProps) {
  return (
    <div
      className={cx('ah-notice', className)}
      data-tone={tone}
      role={live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined}
    >
      <svg
        aria-hidden="true"
        width="17"
        height="17"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="10" cy="10" r="8" />
        <path
          d={
            tone === 'success'
              ? 'm6.5 10 2.3 2.3 4.7-5'
              : tone === 'info'
                ? 'M10 9v5M10 6v.2'
                : 'M10 6v5M10 14v.2'
          }
        />
      </svg>
      <div>
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  )
}

export type EmptyStateProps = {
  /** 说明当前范围内为什么没有对象。 */
  title: string
  /** 解释原因或可行的下一步，避免泄露越权资源。 */
  children?: ReactNode
  /** 创建、返回或清除筛选的单一入口。 */
  action?: ReactNode
  /** 可选装饰图标，其含义应由标题表达。 */
  icon?: ReactNode
}
/** 区分尚无数据、无搜索结果和权限范围为空。 按原因提供新建、清除筛选或返回列表。无权限时避免泄漏对象是否存在。 */
export function EmptyState({ title, children, action, icon }: EmptyStateProps) {
  return (
    <div className="ah-empty">
      {icon && <span aria-hidden="true">{icon}</span>}
      <strong>{title}</strong>
      {children && <div>{children}</div>}
      {action}
    </div>
  )
}

export type SkeletonProps = {
  /** 占位行数，限制在 1 到 12 之间。 */
  rows?: number
  /** 加载区域的读屏提示，写清正在读取的对象。 */
  label?: string
}
/** 在首次读取期间，按即将出现的内容形状预留空间。 已有数据刷新时保留旧值，并注明更新中或更新时间。闪动不超过三个周期。 */
export function Skeleton({ rows = 3, label = '正在加载' }: SkeletonProps) {
  return (
    <div className="ah-skeleton" role="status">
      <span className="ah-sr">{label}</span>
      {Array.from({ length: Math.max(1, Math.min(12, rows)) }, (_, i) => (
        <span aria-hidden="true" key={i} />
      ))}
    </div>
  )
}

export type DialogProps = {
  /** 由发起方控制显示。关闭时清空一次性确认词，未提交的原因由上层按对象与版本保留。 */
  open: boolean
  /** 写清操作与对象。标题是对话框的可访问名称。 */
  title: string
  /** 说明影响、环境与可恢复性，自动关联至对话框。 */
  description?: string
  /** 需要核对的证据或输入字段。 */
  children?: ReactNode
  /** 操作区。高风险操作提供明确的取消路径。 */
  footer?: ReactNode
  /** 请求关闭。调用方清理状态并将 open 设为 false。 */
  onClose: () => void
  /** 打开后优先聚焦的内部元素，例如取消按钮。 */
  initialFocus?: RefObjectLike
  /** 等待提交结果时阻止关闭和 Esc，防止丢失回执。 */
  busy?: boolean
  /** 关闭图标按钮的可访问名称。 */
  closeLabel?: string
  /** 弹层容器的布局类名。 */
  className?: string
  /** 已在内容内提供标题和关闭操作时隐藏默认顶栏，保留对话框名称。 */
  customHeader?: boolean
  /** 默认居中。Drawer 复用同样的焦点管理并贴靠逻辑起点或终点。 */
  placement?: 'center' | 'start' | 'end'
  /** 默认点击蒙层请求取消。设为 false 时仅禁用蒙层关闭。提交中始终禁用。 */
  dismissOnBackdrop?: boolean
}
type RefObjectLike = { readonly current: HTMLElement | null }
/** 中断当前操作，要求用户确认一个已知后果的选择。 标题包含动词和对象。将当前环境、变更影响及不可撤销性留在最终操作附近。关闭按钮与取消都调用 onClose。 */
export function Dialog({
  open,
  title,
  description,
  children,
  footer,
  onClose,
  initialFocus,
  busy,
  closeLabel = '关闭',
  placement = 'center',
  className,
  customHeader = false,
  dismissOnBackdrop = true,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const backdrop = useDialogDismiss(onClose, open && dismissOnBackdrop, busy)
  const target = useRef(initialFocus)
  target.current = initialFocus
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !open) return
    const previous = node.ownerDocument.activeElement
    if (!node.open) node.showModal()
    const body = node.querySelector<HTMLElement>('.ah-dialog-body')!
    const start = target.current?.current
    // Long evidence must remain visible above the confirmation field.
    const overflow = body.scrollHeight > body.clientHeight + 1 && body.contains(start ?? null)
    if (start && node.contains(start) && !start.matches(':disabled') && !overflow)
      start.focus({ preventScroll: true })
    else node.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    const observer = new ResizeObserver(() => {
      const active = node.ownerDocument.activeElement
      if (active instanceof HTMLElement && body.contains(active))
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    observer.observe(body)
    const stopWatchingFocus = watchDialogFocus(node)
    return () => {
      stopWatchingFocus()
      observer.disconnect()
      if (node.open) node.close()
      if (previous instanceof HTMLElement && previous.isConnected && !previous.matches(':disabled'))
        previous.focus({ preventScroll: true })
    }
  }, [open])
  if (!open) return null
  return (
    <dialog
      className={cx('ah-dialog', className)}
      open={typeof window === 'undefined' || undefined}
      data-placement={placement}
      ref={ref}
      aria-modal="true"
      aria-busy={busy || undefined}
      aria-labelledby={id + '-title'}
      {...backdrop}
      aria-describedby={description ? id + '-desc' : undefined}
      onClose={() => {
        if (open && ref.current && !ref.current.open) onClose()
      }}
    >
      {customHeader ? (
        <h2 className="ah-sr" id={id + '-title'} tabIndex={-1}>
          {title}
        </h2>
      ) : (
        <header>
          <h2 id={id + '-title'} tabIndex={-1}>
            {title}
          </h2>
          <IconButton disabled={busy} label={closeLabel} size="sm" onClick={onClose}>
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              width="16"
              height="16"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="m4 4 8 8m0-8-8 8" />
            </svg>
          </IconButton>
        </header>
      )}
      <div
        className="ah-dialog-body"
        onFocusCapture={(event) => {
          if (event.target.matches('textarea, input, select'))
            event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }}
      >
        {description && <p id={id + '-desc'}>{description}</p>}
        {children}
      </div>
      {footer && <footer>{footer}</footer>}
    </dialog>
  )
}

export type Column<T> = {
  key: string
  label: string
  cell: (row: T) => ReactNode
  align?: 'start' | 'end'
  /** 查询表格为自动列预留阅读宽度，显式列宽由应用决定。 */
  width?: CSSProperties['width']
  sortable?: boolean
  rowHeader?: boolean
}
export type SortOrder = { key: string; direction: 'ascending' | 'descending' }
export type DataTableProps<T> = {
  /** 表格滚动容器的布局类名。 */
  className?: string
  /** 已有可见区块标题时，在视觉上隐藏表名，保留读屏标签。 */
  hideCaption?: boolean
  /** 窄容器中将只读行折为带字段名的分组。可排序列保留原表头与横向滚动。 */
  responsive?: boolean
  /** 可访问表名，应注明对象和口径。 */
  caption: string
  /** 列的 key、标题和渲染函数。建议以对象名称列为行标题。 */
  columns: readonly Column<T>[]
  /** 当前页数据，按实际显示顺序传入。 */
  rows: readonly T[]
  /** 返回稳定、唯一的行键，避免使用当前行号。 */
  rowKey: (row: T) => string
  /** 当前排序的列键和方向。仅用于显示排序状态。 */
  sort?: SortOrder
  /** 请求切换排序。由调用方排序并更新 rows 和 sort。 */
  onSort?: (sort: SortOrder) => void
  /** 没有数据时跨列显示的空态，包含原因和下一步。 */
  empty?: ReactNode
}
// Tab and focus restoration can leave part of a sorter outside the scrollport.
// Do not shift the pointer target during a click or scroll the surrounding page.
function revealSortButton(button: HTMLButtonElement) {
  const region = button.closest('table')?.parentElement
  if (!region || region.scrollWidth <= region.clientWidth || !button.matches(':focus-visible')) return
  const style = getComputedStyle(button)
  const ring = Math.max(0, parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset))
  const box = button.getBoundingClientRect()
  const left = region.getBoundingClientRect().left + region.clientLeft
  const right = left + region.clientWidth
  if (box.left - ring < left) region.scrollLeft += Math.floor(box.left - ring - left)
  else if (box.right + ring > right) region.scrollLeft += Math.ceil(box.right + ring - right)
}

/** 使用可辨识的表头与行标题，由业务层排序并提供稳定行键。 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  sort,
  onSort,
  empty,
  className,
  hideCaption,
  responsive = false,
}: DataTableProps<T>) {
  const id = useId()
  const stack = responsive && !columns.some((col) => col.sortable && onSort)
  return (
    <div
      className={cx('ah-table', className)}
      data-responsive={stack || undefined}
      role="region"
      aria-labelledby={id}
      tabIndex={0}
    >
      <table>
        <caption id={id} className={hideCaption ? 'ah-sr' : undefined}>
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((col) => {
              const dir = sort?.key === col.key ? sort.direction : undefined
              return (
                <th
                  key={col.key}
                  scope="col"
                  data-auto-column={
                    col.width == null || col.width === 'auto' ? (col.rowHeader ? 'key' : 'value') : undefined
                  }
                  style={{ width: col.width, textAlign: col.align }}
                  aria-sort={dir}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onFocus={(event) => revealSortButton(event.currentTarget)}
                      onClick={() =>
                        onSort({ key: col.key, direction: dir === 'ascending' ? 'descending' : 'ascending' })
                      }
                    >
                      {col.label}
                      <svg
                        aria-hidden="true"
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      >
                        <path
                          d={
                            dir === 'ascending'
                              ? 'm3 8 3-4 3 4'
                              : dir === 'descending'
                                ? 'm3 4 3 4 3-4'
                                : 'm4 4 2-2 2 2M4 8l2 2 2-2'
                          }
                        />
                      </svg>
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((col) =>
                  col.rowHeader ? (
                    <th key={col.key} scope="row" style={{ textAlign: col.align }}>
                      {col.cell(row)}
                    </th>
                  ) : (
                    <td key={col.key} style={{ textAlign: col.align }}>
                      {stack && (
                        <span className="ah-cell-label" aria-hidden="true">
                          {col.label}
                        </span>
                      )}
                      {col.cell(row)}
                    </td>
                  ),
                )}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length}>{empty || <EmptyState title="暂无记录" />}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export type DiffLine = { kind: 'add' | 'remove' | 'context'; text: string }
export type CodeDiffProps = {
  /** 与标题并列的代码操作，例如复制脱敏内容。 */
  actions?: ReactNode
  /** 显示连续行号，不影响复制原文。 */
  lineNumbers?: boolean
  /** 说明变更对象和对比范围。 */
  label: string
  /** 按原顺序传入已脱敏的行，每行包含 kind 和纯文本 text。 */
  lines: readonly DiffLine[]
}
/** 为审批、执行产物和审计提供可追溯的前后对照。 使用已脱敏的文本。调用方提供有序行，保留空格和上下文。大型差异另提供原文件和检索。 */
export function CodeDiff({ label, lines, actions, lineNumbers }: CodeDiffProps) {
  return (
    <figure className="ah-diff">
      <figcaption>
        <span>{label}</span>
        {actions}
      </figcaption>
      <pre>
        <code>
          {lines.map(({ kind, text }, i) => (
            <span key={i} data-line={kind}>
              {lineNumbers && <i aria-hidden="true">{i + 1}</i>}
              <span aria-hidden="true">{kind === 'add' ? '+' : kind === 'remove' ? '-' : ' '}</span>
              <span className="ah-sr">{kind === 'add' ? '新增 ' : kind === 'remove' ? '删除 ' : ''}</span>
              <span>{text || '\u00a0'}</span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  )
}
