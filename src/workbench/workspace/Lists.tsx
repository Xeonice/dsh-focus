import { Icon, Queue, SplitView, Status, Descriptions, Link } from '@douglas-agent/kijun'
import { useRef, useLayoutEffect } from 'react'
import { agents, elapsed, fmt, taskLabel } from '../data'
import { ProjectMark } from '../ui'
import { Code, time, useWorkspace } from '../product/common'
import { pendingFor, states } from '../product/domain'
import { routeSnapshot } from '../product/history'
import type { Event, Live, Run } from '../product/domain'
type Records =
  { kind: 'tasks'; rows: Run[] } | { kind: 'routes'; rows: Live[] } | { kind: 'audit'; rows: Event[] }
import { Phases, Ring, Wave } from './Charts'
import { statusTone } from './tone'

function useRows({ rows }: Records) {
  const { link, params, db } = useWorkspace()
  const search = Object.fromEntries(params)
  return rows.map((r) => {
    const run = 'logs' in r ? r : undefined
    const event = 'subject' in r ? r : undefined
    const route = 'traffic' in r ? r : undefined
    const title = run?.title || event?.title || r.id
    const actor =
      event?.who ||
      run?.owner ||
      (route
        ? db.events.find(
            (e) =>
              e.subject === r.id &&
              e.project === r.project &&
              e.effect === '已生效' &&
              e.time === route.changedAt,
          )?.who
        : undefined)
    const changed = run?.updated || event?.time || route!.changedAt
    const metric = run
      ? elapsed(run.seconds)
      : event
        ? time(event.time, true)
        : route?.latency
          ? fmt(route.latency) + ' ms'
          : '—'
    const state = run ? taskLabel(run) : event ? event.effect : states[route!.status]
    const tone = statusTone(run ? state : event?.effect || route!.status)
    const summary = run
      ? run.step
      : event
        ? event.detail
        : '主集群 ' +
          route!.traffic +
          '% · 备用集群 ' +
          (100 - route!.traffic) +
          '%' +
          (pendingFor(db, r.id) ? ' · 有待审变更' : '')
    const sub = run ? agents[run.agent].name : event ? event.subject : agents[route!.agent].model
    const dest = link(run ? 'run' : route ? 'route' : 'event', r.id, search)
    // A chart next to a live model must never silently inherit another model's samples.
    const snapshot = route?.latency ? routeSnapshot(route, db.anchor) : undefined
    const points = snapshot && snapshot.observed?.agent === route?.agent ? snapshot.line.map((p) => p.y) : []
    return {
      run,
      event,
      route,
      title,
      actor,
      changed,
      metric,
      state,
      tone,
      summary,
      sub,
      dest,
      points,
      project: r.project,
      id: r.id,
    }
  })
}
type Row = ReturnType<typeof useRows>[number]
type Props = { kind: Records['kind']; rows: Row[] }
const state = (r: Row) => <Status tone={r.tone} label={r.state} />
const destination = (r: Row) => (r.run ? '查看执行详情' : r.route ? '查看路由详情' : '查看审计详情')
function Inspector({ rows }: Props) {
  const { directory, remember } = useWorkspace()
  const r = rows.find((row) => row.id === directory.selected) ?? rows[0]
  const list = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const nav = list.current
    const active = nav?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!nav || !active) return
    const bounds = nav.getBoundingClientRect()
    const box = active.getBoundingClientRect()
    if (box.top < bounds.top) nav.scrollTop += box.top - bounds.top
    else if (box.bottom > bounds.bottom) nav.scrollTop += box.bottom - bounds.bottom
  }, [r.id, directory.query])
  return (
    <SplitView
      className="ws-directory"
      label="记录摘要"
      panelId="record-preview"
      queue={
        <nav ref={list} aria-label="选择记录">
          <Queue
            label="记录列表"
            controls="record-preview"
            statusPlacement="end"
            value={r.id}
            onChange={(selected) => remember({ selected })}
            items={rows.map((row) => ({
              id: row.id,
              title: row.title,
              tone: row.tone,
              status: row.state,
              subtitle:
                row.project +
                ' · ' +
                (row.run?.branch || row.sub) +
                (row.event?.ref ? ' · ' + row.event.ref : ''),
              icon: <ProjectMark project={row.project} size={24} />,
            }))}
          />
        </nav>
      }
    >
      <div className="app-pair">
        <ProjectMark project={r.project} size={37} />
        {state(r)}
      </div>
      <h2>{r.title}</h2>
      <span>
        {r.project} · {r.id}
      </span>
      <p>{r.summary}</p>
      {r.route && (
        <div className="ws-reading">
          <div>
            <span>主集群权重</span>
            <Ring value={r.route.traffic} label={r.route.traffic + '%'} />
          </div>
          <div>
            <span>过去 1 小时</span>
            {r.points.length ? <Wave values={r.points} /> : <p>暂无延迟样本</p>}
          </div>
        </div>
      )}
      {r.run && <Phases r={r.run} />}
      {r.event?.diff &&
        (r.event.category === 'route' || r.event.category === 'change' ? (
          <Code title={r.event.subject + ' · 配置差异'} text={r.event.diff} diff />
        ) : (
          <Code title={r.event.subject + ' · 操作内容'} text={r.event.diff} />
        ))}
      <Descriptions
        columns={1}
        items={[
          { label: r.run ? '执行智能体' : r.route ? '主模型' : '操作对象', value: r.sub },
          r.run
            ? { label: '源分支', value: r.run.branch }
            : r.event
              ? { label: '操作人', value: r.actor }
              : { label: '版本', value: 'v' + r.route?.version },
          { label: r.run ? '执行耗时' : r.route ? '近 5 分钟延迟' : '发生时间', value: r.metric },
        ]}
      />
      <Link variant="primary" className="btn" href={r.dest}>
        {destination(r)}
        <Icon name="ArrowRight" size={17} />
      </Link>
    </SplitView>
  )
}

export function RecordView(props: Records) {
  const rows = useRows(props)
  return rows.length ? <Inspector rows={rows} kind={props.kind} /> : null
}
