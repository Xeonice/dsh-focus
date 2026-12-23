import { Icon, Button, EmptyState, Link, Menu, Status } from '@douglas-agent/kijun'
import { useEffect, useRef, useState } from 'react'
import { elapsed, fmt, taskLabel } from '../data'
import { ProjectMark, SearchBox } from '../ui'
import { time, useWorkspace } from '../product/common'
import { states, visible } from '../product/domain'
import { statusTone } from './tone'
export function KijunPane() {
  const { page, link, scope, db, id, write, params } = useWorkspace()
  const events = page === 'event'
  const admin = page === 'route' || page === 'add' || page === 'edit'
  const newItem = page === 'new' || page === 'add'
  const [q, search] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const rows = events
    ? db.events.filter(visible(scope)).map((e) => ({
        id: e.id,
        title: e.title,
        project: e.project,
        state: e.effect,
        hint: time(e.time, true, false),
        detail: e.subject,
      }))
    : admin
      ? db.active.filter(visible(scope)).map((r) => ({
          id: r.id,
          title: r.id,
          project: r.project,
          state: states[r.status],
          hint: r.latency ? fmt(r.latency) + ' ms' : '—',
          detail: r.project,
        }))
      : db.runs.filter(visible(scope)).map((t) => ({
          id: t.id,
          title: t.title,
          project: t.project,
          state: taskLabel(t),
          hint: elapsed(t.seconds),
          detail: t.project,
        }))
  const results = rows.filter((r) =>
    [r.title, r.id, r.detail, r.project].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
  )
  const hidden = id && q.trim() && !results.some((row) => row.id === id) && rows.find((row) => row.id === id)
  const dest = admin ? 'route' : events ? 'event' : 'run'
  useEffect(() => {
    search('')
  }, [scope, admin, events])
  return (
    <aside className="ws-focus">
      <div>
        <h2>{events ? '审计日志' : admin ? '模型路由' : '任务'}</h2>
        {write && !events && !newItem && (
          <Link
            variant="block"
            aria-label={admin ? '新增路由' : '新建任务'}
            title={admin ? '新增路由' : '新建任务'}
            href={link(admin ? 'add' : 'new')}
          >
            <Icon name="Plus" size={17} />
          </Link>
        )}
      </div>
      <SearchBox
        ref={input}
        label="筛选侧栏"
        value={q}
        update={search}
        placeholder={events ? '查找事件' : admin ? '查找路由' : '查找任务'}
      />
      <div>
        <span>{scope === 'all' ? '全部项目' : scope}</span>
        <span>{results.length}</span>
      </div>
      {hidden && (
        <Button
          variant="quiet"
          size="sm"
          className="ws-reveal"
          onClick={() => {
            search('')
            input.current?.focus()
          }}
        >
          当前详情不在筛选结果中，清除筛选
        </Button>
      )}
      {results.length ? (
        <Menu
          label={events ? '审计记录' : admin ? '路由记录' : '任务记录'}
          revealCurrent
          arrowNavigation
          items={results.map((t) => ({
            href: link(dest, t.id, page === dest ? Object.fromEntries(params) : {}),
            current: id === t.id,
            label: t.title,
            content: (
              <>
                <span>
                  <ProjectMark project={t.project} size={19} />
                  <strong>{t.title}</strong>
                </span>
                <small>{t.detail}</small>
                <span>
                  <Status label={t.state} tone={statusTone(t.state)} />
                  <time>{t.hint}</time>
                </span>
              </>
            ),
          }))}
        />
      ) : (
        <EmptyState title="没有相关记录" />
      )}
      <Link variant="block" href={link(events ? 'audit' : admin ? 'routes' : 'tasks')}>
        查看完整列表
        <Icon name="ChevronRight" size={14} />
      </Link>
    </aside>
  )
}
