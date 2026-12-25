'use client'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Button,
  CodeDiff,
  DataTable,
  EmptyState,
  Field,
  IconButton,
  Link,
  Notice,
  Queue,
  SplitView,
  type Column,
  type DiffLine,
  type QueueItemData,
  type SortOrder,
} from './core.js'
import { Icon } from './general.js'
import { Pagination } from './navigation.js'
import { onQueueFocus, revealQueueRow, useValue } from './shared.js'

export type PageHeaderProps = {
  /** 当前页的唯一主标题。 */
  title: ReactNode
  /** 标题旁的状态或计数。 */
  tag?: ReactNode
  /** 标题下方的说明、对象标识和元数据。 */
  desc?: ReactNode
  /** 页面操作，重要操作排在最后。 */
  tools?: ReactNode
  /** 返回链接的可见名称与地址，保留原查询上下文。 */
  back?: readonly [label: string, href: string]
}
/** 在内容区统一呈现标题、返回路径和页面操作。应用级工具使用 AppShell。 */
export function PageHeader({ title, desc, tools, tag, back }: PageHeaderProps) {
  return (
    <header className="ah-page-header" data-kijun-region="pageHeader">
      {back && (
        <Link variant="block" data-kijun-region="back" className="app-back" href={back[1]}>
          <Icon name="ArrowLeft" size={15} />
          {back[0]}
        </Link>
      )}
      <div className={'page-head app-head' + (desc ? ' app-described' : '')}>
        <div className="app-heading">
          <div className="app-title" data-kijun-region="title">
            <h1 tabIndex={-1}>{title}</h1>
            {tag}
          </div>
          {desc && <div className="app-desc">{desc}</div>}
        </div>
        {tools && <div className="page-actions">{tools}</div>}
      </div>
    </header>
  )
}

export type RecordBrowserProps = {
  /** 列表的名称。 */
  label: string
  /** 当前记录摘要的名称。 */
  panelLabel: string
  /** 已过滤的记录，当前页内 ID 必须唯一。 */
  items: readonly QueueItemData[]
  /** 当前记录标识。无效选择不会退回展示上一条摘要。 */
  value?: string
  /** 选择后由项目更新 value。 */
  onChange: (id: string) => void
  /** 筛选与查询操作。 */
  tools?: ReactNode
  /** 匹配数为零时提供原因和恢复操作。 */
  empty?: ReactNode
  /** 可选的摘要区深链标识。 */
  panelId?: string
  /** 从详情返回到列表时，恢复所选行的键盘焦点。仅首次挂载生效。 */
  restoreFocus?: boolean
  /** 应用提供的摘要和完整详情链接。 */
  children: ReactNode
}
/** 用于逐条浏览和查看对象摘要。查询与选中值由业务项目维护。 */
export function RecordBrowser({
  label,
  panelLabel,
  items,
  value,
  onChange,
  tools,
  empty,
  panelId,
  restoreFocus = false,
  children,
}: RecordBrowserProps) {
  const generated = useId()
  const id = panelId ?? generated
  const list = useRef<HTMLElement>(null)
  const panel = useRef<HTMLElement>(null)
  const returning = useRef(restoreFocus)
  const active = items.find((row) => row.id === value)
  useLayoutEffect(() => {
    const node = panel.current
    if (node) node.scrollTop = 0
  }, [value])
  useLayoutEffect(() => {
    const nav = list.current
    const selected = nav?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')
    if (nav && selected) revealQueueRow(nav, selected)
  }, [value, items])
  useEffect(() => {
    const selected = list.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')
    if (selected && returning.current) {
      returning.current = false
      selected.focus({ preventScroll: true })
      selected.scrollIntoView({ block: 'nearest' })
    }
  }, [value])
  return (
    <div className="ah-record-browser" data-kijun-region="records">
      {tools && <div className="app-tools">{tools}</div>}
      {items.length === 0 ? (
        (empty ?? <EmptyState title="没有匹配的记录" />)
      ) : (
        <SplitView
          className="ws-directory"
          panelId={id}
          panelRef={panel}
          label={panelLabel}
          queue={
            <nav aria-label={label} ref={list} onFocusCapture={onQueueFocus}>
              <Queue
                label={label}
                controls={id}
                items={items}
                value={active?.id ?? ''}
                onChange={onChange}
                statusPlacement="end"
              />
            </nav>
          }
        >
          {active ? (
            children
          ) : (
            <div data-kijun-region="noSelection">
              <EmptyState title="选择一条记录查看摘要" />
            </div>
          )}
        </SplitView>
      )}
    </div>
  )
}

export type QueryState = { query: string; page: number; sort?: SortOrder }
export type QueryTableProps<T> = {
  /** 可访问表名。 */
  caption: string
  /** 搜索框标签。 */
  searchLabel: string
  /** 输入提示。 */
  placeholder?: string
  /** 本地全量数据或服务端已完成分页的数据。 */
  rows: readonly T[]
  /** 稳定行标识。 */
  rowKey: (row: T) => string
  /** 表格列，使用 sortable 显示排序操作。 */
  columns: readonly Column<T>[]
  /** 每页行数，默认 10。 */
  pageSize?: number
  /** 受控查询状态。查询或排序变化会请求第一页。 */
  value?: QueryState
  /** 非受控初始值。 */
  defaultValue?: QueryState
  /** 返回完整的下一次查询，远程模式由应用请求数据。 */
  onChange?: (next: QueryState) => void
  /** 传入服务端总条数后，不在浏览器重复过滤、排序或切片。 */
  remote?: { total: number }
  /** 本地匹配，省略时仅搜索行键。 */
  matches?: (row: T, query: string) => boolean
  /** 本地排序比较函数，按升序定义。省略时按照列键取原始字段。 */
  compare?: (a: T, b: T, key: string) => number
  /** 正在加载时不显示旧查询结果。 */
  loading?: boolean
  /** 当前查询错误，和无匹配分开呈现。 */
  error?: string
  /** 请求失败后的重试动作。 */
  onRetry?: () => void
  /** 无匹配时的提示。 */
  emptyTitle?: string
  /** 附加查询操作。 */
  tools?: ReactNode
}
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
/** 在同一查询范围内搜索、排序和翻页，数据请求留在应用中。 */
export function QueryTable<T>({
  caption,
  searchLabel,
  placeholder,
  rows,
  rowKey,
  columns,
  pageSize = 10,
  value,
  defaultValue,
  onChange,
  remote,
  matches,
  compare,
  loading = false,
  error,
  onRetry,
  emptyTitle = '没有匹配的记录',
  tools,
}: QueryTableProps<T>) {
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const pending = useRef<'retry' | 'sort' | 'page' | null>(null)
  // Loading removes the table, pagination and retry button. Keep a keyboard
  // anchor until the result arrives, without moving focus after the user left.
  useLayoutEffect(() => {
    const host = results.current
    const action = pending.current
    if (!host || !action) return
    const { activeElement, body } = host.ownerDocument
    if (activeElement !== body && activeElement !== host) {
      if (!host.contains(activeElement)) pending.current = null
      return
    }
    if (loading) {
      if (activeElement !== host) host.focus()
      return
    }
    pending.current = null
    const selector = error
      ? 'button'
      : action === 'page'
        ? 'nav button[aria-current="page"]'
        : action === 'sort'
          ? 'th[aria-sort] button'
          : '[role="region"]'
    const target = host.querySelector<HTMLElement>(selector) ?? input.current
    target?.focus()
  })
  const [state, set] = useValue(value, defaultValue ?? { query: '', page: 1 }, onChange)
  const size = Math.max(1, Math.floor(pageSize) || 1)
  const query = state.query.trim()
  const sort = state.sort
  const matched =
    remote || !query
      ? rows
      : rows.filter((row) =>
          matches ? matches(row, query) : rowKey(row).toLowerCase().includes(query.toLowerCase()),
        )
  const total = remote?.total ?? matched.length
  const page = Math.min(Math.max(1, Math.trunc(state.page) || 1), Math.max(1, Math.ceil(total / size)))
  const ordered =
    remote || !sort
      ? matched
      : matched.toSorted((a, b) => {
          const compareByKey = () =>
            collator.compare(String(a[sort.key as keyof T] ?? ''), String(b[sort.key as keyof T] ?? ''))
          return (compare?.(a, b, sort.key) ?? compareByKey()) * (sort.direction === 'ascending' ? 1 : -1)
        })
  const visible = remote ? rows : ordered.slice((page - 1) * size, page * size)
  const change = (query: string) => set({ ...state, query, page: 1 })
  const clear = () => {
    change('')
    input.current?.focus()
  }
  return (
    <div className="ah-query-table" data-kijun-region="queryTable">
      <div className="ah-query-tools">
        <Field
          ref={input}
          type="search"
          label={searchLabel}
          placeholder={placeholder}
          value={state.query}
          onChange={(e) => change(e.target.value)}
        />
        {state.query && <Button onClick={clear}>清空查询</Button>}
        {tools}
      </div>
      <div
        className="ah-query-results"
        ref={results}
        role="group"
        aria-label={caption}
        tabIndex={-1}
        onBlurCapture={(event) => {
          if (
            event.target === event.currentTarget ||
            (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          )
            pending.current = null
        }}
      >
        {loading ? (
          <Notice live="polite" title="正在加载记录" />
        ) : error ? (
          <Notice
            tone="error"
            title="查询失败"
            live="assertive"
            action={
              onRetry && (
                <Button
                  onClick={() => {
                    pending.current = 'retry'
                    onRetry()
                  }}
                >
                  重试
                </Button>
              )
            }
          >
            {error}
          </Notice>
        ) : (
          <>
            <DataTable
              caption={caption}
              columns={columns}
              rowKey={rowKey}
              rows={visible}
              sort={sort}
              onSort={(next) => {
                pending.current = 'sort'
                set({ ...state, sort: next, page: 1 })
              }}
              empty={<EmptyState title={emptyTitle} />}
            />
            {total > 0 && (
              <Pagination
                page={page}
                total={total}
                pageSize={size}
                onChange={(next) => {
                  pending.current = 'page'
                  set({ ...state, page: next })
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}

export type EvidenceBlockProps = {
  /** 内容名称，如文件路径、命令或检查阶段。 */
  title: string
  /** 脱敏文本、已计算的差异行或静态日志。 */
  text: string | readonly DiffLine[]
  /** 文本按原文、日志或差异显示，差异行数组始终交给 CodeDiff。 */
  format?: 'text' | 'log' | 'diff'
  /** 差异中是否显示行号。 */
  lineNumbers?: boolean
  /** 是否提供复制按钮。 */
  copyable?: boolean
  /** 可选的复制实现，拒绝的 Promise 将触发手动复制提示。 */
  onCopy?: (text: string) => Promise<void> | void
}
/** 将核对材料限制在独立的可滚动区域内，保留换行和复制反馈。 */
export function EvidenceBlock({
  title,
  text,
  format = 'text',
  lineNumbers = false,
  copyable = true,
  onCopy,
}: EvidenceBlockProps) {
  const scope = useRef<HTMLDivElement>(null)
  const [result, report] = useState<'pending' | 'copied' | 'failed'>()
  const seq = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const raw =
    typeof text === 'string'
      ? text
      : text
          .map((line) => (line.kind === 'add' ? '+' : line.kind === 'remove' ? '-' : ' ') + line.text)
          .join('\n')
  const lines =
    typeof text !== 'string'
      ? text
      : format === 'diff'
        ? text.split('\n').map((line): DiffLine => {
            const kind = line.startsWith('+') ? 'add' : line.startsWith('-') ? 'remove' : 'context'
            return { kind, text: kind === 'context' ? line : line.slice(1) }
          })
        : null
  useLayoutEffect(() => {
    const pre = scope.current?.querySelector('pre')
    if (!pre) return
    pre.scrollTop = 0
    pre.scrollLeft = 0
    const check = () => {
      if (pre.scrollHeight > pre.clientHeight + 1 || pre.scrollWidth > pre.clientWidth + 1) pre.tabIndex = 0
      else pre.removeAttribute('tabindex')
    }
    const observer = new ResizeObserver(check)
    observer.observe(pre)
    if (pre.firstElementChild) observer.observe(pre.firstElementChild)
    check()
    return () => observer.disconnect()
  }, [raw, format, title, lineNumbers])
  useEffect(() => {
    report(undefined)
    return () => {
      seq.current++
      clearTimeout(timer.current)
    }
  }, [raw, title])
  async function copy() {
    const token = ++seq.current
    clearTimeout(timer.current)
    report('pending')
    try {
      if (onCopy) await onCopy(raw)
      else await navigator.clipboard.writeText(raw)
      if (token !== seq.current) return
      report('copied')
      timer.current = setTimeout(() => report(undefined), 1800)
    } catch {
      if (token === seq.current) report('failed')
    }
  }
  const action = copyable && (
    <IconButton size="sm" onClick={copy} label={'复制' + title} title="复制" loading={result === 'pending'}>
      <Icon name={result === 'copied' ? 'Check' : 'Copy'} size={14} />
    </IconButton>
  )
  return (
    <div className="ah-evidence" data-kijun-region="evidence" ref={scope}>
      {lines ? (
        <CodeDiff label={title} actions={action} lines={lines} lineNumbers={lineNumbers} />
      ) : (
        <figure className="app-code" data-format={format}>
          <figcaption>
            <span>{title}</span>
            {action}
          </figcaption>
          <pre>
            <code>{raw}</code>
          </pre>
        </figure>
      )}
      <span role="status" className={result === 'failed' ? 'ah-copy-error' : 'ah-sr'}>
        {result === 'failed' ? '复制失败，请选择文本手动复制。' : result === 'copied' ? '已复制' : ''}
      </span>
    </div>
  )
}
