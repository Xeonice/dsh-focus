'use client'
import { useRef, type ReactNode } from 'react'
import { gapToken, clamp, useValue, type Gap } from './shared.js'

export type DividerProps = {
  /** 分段标题，不含操作时可省略。 */
  children?: ReactNode
  /** 在同一行工具间垂直分隔，不显示标题。 */
  vertical?: boolean
  /** 次级内容可使用虚线。 */
  dashed?: boolean
}
/** 区分相邻内容组，保持阅读顺序。 分区优先用间距，跨组时补一条细线。 */
export function Divider({ children, vertical = false, dashed = false }: DividerProps) {
  return (
    <div
      className="ah-kit ah-divider"
      data-dashed={dashed}
      role="separator"
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
    >
      {!vertical && children ? <span>{children}</span> : null}
    </div>
  )
}

export type FlexProps = {
  /** 按阅读顺序传入内容。 */
  children: ReactNode
  /** 默认 div。在按钮标签内仅排列图标和文本时用 span。 */
  as?: 'div' | 'span'
  /** 可选间距为 0、4、8、12、16、20、24、32px。 */
  gap?: Gap
  /** 按列排列内容。 */
  vertical?: boolean
  /** 空间不足时换行。横排默认开启，竖排默认保持单列。 */
  wrap?: boolean
  /** 交叉轴默认居中。纵向标题与说明用 start，等宽字段用 stretch。 */
  align?: 'center' | 'start' | 'end' | 'stretch' | 'baseline'
  /** 主轴上如何分配空白。 */
  justify?: 'start' | 'center' | 'end' | 'space-between'
  /** 用于定位组合。 */
  className?: string
}
/** 在一个方向上分配控件和信息的剩余空间。 让标题与操作两端对齐，窄屏允许操作换行。 */
export function Flex({
  children,
  as: Container = 'div',
  gap = 12,
  vertical = false,
  wrap,
  align = 'center',
  justify = 'start',
  className = '',
}: FlexProps) {
  return (
    <Container
      className={'ah-kit ah-flex ' + className}
      style={{
        display: Container === 'span' ? 'inline-flex' : 'flex',
        gap: gapToken(gap),
        flexDirection: vertical ? 'column' : 'row',
        flexWrap: (wrap ?? !vertical) ? 'wrap' : 'nowrap',
        alignItems: align,
        justifyContent: justify,
      }}
    >
      {children}
    </Container>
  )
}

export type GridProps = {
  /** 按阅读顺序传入内容。 */
  children: ReactNode
  /** 可用空间充足时的列数。 */
  columns?: number
  /** 单元格的建议最小像素宽度，窄容器自动减少列数。 */
  minWidth?: number
  /** 可选间距为 0、4、8、12、16、20、24、32px。 */
  gap?: Gap
}
/** 把同类信息排列为随容器变化的等宽列。 按最长字段设定最窄列宽，多组指标保持共用基线。 */
export function Grid({ children, columns = 3, minWidth = 120, gap = 12 }: GridProps) {
  const n = clamp(Math.floor(columns), 1, 24),
    g = gapToken(gap)
  return (
    <div
      className="ah-kit ah-grid"
      style={{
        display: 'grid',
        gap: g,
        gridTemplateColumns:
          'repeat(auto-fit,minmax(min(100%,max(' +
          Math.max(1, minWidth) +
          'px, (100% - ' +
          g +
          ' * ' +
          (n - 1) +
          ') / ' +
          n +
          ')),1fr))',
      }}
    >
      {children}
    </div>
  )
}

export type LayoutProps = {
  /** 按阅读顺序传入内容。 */
  children: ReactNode
  /** 顶部导航或标题。 */
  header?: ReactNode
  /** 次级导航，窄屏移至内容上方。 */
  sidebar?: ReactNode
  /** 底部操作或版权说明。 */
  footer?: ReactNode
  /** 侧栏的像素宽度。 */
  sidebarWidth?: number
}
/** 定义顶栏、侧栏、内容与底部区的相对位置。 壳层放项目和环境，内容标题说明当前对象。 */
export function Layout({ header, sidebar, children, footer, sidebarWidth = 216 }: LayoutProps) {
  return (
    <div className="ah-kit ah-layout">
      {header && <div>{header}</div>}
      <div className="ah-layout-row">
        {sidebar && <div style={{ flexBasis: Math.max(96, sidebarWidth) }}>{sidebar}</div>}
        <div>{children}</div>
      </div>
      {footer && <div>{footer}</div>}
    </div>
  )
}

export type MasonryProps = {
  /** 可按列阅读的独立区块。 */
  items: readonly ReactNode[]
  /** 最大列数，受容器宽度限制。 */
  columns?: number
  /** 建议列宽，单位像素。 */
  minWidth?: number
  /** 可选间距为 0、4、8、12、16、20、24、32px。 */
  gap?: Gap
}
/** 把高度不一的预览按列自然排布。 用于没有严格先后关系的产物或资源摘要。 */
export function Masonry({ items, columns = 3, minWidth = 160, gap = 12 }: MasonryProps) {
  return (
    <div
      className="ah-kit ah-masonry"
      style={{
        columnCount: clamp(Math.floor(columns), 1, 12),
        columnWidth: Math.max(1, minWidth),
        columnGap: gapToken(gap),
      }}
    >
      {items.map((node, i) => (
        <div key={i} style={{ breakInside: 'avoid', paddingBlockEnd: gapToken(gap) }}>
          {node}
        </div>
      ))}
    </div>
  )
}

export type SpaceProps = {
  /** 按阅读顺序传入内容。 */
  children: ReactNode
  /** 可选间距为 0、4、8、12、16、20、24、32px。 */
  gap?: Gap
  /** 改为纵向间隔。 */
  vertical?: boolean
  /** 为局部工具组设置排版位置。 */
  className?: string
}
/** 为一组相邻操作或标签提供固定间距。 同类动作紧邻，不同组增大间距或用 Divider。 */
export function Space({ children, gap = 8, vertical = false, className }: SpaceProps) {
  return (
    <Flex className={className} gap={gap} vertical={vertical} align={vertical ? 'stretch' : 'center'}>
      {children}
    </Flex>
  )
}

export type ResizeHandleProps = {
  /** 说明分隔条调节的区域。 */
  label: string
  /** 正在调整的面板 ID。 */
  controls?: string
  /** 当前宽度。 */
  value: number
  /** 下限，与 value 使用相同单位。 */
  min: number
  /** 上限，与 value 使用相同单位。 */
  max: number
  /** 按 Enter 或双击恢复的宽度。 */
  defaultValue: number
  /** 键盘调节的步长，默认 8。 */
  step?: number
  /** 像素用于独立侧栏，百分比用于平分容器。 */
  unit?: 'px' | '%'
  /** 返回已限制在可用范围内的宽度。 */
  onChange: (width: number) => void
  /** 用于定位拖动区域。 */
  className?: string
}
/** 键盘和拖动共用同一宽度范围。独立侧栏按拖动距离更新宽度，Splitter 按父容器的可用宽度换算百分比。 */
export function ResizeHandle({
  label,
  controls,
  value,
  min,
  max,
  defaultValue,
  unit = 'px',
  step = 8,
  onChange,
  className = '',
}: ResizeHandleProps) {
  const start = useRef({ x: 0, width: 0 })
  const adjust = (width: number) => onChange(clamp(Math.round(width), min, max))
  return (
    <div
      tabIndex={0}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-controls={controls}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={value + unit}
      className={'ah-resize-handle ' + className}
      title="拖动调整宽度，双击复位"
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return
        start.current = { x: e.clientX, width: value }
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.focus()
      }}
      onPointerMove={(e) => {
        const el = e.currentTarget
        if (!el.hasPointerCapture(e.pointerId)) return
        const rtl = getComputedStyle(el).direction === 'rtl'
        if (unit === 'px') return adjust(start.current.width + (e.clientX - start.current.x) * (rtl ? -1 : 1))
        const box = el.parentElement!.getBoundingClientRect()
        const percent =
          ((e.clientX - box.left - el.offsetWidth / 2) * 100) / Math.max(1, box.width - el.offsetWidth)
        adjust(rtl ? 100 - percent : percent)
      }}
      onDoubleClick={() => adjust(defaultValue)}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
        const by = getComputedStyle(e.currentTarget).direction === 'rtl' ? -step : step
        const next: Record<string, number> = {
          ArrowLeft: value - by,
          ArrowRight: value + by,
          Home: min,
          End: max,
          Enter: defaultValue,
        }
        if (Object.hasOwn(next, e.key)) {
          e.preventDefault()
          adjust(next[e.key])
        }
      }}
    />
  )
}

export type SplitterProps = {
  /** 说明调节哪些区域之间的比例。 */
  label: string
  /** 左侧面板的内容。 */
  first: ReactNode
  /** 右侧面板的内容。 */
  second: ReactNode
  /** 第一块面板的受控宽度百分比。 */
  value?: number
  /** 首次展示的宽度百分比，默认 40。 */
  defaultValue?: number
  /** 最小百分比，默认 20。 */
  min?: number
  /** 最大百分比，默认 80。 */
  max?: number
  /** 拖动或键盘调整后返回实际比例。 */
  onChange?: (value: number) => void
}
/** 由用户调节两个并列面板的宽度比例。 为两侧保留阅读下限。双击分隔条可恢复，窄屏另用单栏。 */
export function Splitter({
  label,
  first,
  second,
  value,
  defaultValue = 40,
  min = 20,
  max = 80,
  onChange,
}: SplitterProps) {
  const [raw, set] = useValue(value, defaultValue, onChange)
  const low = clamp(min, 5, 90),
    high = clamp(max, low + 1, 95),
    size = clamp(raw, low, high)
  return (
    <div
      className="ah-kit ah-splitter"
      style={{
        gridTemplateColumns: 'minmax(0,' + size + 'fr) var(--ah-target-min) minmax(0,' + (100 - size) + 'fr)',
      }}
    >
      <div>{first}</div>
      <ResizeHandle
        label={label}
        value={size}
        min={low}
        max={high}
        unit="%"
        step={5}
        defaultValue={defaultValue}
        onChange={set}
      />
      <div>{second}</div>
    </div>
  )
}
