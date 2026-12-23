'use client'
import type { ComponentType, ReactNode, SVGProps } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  BookOpen,
  Box,
  CalendarDays,
  ChartNoAxesColumn,
  ChartNoAxesCombined,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  CircleCheck,
  CircleHelp,
  Clock3,
  Code2,
  CodeXml,
  Copy,
  CornerDownLeft,
  Cpu,
  Database,
  Download,
  Expand,
  ExternalLink,
  FileCheck2,
  FileClock,
  FileSearch,
  FileText,
  GitBranch,
  GitPullRequestArrow,
  Globe,
  Hash,
  History,
  House,
  Inbox,
  Layers,
  LayoutGrid,
  Link,
  Link2,
  ListFilter,
  Lock,
  LockKeyhole,
  Menu,
  Moon,
  Network,
  PanelLeft,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Ruler,
  Search,
  Settings,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  SquareTerminal,
  Sun,
  TestTubeDiagonal,
  Timer,
  Waypoints,
  X,
} from 'lucide-react'
import { IconButton } from './core.js'

// Keep the icon implementation private. Consumers need only the public name
// union and React SVG types, including when type checking the installed package.
function glyphs<K extends string>(
  entries: Record<K, ComponentType<SVGProps<SVGSVGElement> & { size?: number }>>,
) {
  return entries
}
const symbols = glyphs({
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  BookOpen,
  Box,
  CalendarDays,
  ChartNoAxesColumn,
  ChartNoAxesCombined,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  CircleCheck,
  CircleHelp,
  Clock3,
  Code2,
  CodeXml,
  Copy,
  CornerDownLeft,
  Cpu,
  Database,
  Download,
  Expand,
  ExternalLink,
  FileCheck2,
  FileClock,
  FileSearch,
  FileText,
  GitBranch,
  GitPullRequestArrow,
  Globe,
  Hash,
  History,
  House,
  Inbox,
  Layers,
  LayoutGrid,
  Link,
  Link2,
  ListFilter,
  Lock,
  LockKeyhole,
  Menu,
  Moon,
  Network,
  PanelLeft,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Ruler,
  Search,
  Settings,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  SquareTerminal,
  Sun,
  TestTubeDiagonal,
  Timer,
  Waypoints,
  X,
})

export type IconProps = {
  /** 使用对应动作的图标名，完整列表见 Icon.names。 */
  name: keyof typeof symbols
  /** 图形边长，和相邻文字对齐。 */
  size?: number
  /** 用于在工具栏内对齐或旋转，保留当前文字颜色。 */
  className?: string
  /** 独立传达信息时提供含义，旁边已有文本则省略。 */
  label?: string
}
/** 用统一轮廓表达常用动作。 保留文字作为主要说明，独立图形用 label 补足含义。 */
export function Icon({ name, size = 16, label, className }: IconProps) {
  const Glyph = symbols[name]
  return (
    <Glyph
      data-ah-icon={name}
      className={className}
      size={size}
      strokeWidth={1.7}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    />
  )
}

// A single registry drives both the public names and the interactive gallery.
Icon.names = Object.freeze(Object.keys(symbols) as IconProps['name'][])

export type FloatButtonProps = {
  /** 浮动操作的可访问名称。 */
  label: string
  /** 简洁图标，默认为向上箭头。 */
  icon?: ReactNode
  /** 固定在视口末端，放在局部工具栏或示例中时关闭。 */
  fixed?: boolean
  /** 触发回调，省略时返回页面顶部。 */
  onClick?: () => void
  /** 暂时禁止操作。 */
  disabled?: boolean
}
/** 在长页面提供跨区可用的快捷动作。 一页保留一个常用且可恢复的操作，避开底部提交区。 */
export function FloatButton({ label, icon, fixed = false, onClick, disabled }: FloatButtonProps) {
  return (
    <IconButton
      label={label}
      className="ah-float"
      variant="primary"
      data-fixed={fixed}
      disabled={disabled}
      onClick={(event) => {
        if (onClick) onClick()
        else {
          const doc = event.currentTarget.ownerDocument
          let parent = event.currentTarget.parentElement
          while (parent && parent !== doc.body) {
            if (
              parent.scrollHeight > parent.clientHeight &&
              /^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)
            ) {
              parent.scrollTo({ top: 0, behavior: 'instant' })
              return
            }
            parent = parent.parentElement
          }
          doc.defaultView?.scrollTo({ top: 0, behavior: 'instant' })
        }
      }}
    >
      {icon ?? <Icon name="ArrowUp" size={18} />}
    </IconButton>
  )
}

export type TypographyProps = {
  /** 选择符合文档层级的原生元素。 */
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'code' | 'a'
  /** 正文与辅助说明两个层次。 */
  tone?: 'primary' | 'secondary'
  /** 带有语义的标题、段落、标识符或链接。 */
  children: ReactNode
  /** 链接目的地，提供后使用 a 元素。 */
  href?: string
  /** 交由宿主控制排版位置。 */
  className?: string
  /** 用于页内定位和标注对应区域。 */
  id?: string
  /** 需要新标签页打开时指定。 */
  target?: '_blank' | '_self' | '_top'
  /** 操作型链接复用主按钮外观。 */
  action?: boolean
}
/** 用文档层级、字重与行高区分标题、正文和辅助信息。 同页从一级标题开始，资源 ID 使用等宽字。 */
export function Typography({
  as = 'p',
  children,
  tone = 'primary',
  href,
  className = '',
  id,
  target,
  action = false,
}: TypographyProps) {
  const Tag = href ? 'a' : as
  return (
    <Tag
      id={id}
      className={(action ? 'ah-button ' : 'ah-kit ah-type ') + className}
      data-variant={action ? 'primary' : undefined}
      data-size={action ? 'md' : undefined}
      target={target}
      rel={target === '_blank' ? 'noopener' : undefined}
      data-tone={tone}
      href={href}
    >
      {action ? <span className="ah-button-label">{children}</span> : children}
    </Tag>
  )
}
