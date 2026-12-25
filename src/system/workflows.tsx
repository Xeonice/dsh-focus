'use client'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Button, DataTable, EmptyState, Notice } from './core.js'
import { Form } from './fields.js'
import { Card } from './content.js'
import { Icon } from './general.js'
import { Dropdown, Menu } from './navigation.js'
import { PageHeader, type PageHeaderProps } from './records.js'

export type ChangeRow = {
  /** 可选的稳定字段键，重名字段必须提供不同的键。 */
  id?: string
  /** 读者可识别的字段名称。 */
  label: string
  /** 已脱敏的原值。 */
  from?: ReactNode
  /** 已脱敏的新值。 */
  to?: ReactNode
}
export type ChangeSummaryProps = {
  /** 描述比较的两个版本或对象，用作表格可访问名称。 */
  caption: string
  /** 项目计算的差异行，组件不做比较、不推断风险。 */
  rows: readonly ChangeRow[]
  /** 首列标题。 */
  fieldLabel?: string
  /** 上层已有可见标题时只供辅助技术读取表名。 */
  hideCaption?: boolean
  /** 没有变更时的说明。 */
  empty?: ReactNode
}
function changeValue(value: ReactNode) {
  if (value == null) return '未设置'
  if (value === '') return '空字符串'
  if (typeof value === 'boolean') return value ? '是（true）' : '否（false）'
  return value
}
/** 逐行核对已经计算并脱敏的字段变更。原文差异使用 EvidenceBlock。 */
export function ChangeSummary({
  caption,
  rows,
  fieldLabel = '字段',
  hideCaption = false,
  empty = '没有变更',
}: ChangeSummaryProps) {
  return (
    <div className="ah-change-summary" data-kijun-region="changes">
      <DataTable
        caption={caption}
        hideCaption={hideCaption}
        rows={rows}
        rowKey={(row) => row.id ?? row.label}
        empty={empty}
        columns={[
          { key: 'field', label: fieldLabel, rowHeader: true, cell: (r) => r.label },
          { key: 'from', label: '变更前', cell: (r) => changeValue(r.from) },
          { key: 'to', label: '变更后', cell: (r) => changeValue(r.to) },
        ]}
      />
    </div>
  )
}

export type DetailLayoutProps = {
  /** 路由页面自行渲染 PageHeader 时可省略。 */
  header?: PageHeaderProps
  /** 同组对象或相关导航，四周自带 14px 边距。窄屏让位给正文，关键操作必须仍可从正文访问。 */
  context?: ReactNode
  /** 对象的详情分区。 */
  children: ReactNode
}
/** 组合可收起的上下文列、返回路径和正文。按宿主内容宽度切换。 */
export function DetailLayout({ header, context, children }: DetailLayoutProps) {
  return (
    <div className="ah-detail-layout" data-kijun-region="detail">
      <div className="ah-detail-grid" data-context={!!context}>
        {context && (
          <div className="ah-detail-context" data-kijun-region="context">
            {context}
          </div>
        )}
        <div className="ah-detail-page" data-kijun-region="detailBody">
          {header && <PageHeader {...header} />}
          {children}
        </div>
      </div>
    </div>
  )
}

export type FormPreviewLayoutProps = {
  /** 关联整张表单与字段分区的名称。 */
  label: string
  /** 字段标题旁的草稿状态。 */
  status?: ReactNode
  /** 具名字段。校验、草稿和输入值由项目管理。 */
  children: ReactNode
  /** 随输入变化的只读预览，不放置参与提交的字段。 */
  preview: ReactNode
  /** 预览区域的可访问名称。 */
  previewLabel?: string
  /** 主操作名称。 */
  submitLabel: ReactNode
  /** 校验通过后返回字段，异步提交期间自动锁定。 */
  onSubmit: (data: FormData) => void | Promise<void>
  /** 由项目控制，禁止提交但保持字段可读。 */
  submitDisabled?: boolean
  /** 提交需打开确认框时标记按钮，并在点击时保留取消后的焦点返回目标。 */
  submitOpensDialog?: boolean
  /** 额外的请求中状态，锁定表单操作。 */
  busy?: boolean
  /** 取消操作。不会提交表单，也不会自动清理草稿。 */
  onCancel?: () => void
  /** 取消操作的名称。 */
  cancelLabel?: string
  /** 可选的辅助操作，与取消和提交一起锁定。 */
  footer?: ReactNode
  /** 提交出错后传入首个出错控件的 name。清除错误时一并清空。 */
  errorField?: string
}
/** 在同一个阅读顺序内编辑、预览和提交，业务写入及验证规则由调用方决定。 */
export function FormPreviewLayout({
  label,
  status,
  children,
  preview,
  previewLabel = '预览',
  submitLabel,
  onSubmit,
  submitDisabled,
  submitOpensDialog,
  busy = false,
  onCancel,
  cancelLabel = '取消',
  footer,
  errorField,
}: FormPreviewLayoutProps) {
  const root = useRef<HTMLDivElement>(null)
  const guard = useRef(false)
  const [pending, wait] = useState(false)
  const [failed, fail] = useState(false)
  const locked = busy || pending
  useLayoutEffect(() => {
    if (!errorField || locked) return
    const fields = root.current?.querySelectorAll<HTMLElement>('[name]') ?? []
    const first = Array.from(fields).find(
      (field) => field.getAttribute('name') === errorField && !field.matches(':disabled,[type="hidden"]'),
    )
    first?.focus()
  }, [errorField, locked])
  async function submit(data: FormData) {
    if (guard.current || locked || submitDisabled) return
    guard.current = true
    fail(false)
    try {
      const request = onSubmit(data)
      if (request) {
        wait(true)
        await request
      }
    } catch {
      fail(true)
    } finally {
      guard.current = false
      wait(false)
    }
  }
  return (
    <div className="ah-form-preview" data-kijun-region="formPreview" ref={root}>
      <Form
        label={label}
        submitLabel={submitLabel}
        onSubmit={submit}
        loading={locked}
        submitDisabled={submitDisabled}
        submitOpensDialog={submitOpensDialog}
        footer={
          <>
            {footer && (
              <div inert={locked} className="ah-form-extra">
                {footer}
              </div>
            )}
            {onCancel && (
              <Button type="button" disabled={locked} onClick={onCancel}>
                {cancelLabel}
              </Button>
            )}
          </>
        }
      >
        <Card className="ah-form-fields" headingLevel={2} title={label} extra={status}>
          {children}
          {failed && (
            <Notice live="assertive" tone="error" title="提交失败">
              已保留输入，请重试。
            </Notice>
          )}
        </Card>
        <section aria-label={previewLabel} data-kijun-region="preview">
          {preview}
        </section>
      </Form>
    </div>
  )
}

export type ReviewItem = {
  /** 稳定的记录标识。 */
  id: string
  /** 记录名称。 */
  title: string
  /** 目标页地址，保留新标签页打开能力。 */
  href: string
  /** 业务实体标识。 */
  icon?: ReactNode
  /** 需要核对的变化。 */
  summary?: ReactNode
  /** 记录的辅助信息。 */
  meta?: ReactNode
  /** 时间等补充信息。 */
  stamp?: ReactNode
}
export type ReviewLayoutProps = {
  /** 选择区名称。 */
  label: string
  /** 当前范围内可审阅的记录。 */
  items: readonly ReviewItem[]
  /** 选中对象。未选择或已失效时保留选择区，隐藏上一条的证据和操作。 */
  value?: string
  /** 选择请求交给宿主处理路由与受控值。 */
  onChange: (id: string) => void
  /** 不影响决策的列表说明。 */
  description?: ReactNode
  /** 证据与变更摘要。 */
  children: ReactNode
  /** 仅传入项目允许的操作。省略后仍可阅读所有证据。 */
  actions?: ReactNode
  /** 处理完成后的回执。 */
  result?: ReactNode
  /** 忙碌时暂停选择和操作。 */
  busy?: boolean
  /** 列表为空或选中记录失效时的提示。 */
  empty?: ReactNode
}
/** 组织待办、证据、回执和决定。触发器被移除后恢复到结果或证据。 */
export function ReviewLayout({
  label,
  items,
  value,
  onChange,
  description,
  children,
  actions,
  result,
  busy = false,
  empty,
}: ReviewLayoutProps) {
  const active = items.find((item) => item.id === value)
  const root = useRef<HTMLDivElement>(null)
  const outcome = useRef<HTMLDivElement>(null)
  const article = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const host = root.current
    if (!host) return
    const doc = host.ownerDocument
    const release = (e: FocusEvent) => {
      const el = e.target
      if (
        el instanceof Element &&
        !el.closest('dialog,[role=dialog]') &&
        !host.querySelector('[data-kijun-region="decision"]')?.contains(el)
      )
        trigger.current = null
    }
    doc.addEventListener('focusin', release)
    return () => doc.removeEventListener('focusin', release)
  }, [])
  useLayoutEffect(() => {
    const host = root.current
    const prior = trigger.current
    if (!prior || !host || busy || (prior.isConnected && !prior.matches(':disabled'))) return
    const doc = host.ownerDocument
    const restore = () => {
      if (!trigger.current || !host.isConnected || doc.querySelector('dialog[open]')) return
      trigger.current = null
      if (doc.activeElement !== doc.body && doc.activeElement !== prior) return
      const target = outcome.current ?? article.current ?? host
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'nearest' })
    }
    const modal = doc.querySelector('dialog[open]')
    if (modal) {
      modal.addEventListener('close', restore, { once: true })
      return () => modal.removeEventListener('close', restore)
    }
    restore()
  })
  return (
    <div ref={root} className="ah-review-layout" tabIndex={-1} data-kijun-region="review" aria-busy={busy}>
      {!items.length ? (
        <div data-kijun-region="reviewEmpty">{empty ?? <EmptyState title="没有待审阅的记录" />}</div>
      ) : (
        <div className="ah-review-grid">
          <div className="ah-review-index" inert={busy}>
            <div className="ah-review-narrow">
              <Dropdown
                label={active ? '选择记录，' + active.title : '选择记录'}
                value={active?.id ?? ''}
                width={275}
                fixed
                onSelect={onChange}
                items={items.map((item) => ({ label: item.title, value: item.id, hint: item.id }))}
              />
            </div>
            <div className="ah-review-wide">
              <Card title={label} extra={<small>{items.length} 项</small>} headingLevel={2}>
                <Menu
                  label={label}
                  arrowNavigation
                  revealCurrent
                  onNavigate={(href, event) => {
                    if (
                      event.button !== 0 ||
                      event.ctrlKey ||
                      event.altKey ||
                      event.metaKey ||
                      event.shiftKey
                    )
                      return
                    const selected = items.find((item) => item.href === href)
                    if (selected) {
                      event.preventDefault()
                      onChange(selected.id)
                    }
                  }}
                  items={items.map((item) => ({
                    label: item.title,
                    href: item.href,
                    current: item.id === active?.id,
                    content: (
                      <>
                        <span className="ah-review-name">
                          {item.icon}
                          <strong>{item.title}</strong>
                          <Icon name="ChevronRight" size={15} />
                        </span>
                        {item.summary && <span>{item.summary}</span>}
                        <span className="ah-review-meta">
                          <small>{item.meta}</small>
                          <small>{item.stamp}</small>
                        </span>
                      </>
                    ),
                  }))}
                />
              </Card>
              {description}
            </div>
          </div>
          {!active ? (
            <div className="ah-review-sheet" data-kijun-region="reviewEmpty">
              {empty ?? <EmptyState title="请选择一条记录" />}
            </div>
          ) : (
            <article
              className="ah-review-sheet"
              ref={article}
              aria-label={active.title}
              tabIndex={-1}
              data-kijun-region="reviewBody"
            >
              <div className="ah-review-content">{children}</div>
              {result && (
                <div
                  ref={outcome}
                  tabIndex={-1}
                  role="region"
                  aria-label="处理结果"
                  data-kijun-region="result"
                >
                  {result}
                </div>
              )}
              {actions && (
                <div
                  inert={busy}
                  data-kijun-region="decision"
                  onFocusCapture={(e) => {
                    trigger.current = e.target
                  }}
                  onClickCapture={(e) => {
                    if (e.target instanceof Element)
                      trigger.current = e.target.closest('button,a') ?? trigger.current
                  }}
                >
                  {actions}
                </div>
              )}
            </article>
          )}
        </div>
      )}
    </div>
  )
}
