'use client'
import { useId, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, X } from 'lucide-react'
import { Button, IconButton } from './core.js'
import { useValue } from './shared.js'

export type AvatarProps = {
  /** 组织分配的姓名缩写，省略时由姓名计算。 */
  initials?: string
  /** 姓名或组织名，提供读屏名称和后备缩写。 */
  name: string
  /** 已授权的头像地址。 */
  src?: string
  /** 头像边长，单位像素。 */
  size?: 24 | 32 | 40 | 48
  /** 组织标识可采用方形轮廓。 */
  square?: boolean
}
/** 用稳定的视觉标记辨认操作者或团队。 缺图时显示姓名缩写，审批记录旁同时保留全名。 */
export function Avatar({ name, src, size = 32, square = false, initials: abbreviation }: AvatarProps) {
  const [failed, fail] = useState<string>()
  const parts = name.trim().split(/\s+/)
  const initials = Array.from(parts.length > 1 ? parts.map((p) => p[0]).join('') : name)
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span
      role="img"
      aria-label={name}
      className="ah-kit ah-avatar"
      data-square={square}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {src && src !== failed ? <img src={src} alt="" onError={() => fail(src)} /> : abbreviation || initials}
    </span>
  )
}

export type BadgeProps = {
  /** 页面标题或导航内可使用低对比计数，避免与主要操作竞争。 */
  subtle?: boolean
  /** 数量所指的对象或状态。 */
  label: string
  /** 待处理对象的数量。 */
  count: number
  /** 显示上限，超出添加加号。 */
  limit?: number
  /** 零值是否仍占位显示。 */
  showZero?: boolean
  /** 与计数相关的图标或入口。 */
  children?: ReactNode
}
/** 在入口旁提示尚未处理的对象数量。 同一计数口径跟随当前项目或筛选范围。 */
export function Badge({ label, count, subtle, limit = 99, showZero = false, children }: BadgeProps) {
  const n = Math.max(0, Math.floor(count))
  return (
    <span className="ah-kit ah-badge" data-subtle={subtle}>
      {children}
      {n > 0 || showZero ? (
        <span role="status" aria-label={label + ' ' + n}>
          {n > limit ? limit + '+' : n}
        </span>
      ) : null}
    </span>
  )
}

export type CardProps = {
  /** 容器的布局类名。 */
  className?: string
  /** 作为内容分区时显示具有标题层级的标题。 */
  headingLevel?: 2 | 3
  /** 概括一个独立对象。 */
  title?: ReactNode
  /** 与对象直接相关的次要入口。 */
  extra?: ReactNode
  /** 正文或预览。 */
  children: ReactNode
  /** 底部操作或附注。 */
  footer?: ReactNode
  /** 高密度列表中缩减留白。 */
  compact?: boolean
}
/** 把同一对象的标题、关键信息与动作组织在一起。 一个容器讲清一个对象，重复内容保持字段次序一致。 */
export function Card({
  title,
  extra,
  children,
  footer,
  compact = false,
  className = '',
  headingLevel,
}: CardProps) {
  const Heading = headingLevel === 2 ? 'h2' : headingLevel === 3 ? 'h3' : 'strong'
  const Root = headingLevel ? 'section' : 'div'
  return (
    <Root className={'ah-kit ah-card ' + className} data-compact={compact}>
      {(title || extra) && (
        <div className="ah-card-top">
          <Heading>{title}</Heading>
          {extra}
        </div>
      )}
      <div className="ah-card-body">{children}</div>
      {footer && <div className="ah-card-foot">{footer}</div>}
    </Root>
  )
}

export type CollapseProps = {
  /** 可点击的折叠区名称。 */
  title: ReactNode
  /** 展开后可阅读或操作的内容。 */
  children: ReactNode
  /** 由外部控制的展开状态。 */
  open?: boolean
  /** 初次渲染时是否展开。 */
  defaultOpen?: boolean
  /** 返回下一次展开状态。 */
  onChange?: (open: boolean) => void
  /** 禁止改变展开状态。 */
  disabled?: boolean
  /** 作为目录分组时使用无边框外观。 */
  plain?: boolean
  /** 控制折叠区在父级中的位置。 */
  className?: string
}
/** 按需展开日志、补充条件或目录组。 标题先表达结论，保留内部表单与阅读状态。 */
export function Collapse({
  title,
  children,
  open,
  defaultOpen = false,
  onChange,
  disabled,
  plain = false,
  className = '',
}: CollapseProps) {
  const id = useId(),
    [expanded, toggle] = useValue(open, defaultOpen, onChange)
  return (
    <div className={'ah-kit ah-collapse ' + className} data-plain={plain}>
      <Button
        variant="quiet"
        aria-expanded={expanded}
        aria-controls={id}
        disabled={disabled}
        onClick={() => toggle(!expanded)}
      >
        {title}
        <ChevronDown aria-hidden="true" size={15} />
      </Button>
      <div id={id} hidden={!expanded}>
        {children}
      </div>
    </div>
  )
}

export type DescriptionsProps = {
  /** 容器的布局类名。 */
  className?: string
  /** 每项由字段名和对应内容组成。 */
  items: readonly { label: string; value: ReactNode }[]
  /** 宽屏最大列数。 */
  columns?: 1 | 2 | 3
  /** 说明这一组属性属于哪一个对象。 */
  label?: string
}
/** 以键值对展示单个对象的属性。 标识符可换行，缺失项说明未配置或不可见。 */
export function Descriptions({ items, columns = 2, label, className = '' }: DescriptionsProps) {
  return (
    <dl
      className={'ah-kit ah-descriptions ' + className}
      aria-label={label}
      style={{
        gridTemplateColumns:
          'repeat(auto-fit, minmax(min(100%, max(10rem, (100% - ( ' +
          columns +
          ' - 1 ) * var(--ah-space-16)) / ' +
          columns +
          ')), 1fr))',
      }}
    >
      {items.map((item, i) => (
        <div key={i}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export type StatisticProps = {
  /** 说明指标名称和统计范围。 */
  label: string
  /** 原始数值，缺失时传 null。 */
  value: number | null
  /** 保留的小数位数。 */
  precision?: number
  /** 单位或量纲。 */
  suffix?: string
  /** 数字格式语言，默认 zh-CN。 */
  locale?: string
  /** 统计口径、时间窗口或缺失原因。 */
  hint?: string
}
/** 突出一项有明确统计口径的关键数值。 时间、单位和小数位在同组内保持一致。 */
export function Statistic({ label, value, precision = 0, suffix, locale = 'zh-CN', hint }: StatisticProps) {
  const digits = Math.max(0, Math.min(12, Math.floor(precision)))
  return (
    <div className="ah-kit ah-statistic">
      <span>{label}</span>
      <strong>
        {value !== null && Number.isFinite(value) ? (
          <>
            {new Intl.NumberFormat(locale, {
              minimumFractionDigits: digits,
              maximumFractionDigits: digits,
            }).format(value)}
            {suffix && <small> {suffix}</small>}
          </>
        ) : (
          <span>暂无数据</span>
        )}
      </strong>
      {hint && <small>{hint}</small>}
    </div>
  )
}

export type TagProps = {
  /** 标签在所在区域的布局类名。 */
  className?: string
  /** 仅在生产环境或高风险操作旁使用 danger。 */
  tone?: 'neutral' | 'danger'
  /** 简短类别或筛选条件。 */
  children: ReactNode
  /** 出现移除按钮，仅在触发时通知父级。 */
  onRemove?: () => void
  /** 名称中包含被移除的条件。 */
  removeLabel?: string
  /** 使用轮廓外观。 */
  outlined?: boolean
}
/** 用低权重短标签表达分类或可移除的筛选条件。 多选条件要明确每个标签会取消的限制。 */
export function Tag({
  children,
  className = '',
  tone = 'neutral',
  onRemove,
  removeLabel,
  outlined = false,
}: TagProps) {
  return (
    <span className={('ah-kit ah-tag ' + className).trim()} data-tone={tone} data-outlined={outlined}>
      {children}
      {onRemove && (
        <IconButton
          size="sm"
          label={removeLabel ?? '移除' + (typeof children === 'string' ? children : '条件')}
          onClick={onRemove}
        >
          <X size={13} />
        </IconButton>
      )}
    </span>
  )
}

export type TimelineProps = {
  /** 按事件顺序传入标题、本地时间和必要证据。带 onSelect 的整行可打开详情，此时 detail 仅接受文本。 */
  items: readonly ({
    id?: string
    title: string
    time?: string
    timeTitle?: string
  } & ({ onSelect?: undefined; detail?: ReactNode } | { onSelect: () => void; detail?: string }))[]
  /** 事件流名称。 */
  label?: string
  /** 将最新事件放在最前，保留原始数据顺序。 */
  reverse?: boolean
}
/** 按时间追溯执行和审批中的关键事实。 仅记录已经发生的事件，跨时区时标明时区。 */
export function Timeline({ items, label = '事件记录', reverse = false }: TimelineProps) {
  return (
    <ol className="ah-kit ah-timeline" aria-label={label}>
      {(reverse ? [...items].reverse() : items).map((item, i) => (
        <li
          key={item.id ?? (reverse ? items.length - 1 - i : i)}
          data-action={item.onSelect ? true : undefined}
        >
          {item.onSelect ? (
            <Button size="sm" variant="quiet" onClick={item.onSelect}>
              <span className="ah-timeline-entry">
                <strong>{item.title}</strong>
                {item.detail && <small>{item.detail}</small>}
              </span>
              {item.time && <small title={item.timeTitle}>{item.time}</small>}
              <ChevronRight size={14} aria-hidden="true" />
            </Button>
          ) : (
            <>
              <strong>{item.title}</strong>
              {item.time && <span title={item.timeTitle}>{item.time}</span>}
              {item.detail && <div>{item.detail}</div>}
            </>
          )}
        </li>
      ))}
    </ol>
  )
}
