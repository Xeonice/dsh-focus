'use client'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Button, EmptyState, Field, Queue, SplitView, type QueueProps } from './core.js'
import { Icon } from './general.js'
import { onQueueFocus } from './shared.js'

export type QueuePageProps = {
  /** 列表标题，渲染为 h1。 */
  title: string
  /** 队列的可访问名称，省略时使用标题。 */
  label?: string
  /** 当前范围的总数，默认取 items 长度。 */
  count?: number
  /** 标题右侧的创建操作。 */
  action?: ReactNode
  /** 项目、身份等选择范围的稳定键。 */
  scopeKey: string
  /** 已筛选的条目，按 id 关联详情。 */
  items: QueueProps['items']
  /** 当前对象标识。没有合法选择时不显示旧详情。 */
  value?: string
  /** 由项目确认选择变更。 */
  onChange: (value: string) => void
  /** 搜索输入的完整名称。 */
  searchLabel: string
  /** 搜索词，过滤及远程请求由项目处理。 */
  query: string
  /** 更新搜索词。 */
  onQueryChange: (query: string) => void
  /** 可选的筛选控件。一个跟在搜索框右侧，放不下时换到下一行。多个直接并排传入，会在搜索框下方另起一行。Dropdown 省略 children 时，按钮直接显示当前选项。 */
  filters?: ReactNode
  /** 无匹配时清除项目持有的查询和筛选。 */
  onClear?: () => void
  /** 无匹配时的标题。 */
  emptyTitle?: string
  /** 面板空态标题。 */
  emptyDetail?: string
  /** 列表分组及标题，遵循 Queue 的顺序。标题传文字时渲染为 h2，也可以传标题元素。 */
  groups?: QueueProps['groups']
  /** 状态与副标题同行、行末或由分组标题说明。 */
  statusPlacement?: QueueProps['statusPlacement']
  /** 用户已启用单字母快捷键时允许 J/K。 */
  shortcuts?: boolean
  /** 队列下方的键盘提示或入口。 */
  footer?: ReactNode
  /** 详情区域可访问名称。 */
  panelLabel: string
  /** 可选的外部深链目标，默认生成唯一标识。 */
  panelId?: string
  /** 显式恢复位置或定位到当前面板内的锚点。只在指定对象上生效。 */
  position?: { scopeKey: string; value: string; top?: number; anchorId?: string }
  /** 已选中对象的详情及操作。 */
  children: ReactNode
}

/** 完整首页的受控队列与详情。列表独立滚动，切换对象回到面板起点，同一对象刷新保留阅读位置。 */
export function QueuePage({
  title,
  label = title,
  items,
  count = items.length,
  action,
  scopeKey,
  value,
  onChange,
  query,
  searchLabel,
  onQueryChange,
  filters,
  onClear,
  emptyTitle = '没有匹配的记录',
  emptyDetail = '选择一条记录查看详情',
  groups,
  statusPlacement,
  shortcuts,
  footer,
  panelLabel,
  panelId,
  position,
  children,
}: QueuePageProps) {
  const generated = useId()
  const id = panelId ?? generated
  const panel = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const valid = items.some(
    (item) => item.id === value && (!groups || groups.some((group) => group.id === item.group)),
  )
  const selected = valid ? value : undefined
  const restore = position?.scopeKey === scopeKey && position.value === selected ? position : undefined
  const anchor = restore?.anchorId
  const top = restore?.top
  useLayoutEffect(() => {
    const node = panel.current
    if (!node) return
    const target = anchor ? node.ownerDocument.getElementById(anchor) : null
    if (target && node.contains(target)) {
      node.scrollTop += target.getBoundingClientRect().top - node.getBoundingClientRect().top
    } else {
      node.scrollTop = top ?? 0
    }
    node.scrollLeft = 0
  }, [scopeKey, selected, top, anchor])
  return (
    <SplitView
      className="kijun-view ah-queue-page"
      classNames={{ queue: 'kijun-queue', panel: 'kijun-inspector' }}
      panelId={id}
      panelRef={panel}
      label={panelLabel}
      queue={
        <>
          <div className="tiny-head">
            <h1 tabIndex={-1}>
              {title} <small>{count}</small>
            </h1>
            {action}
          </div>
          <div className="queue-search" data-kijun-region="search">
            <div className="search-field">
              <Icon name="Search" size={16} />
              <Field
                ref={search}
                type="search"
                hideLabel
                label={searchLabel}
                placeholder={searchLabel}
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
              />
            </div>
            {filters && <div className="queue-filters">{filters}</div>}
          </div>
          <div className="kijun-index" data-kijun-region="list" onFocusCapture={onQueueFocus}>
            {items.length ? (
              <Queue
                label={label}
                items={items}
                groups={groups?.map((group) =>
                  typeof group.heading === 'string' ? { ...group, heading: <h2>{group.heading}</h2> } : group,
                )}
                value={selected ?? ''}
                controls={id}
                statusPlacement={statusPlacement}
                itemClassName="queue-item"
                shortcuts={shortcuts}
                onChange={onChange}
              />
            ) : (
              <EmptyState
                title={emptyTitle}
                icon={<Icon name="Search" size={22} />}
                action={
                  onClear && (
                    <Button
                      size="sm"
                      onClick={() => {
                        onClear()
                        search.current?.focus({ preventScroll: true })
                      }}
                    >
                      清除筛选
                    </Button>
                  )
                }
              />
            )}
          </div>
          {footer && <div className="queue-footer">{footer}</div>}
        </>
      }
    >
      {valid ? children : <EmptyState title={emptyDetail} icon={<Icon name="Search" size={22} />} />}
    </SplitView>
  )
}
