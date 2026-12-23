'use client'
import { useId, useState, type ReactNode } from 'react'
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-react'
import { IconButton, Notice } from './core.js'
import { clamp } from './shared.js'
const indicators = { info: Info, success: CheckCircle2, warning: TriangleAlert, error: CircleAlert }

export type MessageProps = {
  /** 一句话说明刚完成的动作，不包含需要用户操作的内容。 */
  children: ReactNode
  /** 反馈类型，同时用文字说明结果。 */
  tone?: 'info' | 'success' | 'warning' | 'error'
  /** 固定在当前视口下方，嵌入示例中关闭。 */
  floating?: boolean
  /** 额外布局类名。 */
  className?: string
}
/** 把复制、保存等低风险动作的短反馈播报给用户。 保持状态区挂载并更新文字，持续时间由调用方控制。 */
export function Message({ children, tone = 'info', floating = false, className = '' }: MessageProps) {
  const Glyph = indicators[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={'ah-kit ah-message ' + className}
      data-floating={floating}
      data-tone={tone}
    >
      {children ? (
        <>
          <Glyph aria-hidden="true" size={16} />
          <span>{children}</span>
        </>
      ) : null}
    </div>
  )
}

export type NotificationProps = {
  /** 事件和对象的简明名称。 */
  title: string
  /** 后果与后续处理说明。 */
  children: ReactNode
  /** 事件级别。 */
  tone?: 'info' | 'success' | 'warning' | 'error'
  /** 进入详情或恢复的操作。 */
  action?: ReactNode
  /** 关闭时通知上层，按事件标识重置实例。 */
  onClose?: () => void
  /** 固定在视口末端。 */
  floating?: boolean
}
/** 让跨页面事件保留可回看的说明和后续操作。 同一事件只提示一次，处理后由调用方移出队列。 */
export function Notification({
  title,
  children,
  tone = 'info',
  action,
  onClose,
  floating = false,
}: NotificationProps) {
  const [closed, set] = useState(false)
  if (closed) return null
  return (
    <div className="ah-kit ah-notification" data-floating={floating}>
      <Notice
        title={title}
        tone={tone}
        live="polite"
        action={
          <IconButton
            label="关闭通知"
            size="sm"
            onClick={() => {
              set(true)
              onClose?.()
            }}
          >
            <X size={15} />
          </IconButton>
        }
      >
        {children}
        {action && <div>{action}</div>}
      </Notice>
    </div>
  )
}

export type ProgressProps = {
  /** 说明正在处理的动作。 */
  label: string
  /** 已完成份数，自动限制在 0 与 max 之间。 */
  value: number
  /** 总份数，默认 100。 */
  max?: number
  /** 是否同时显示说明与百分比。 */
  showText?: boolean
}
/** 在总量已知时表达当前完成比例。 根据已完成的真实条目更新，只有全部结束才显示 100%。 */
export function Progress({ label, value, max = 100, showText = true }: ProgressProps) {
  const total = max > 0 ? max : 100,
    done = clamp(value, 0, total)
  return (
    <div className="ah-kit ah-progress">
      {showText && (
        <div>
          <span>{label}</span>
          <span>{done === total ? 100 : Math.min(99, Math.floor((done * 100) / total))}%</span>
        </div>
      )}
      <progress aria-label={label} value={done} max={total} />
    </div>
  )
}

export type ResultProps = {
  /** 明确最终结论。 */
  title: string
  /** 结果类型。 */
  tone?: 'info' | 'success' | 'warning' | 'error'
  /** 影响范围、原因或后续说明。 */
  children?: ReactNode
  /** 下一步最重要的入口。 */
  action?: ReactNode
}
/** 在一个完整流程结束时说明最终结论和下一步。 用业务语言说明已生效的范围，失败时提供恢复路径。 */
export function Result({ title, tone = 'info', children, action }: ResultProps) {
  const Glyph = indicators[tone]
  return (
    <div className="ah-kit ah-result" data-tone={tone}>
      <Glyph size={32} strokeWidth={1.6} aria-hidden="true" />
      <strong>{title}</strong>
      {children && <div>{children}</div>}
      {action}
    </div>
  )
}

export type SpinProps = {
  /** 说明等待的具体动作。 */
  label: string
  /** 加载结束后展示实际内容。 */
  active?: boolean
  /** 完成后替换等待提示。 */
  children?: ReactNode
}
/** 在无法计算完成比例时说明当前等待的动作。 只有短暂等待时使用。长任务展示真实状态和取消入口。 */
export function Spin({ label, active = true, children }: SpinProps) {
  return active ? (
    <div className="ah-kit ah-spin" role="status">
      <i aria-hidden="true" />
      {label}
    </div>
  ) : (
    <>{children}</>
  )
}

export type WatermarkProps = {
  /** 经授权可显示的项目或保密级别。 */
  text: string
  /** 需要标注的预览内容。 */
  children: ReactNode
  /** 文字倾角，单位为度。 */
  angle?: number
}
/** 为预览内容提供低干扰的来源或保密级别标记。 用短名称标注来源，同样在正文说明保密范围。 */
export function Watermark({ text, children, angle = -20 }: WatermarkProps) {
  const id = useId()
  return (
    <div className="ah-kit ah-watermark">
      {children}
      <svg aria-hidden="true" width="100%" height="100%" focusable="false">
        <defs>
          <pattern id={id} patternUnits="userSpaceOnUse" width="156" height="86">
            <text
              x="78"
              y="43"
              fill="currentColor"
              textAnchor="middle"
              transform={'rotate(' + clamp(angle, -60, 60) + ' 78 43)'}
            >
              {text}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={'url(#' + id + ')'} />
      </svg>
    </div>
  )
}

export type ChartCursorProps = {
  /** 图表名称，与同页其他图表区分。 */
  label: string
  /** 采样点总数，空数据改用 EmptyState。 */
  count: number
  /** 当前查看的采样序号，从零开始。 */
  index: number
  /** 当前采样的时间、数值与单位。 */
  valueText: string
  /** 点状样本按最近横坐标匹配，分桶数据按所在区间匹配。 */
  scale?: 'point' | 'band'
  /** 移动时返回采样序号。退出时返回 null，恢复概览。 */
  onInspect: (index: number | null) => void
  /** 图形及标注，不能包含其他交互对象。 */
  children: ReactNode
  /** 绘图区域的布局类名。 */
  className?: string
  /** 按采样密度调整图形间距。 */
  style?: React.CSSProperties
}
/** 为折线图和柱状图统一提供指针、触屏与键盘的逐点浏览。显示值从 1 开始，回调和数据一致从 0 开始。 */
export function ChartCursor({
  label,
  count,
  index,
  valueText,
  onInspect,
  children,
  scale = 'point',
  className = '',
  style,
}: ChartCursorProps) {
  if (count <= 0) return null
  const last = count - 1
  const current = clamp(index, 0, last)
  const locate = (root: HTMLElement, x: number) => {
    const rect = root.getBoundingClientRect()
    const ratio = clamp((x - rect.left) / Math.max(1, rect.width), 0, 1)
    onInspect(scale === 'band' ? Math.min(last, Math.floor(ratio * count)) : Math.round(ratio * last))
  }
  return (
    <div
      role="slider"
      className={'ah-chart-cursor ' + className}
      style={style}
      aria-label={label}
      aria-valuetext={valueText}
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={current + 1}
      tabIndex={0}
      onFocus={() => onInspect(current)}
      onBlur={() => onInspect(null)}
      onClick={(e) => locate(e.currentTarget, e.clientX)}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse') locate(e.currentTarget, e.clientX)
      }}
      onPointerLeave={(e) => {
        if (e.currentTarget.ownerDocument.activeElement !== e.currentTarget) onInspect(null)
      }}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return
        const next: Record<string, number> = {
          ArrowLeft: current - 1,
          ArrowRight: current + 1,
          ArrowUp: current + 1,
          ArrowDown: current - 1,
          Home: 0,
          End: last,
          PageUp: current + 10,
          PageDown: current - 10,
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          onInspect(null)
          return
        }
        if (!Object.hasOwn(next, e.key)) return
        e.preventDefault()
        onInspect(clamp(next[e.key], 0, last))
      }}
    >
      {children}
    </div>
  )
}
