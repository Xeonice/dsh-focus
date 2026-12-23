'use client'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton, EmptyState } from './core.js'
import { useValue } from './shared.js'

const dateKey = (date: Date) => date.toISOString().slice(0, 10)
const dayFor = (key: string) => new Date(key + 'T00:00:00Z')
const shift = (d: Date, days: number) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days))
function localToday() {
  const now = new Date()
  return dateKey(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())))
}
function valid(key: string) {
  return /^\d{4}-\d\d-\d\d$/.test(key) && !Number.isNaN(dayFor(key).getTime()) && dateKey(dayFor(key)) === key
}
function offsetMonth(date: Date, by: number) {
  const y = date.getUTCFullYear(),
    m = date.getUTCMonth() + by
  return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())))
}

export type CalendarProps = {
  /** 月历所表示的对象。 */
  label: string
  /** 受控日期，格式 YYYY-MM-DD。 */
  value?: string
  /** 初始日期，缺省时为本地今天。 */
  defaultValue?: string
  /** 选择时返回自然日。 */
  onChange?: (date: string) => void
  /** 含有事件的日期，使用相同格式。 */
  marked?: readonly string[]
}
/** 按月浏览有计划或事件的日期，选择一个自然日。 展示事件分布用月历，单字段录入用 DatePicker。 */
export function Calendar({
  label,
  value,
  defaultValue = localToday(),
  onChange,
  marked = [],
}: CalendarProps) {
  const [raw, choose] = useValue(value, defaultValue, onChange)
  const selected = valid(raw) ? raw : localToday()
  const [cursor, point] = useState(selected)
  const root = useRef<HTMLDivElement>(null),
    focusing = useRef(false)
  useLayoutEffect(() => {
    if (focusing.current) {
      root.current?.querySelector<HTMLButtonElement>('[data-day="' + cursor + '"]')?.focus()
      focusing.current = false
    }
  }, [cursor])
  useEffect(() => point(selected), [selected])
  const at = dayFor(cursor),
    year = at.getUTCFullYear(),
    month = at.getUTCMonth()
  const start = new Date(Date.UTC(year, month, 1)),
    skip = (start.getUTCDay() + 6) % 7,
    days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  function go(to: Date, focus = false) {
    const key = dateKey(to)
    focusing.current = focus && key !== cursor
    point(key)
  }
  return (
    <div className="ah-kit ah-calendar" role="group" aria-label={label} ref={root}>
      <div>
        <IconButton size="sm" label="上个月" onClick={() => go(offsetMonth(at, -1))}>
          <ChevronLeft size={15} />
        </IconButton>
        <strong aria-live="polite">
          {year} 年 {month + 1} 月
        </strong>
        <IconButton size="sm" label="下个月" onClick={() => go(offsetMonth(at, 1))}>
          <ChevronRight size={15} />
        </IconButton>
      </div>
      <div>
        {Array.from('一二三四五六日').map((x) => (
          <span aria-hidden="true" key={x}>
            {x}
          </span>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = shift(start, i),
            key = dateKey(date)
          return (
            <button
              key={key}
              type="button"
              data-day={key}
              style={i === 0 ? { gridColumnStart: skip + 1 } : undefined}
              tabIndex={key === cursor ? 0 : -1}
              aria-label={
                year +
                ' 年 ' +
                (month + 1) +
                ' 月 ' +
                (i + 1) +
                ' 日' +
                (marked.includes(key) ? '，有事件' : '')
              }
              aria-pressed={key === selected}
              aria-current={key === localToday() ? 'date' : undefined}
              onClick={() => {
                point(key)
                choose(key)
              }}
              onKeyDown={(e) => {
                const delta = (
                  { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 } as Record<string, number>
                )[e.key]
                const next = delta
                  ? shift(date, delta)
                  : e.key === 'Home'
                    ? start
                    : e.key === 'End'
                      ? shift(start, days - 1)
                      : e.key === 'PageUp'
                        ? offsetMonth(date, -1)
                        : e.key === 'PageDown'
                          ? offsetMonth(date, 1)
                          : null
                if (next) {
                  e.preventDefault()
                  go(next, true)
                }
              }}
            >
              {i + 1}
              {marked.includes(key) && <i aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export type RecordListProps = {
  /** 集合名称。 */
  label: string
  /** 传入对象标识、标题、可选说明和操作。 */
  items: readonly { id: string; title: ReactNode; description?: ReactNode; action?: ReactNode }[]
  /** 没有记录时的提示与恢复入口。 */
  empty?: ReactNode
}
/** 顺序阅读少量带摘要或独立操作的资源。 按内容自然增高。迁移旧 List 时为每条记录提供稳定 id。 */
export function RecordList({ label, items, empty }: RecordListProps) {
  if (!items.length) return empty ?? <EmptyState title={'暂无' + label} />
  return (
    <ul className="ah-kit ah-records" aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <div>
            <strong>{item.title}</strong>
            {item.description && <div>{item.description}</div>}
          </div>
          {item.action}
        </li>
      ))}
    </ul>
  )
}

export type VirtualListProps = {
  /** 滚动区域名称和记录类型。 */
  label: string
  /** 定高、只读、单行文本，id 必须唯一。 */
  items: readonly { id: string; text: string }[]
  /** 视口高度，单位像素。 */
  height?: number
  /** 每行的固定像素高度，最小 28。 */
  rowHeight?: number
  /** 上下各预渲染的额外行数。 */
  overscan?: number
}
/** 只渲染视口及前后缓冲内的定高记录。 用于可按行读取的长日志，同时提供全量搜索或导出入口。 */
export function VirtualList({ label, items, height = 240, rowHeight = 36, overscan = 4 }: VirtualListProps) {
  const [top, set] = useState(0)
  const h = Math.max(28, rowHeight),
    viewport = Math.max(h, height),
    buffer = Math.max(0, Math.floor(overscan))
  const start = Math.max(0, Math.floor(Math.min(top, Math.max(0, items.length * h - viewport)) / h) - buffer)
  const end = Math.min(items.length, start + Math.ceil(viewport / h) + 2 * buffer + 1)
  if (!items.length) return <EmptyState title={'暂无' + label} />
  return (
    <div
      role="region"
      className="ah-kit ah-virtual"
      aria-label={label + '，共 ' + items.length + ' 条'}
      tabIndex={0}
      style={{ height: viewport }}
      onScroll={(e) => set(e.currentTarget.scrollTop)}
    >
      <ul aria-label={label} style={{ height: items.length * h, paddingBlockStart: start * h }}>
        {items.slice(start, end).map((r, i) => (
          <li key={r.id} aria-setsize={items.length} aria-posinset={start + i + 1} style={{ height: h }}>
            <span>{start + i + 1}</span>
            {r.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
