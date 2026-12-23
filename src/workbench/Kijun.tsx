import {
  Icon,
  Timeline,
  Tag,
  Button,
  ChartCursor,
  Notice,
  SegmentedControl,
  Queue,
  SplitView,
  Status as ResourceStatus,
} from '@douglas-agent/kijun'
import { statusTone } from './workspace/tone'
import { delayAt } from './workspace/model'
import { useId, useState } from 'react'
import {
  type Route,
  type Task,
  isAwaiting,
  requiresAction,
  taskTone,
  byAttention,
  weightChange,
  fallbackText,
  routeStates,
  taskLabel,
  agents,
  currentTraffic,
  routePriority,
  fmt,
  since,
  elapsed,
} from './data'
import type { HomeProps } from './workspace/model'
import { ProjectMark, Empty, SearchBox, Status, Picker } from './ui'
function Latency({
  route,
  snapshotTime,
  hours,
  setHours,
}: {
  route: Route
  snapshotTime: number
  hours: number
  setHours: (n: number) => void
}) {
  const id = useId()
  const [pin, select] = useState<number | null>(null)
  const count = hours * 60 + 1
  const incidentIndex = count - 1 - 16
  const scale = route.status === 'degraded' ? 4000 : 2000
  const threshold = 2000
  const samples = Array.from({ length: count }, (_, i) => delayAt(route, count - 1 - i))
  const start = Math.max(
    0,
    samples.findIndex((v) => v > 0),
  )
  const time = (index: number) => {
    const date = new Date(snapshotTime - (count - 1 - index) * 60000)
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  }
  const at = Math.min(count - 1, pin ?? count - 1)
  const y = (value: number) => 100 * (1 - value / scale)
  const x = (i: number) => (100 * i) / (count - 1)
  const points = samples
    .slice(start)
    .map((v, i) => x(i + start).toFixed(2) + ',' + y(v).toFixed(2))
    .join(' ')
  const ticks = Array.from({ length: 5 }, (_, i) => scale - (i * scale) / 4)
  return (
    <section className="latency surface">
      <div className="tiny-head">
        <h2>请求延迟</h2>
        {route.latency > 0 && (
          <div className="time-control">
            <SegmentedControl
              label="延迟时间范围"
              value={String(hours)}
              options={[1, 6, 24].map((n) => ({ label: n + ' 小时', value: String(n) }))}
              onChange={(n) => {
                setHours(Number(n))
                select(null)
              }}
            />
          </div>
        )}
      </div>
      {route.latency ? (
        <>
          <div className="kijun-reading">
            <b>
              {samples[at] ? fmt(samples[at]) : '无采样'}
              {!!samples[at] && <small> ms</small>}
            </b>
            <span>{pin === null ? '近 5 分钟均值' : time(at) + ' · 5 分钟均值'}</span>
          </div>
          <ChartCursor
            className="latency-plot"
            label="请求延迟时间点"
            index={at}
            count={count}
            onInspect={select}
            valueText={time(at) + ' · ' + (samples[at] ? samples[at] + ' ms' : '无采样')}
          >
            {ticks.map((value) => (
              <div
                key={value}
                className={value === threshold ? 'latency-rule limit' : 'latency-rule'}
                style={{ top: y(value) + '%' }}
              >
                <span>{fmt(value)}</span>
                {value === threshold && <em>告警阈值</em>}
              </div>
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="currentColor" stopOpacity=".25" />
                  <stop offset="1" stopColor="currentColor" stopOpacity=".025" />
                </linearGradient>
              </defs>
              <polygon points={x(start) + ',100 ' + points + ' 100,100'} fill={'url(#' + id + ')'} />
              <polyline
                points={points}
                vectorEffect="non-scaling-stroke"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            {route.status === 'degraded' && (
              <div className="latency-incident" style={{ left: x(incidentIndex) + '%' }}>
                <span>{time(incidentIndex)} 自动分流</span>
              </div>
            )}
            <div className="latency-pin" data-active={pin !== null} style={{ left: x(at) + '%' }}>
              {samples[at] > 0 && <i style={{ top: y(samples[at]) + '%' }} />}
            </div>
            <div className="latency-times">
              {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                <span key={n} style={{ left: (n * 100) / 6 + '%' }}>
                  {n === 6 ? '现在' : time(Math.round(((count - 1) * n) / 6))}
                </span>
              ))}
            </div>
          </ChartCursor>
        </>
      ) : (
        <Empty>
          {route.status === 'pending'
            ? '待审核，尚无延迟数据'
            : route.status === 'sampling'
              ? '等待首批延迟样本'
              : '主集群已停用'}
        </Empty>
      )}
    </section>
  )
}

type HomeView = HomeProps & { view?: QueueState; updateView: (v: QueueState) => void }
function Insight({ route: r, p }: { route: Route; p: HomeView }) {
  const history = p.events.filter((e) => e.kind !== 'task' && e.target === r.id && e.project === r.project)
  const traffic = currentTraffic(r)
  const alert = r.status === 'degraded'
  const incident = history.find((e) => e.id === 'act_817')
  const waiting = p.waiting?.find((change) => change.project === r.project && change.route === r.id)
  return (
    <>
      <header className="kijun-title">
        <div className="kijun-identity">
          <span className="kijun-symbol">
            <ProjectMark project={r.project} size={29} />
          </span>
          <div>
            <div className="kijun-name">
              <h2>{r.id}</h2>
              <ResourceStatus label={routeStates[r.status]} tone={statusTone(r.status)} className="status" />
            </div>
            <p>
              {r.project}
              <span /> {r.provider} / {agents[r.agent].model}
            </p>
          </div>
        </div>
        <Button variant="primary" className="btn" onClick={() => p.openRoute(r)}>
          <Icon name="ArrowUpRight" size={15} />
          查看路由
        </Button>
      </header>
      {alert && (
        <Notice
          tone="warning"
          className="kijun-warning"
          action={
            incident && (
              <Button variant="quiet" size="sm" className="tiny-action" onClick={() => p.openEvent(incident)}>
                分流记录
                <Icon name="ArrowUpRight" size={15} />
              </Button>
            )
          }
        >
          近 5 分钟平均延迟超过 2,000 ms，{fallbackText(r)}。
        </Notice>
      )}
      <Latency
        key={r.id}
        route={r}
        snapshotTime={p.anchor}
        hours={p.view?.hours ?? 1}
        setHours={(hours) => p.updateView({ hours })}
      />
      <div className="kijun-pair">
        <section className="surface">
          <div className="tiny-head">
            <h2>流量分配</h2>
            {waiting || p.editRoute ? (
              <Button
                size="sm"
                variant="quiet"
                className="tiny-action"
                onClick={waiting?.open ?? (() => p.editRoute?.(r))}
              >
                {waiting ? '查看待审变更' : '调整权重'}
                <Icon name="ChevronRight" size={15} />
              </Button>
            ) : p.waiting ? (
              <span className="minor-heading">仅可查看</span>
            ) : null}
          </div>
          <div className="traffic-split">
            <div className="traffic-ring">
              <svg viewBox="0 0 128 128" aria-hidden="true">
                <circle cx="64" cy="64" r="55" />
                <circle
                  cx="64"
                  cy="64"
                  r="55"
                  pathLength="100"
                  strokeDasharray={traffic + ' ' + (100 - traffic)}
                  transform="rotate(-90 64 64)"
                />
              </svg>
              <div>
                <b>{traffic}%</b>主集群
              </div>
            </div>
            <div className="ring-key">
              <div>
                <i />
                {'主集群'}
                <b>{traffic}%</b>
              </div>
              <div>
                <i />
                {'备用集群'}
                <b>{100 - traffic}%</b>
              </div>
              {r.status === 'pending' && <small>待审核 · 拟分配 {r.traffic}%</small>}
            </div>
          </div>
        </section>
        <section className="surface">
          <div className="tiny-head">
            <h2>最近活动</h2>
            <Button
              size="sm"
              variant="quiet"
              className="tiny-action"
              onClick={() => (p.auditRoute ? p.auditRoute(r) : p.go('audit', r.id))}
            >
              审计日志
              <Icon name="ChevronRight" size={15} />
            </Button>
          </div>
          <div className="kijun-history">
            {history.length ? (
              <Timeline
                label="最近活动"
                items={history.slice(0, 3).map((e) => ({
                  id: e.id,
                  title: e.title,
                  time: since(e.age),
                  detail: e.who + (weightChange(e) ? ' · ' + weightChange(e) : ''),
                  onSelect: () => p.openEvent(e),
                }))}
              />
            ) : (
              <p className="muted">暂无变更记录</p>
            )}
          </div>
        </section>
      </div>
    </>
  )
}

function TaskInsight({ task: t, p }: { task: Task; p: HomeProps }) {
  const a = isAwaiting(t) ? t.approval : undefined
  const related = p.tasks
    .filter((item) => item.project === t.project && item.id !== t.id)
    .sort(byAttention)
    .slice(0, 3)
  return (
    <>
      <header className="kijun-title">
        <div className="kijun-identity">
          <span className="kijun-symbol">
            <ProjectMark project={t.project} size={29} />
          </span>
          <div>
            <div className="kijun-name">
              <h2>{t.title}</h2>
              <Status status={taskTone(t)} label={taskLabel(t)} />
            </div>
            <p>
              {t.project}
              <span />
              <Icon name="GitBranch" size={13} /> {t.branch}
            </p>
          </div>
        </div>
        <Button variant="primary" className="btn" onClick={() => p.openTask(t)}>
          {a ? '审查请求' : '任务详情'}
          <Icon name="ArrowRight" size={15} />
        </Button>
      </header>
      <section className="surface kijun-progress">
        <div className="tiny-head">
          <h2>执行摘要</h2>
          <span className="minor-heading">
            <Icon name="Timer" size={15} />
            {elapsed(t.seconds)}
          </span>
        </div>
        {t.goal && t.goal !== t.title && <p>{t.goal}</p>}
        <div className="timeline">
          <div>
            <Icon name="CheckCircle2" size={16} />
            <span>
              {agents[t.agent].name} · {t.project} / {t.branch}
            </span>
          </div>
          <div>
            <Icon name="Network" size={16} />
            <span>{t.step}</span>
          </div>
        </div>
        {t.note && <p>{t.note}</p>}
      </section>
      {a ? (
        <section className="approval kijun-request">
          <div className="approval-head">
            <Icon name="ShieldAlert" size={18} />
            <h2>{a.title}</h2>
            <Tag tone="danger" className="prod">
              {a.env} · L2
            </Tag>
          </div>
          <div className="code-header">
            {a.tool} · {a.target}
          </div>
          <pre>{a.payload}</pre>
          <p>{a.impact}</p>
        </section>
      ) : t.result ? (
        <section className="kijun-progress surface">
          <h2>执行结果</h2>
          <pre>{t.result}</pre>
        </section>
      ) : null}
      <div className="kijun-specs">
        <span>{t.id}</span>
        <span>{agents[t.agent].model}</span>
        <span>{since(t.age)}更新</span>
      </div>
      {related.length > 0 && (
        <section className="kijun-related">
          <div className="tiny-head">
            <h2>同项目任务</h2>
            <Button
              size="sm"
              variant="quiet"
              className="tiny-action"
              onClick={() => {
                p.changeProject(t.project)
                p.go('tasks')
              }}
            >
              查看全部
              <Icon name="ChevronRight" size={14} />
            </Button>
          </div>
          {related.map((item) => (
            <Button
              size="sm"
              variant="quiet"
              key={item.id}
              className="kijun-peer"
              onClick={() => p.openTask(item)}
            >
              <span className="ellipsis">{item.title}</span>
              <Status status={taskTone(item)} label={taskLabel(item)} />
              <small>{since(item.age)}</small>
              <Icon name="ChevronRight" size={15} />
            </Button>
          ))}
        </section>
      )}
    </>
  )
}

type Row = Route | Task
const isRoute = (row: Row): row is Route => 'traffic' in row
function sectionFor(r: Row) {
  if (isRoute(r))
    return r.status === 'sampling' ? '采集中' : ['需关注', '待审核', '正常', '仅备用'][routePriority(r)]
  if (isAwaiting(r)) return '需审批'
  if (requiresAction(r)) return taskLabel(r)
  if (r.status === 'failed' || r.status === 'budget_exceeded') return '异常'
  if (['running', 'planning', 'queued'].includes(r.status)) return '进行中'
  return taskLabel(r)
}
export type QueueState = {
  hours?: number
  chosen?: string
  expanded?: boolean
  query?: string
  filter?: string
}
export function KijunHome(p: HomeView) {
  const { chosen = '', expanded = false, query = '', filter = 'all' } = p.view ?? {}
  const pick = (chosen: string) => p.updateView({ chosen })
  const search = (query: string) => p.updateView({ query })
  const expand = (expanded: boolean) => p.updateView({ expanded })
  const setFilter = (filter: string) => p.updateView({ filter })
  const data: Row[] = p.admin
    ? [...p.routes].sort((a, b) => routePriority(a) - routePriority(b))
    : [...p.tasks].sort(byAttention)
  const options = [
    { label: '全部状态', value: 'all' },
    ...Array.from(new Set(data.map(sectionFor))).map((value) => ({ label: value, value })),
  ]
  const activeFilter = options.some((o) => o.value === filter) ? filter : 'all'
  const rows = data.filter(
    (r) =>
      (activeFilter === 'all' || sectionFor(r) === activeFilter) &&
      [r.id, r.project, agents[r.agent].model, isRoute(r) ? r.provider : r.title]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const collapsible = activeFilter === 'all' && !query.trim() && rows.some((r) => sectionFor(r) !== '已完成')
  const folded = (group: string) => group === '已完成' && collapsible && !expanded
  const selected =
    rows.find((r) => r.id === chosen && !folded(sectionFor(r))) ?? rows.find((r) => !folded(sectionFor(r)))
  const groups = Array.from(new Set(rows.map(sectionFor)))
  const label = p.admin ? '路由' : '任务'
  return (
    <SplitView
      className="kijun-view"
      panelId="inspector"
      label={label + '详情'}
      classNames={{ queue: 'kijun-queue', panel: 'kijun-inspector' }}
      queue={
        <>
          <div className="tiny-head">
            <h1 tabIndex={-1}>
              {p.admin ? '模型路由' : '任务队列'} <small>{data.length}</small>
            </h1>
            <Button
              size="sm"
              className="btn small"
              onClick={p.create}
              disabled={!!p.createDisabled}
              title={p.createDisabled}
            >
              <Icon name="Plus" size={15} />
              {p.admin ? '新增路由' : '新建任务'}
            </Button>
          </div>
          <div className="queue-search">
            <SearchBox label={'搜索' + label + '…'} value={query} update={search} />
            <Picker
              className="btn kijun-filter"
              label={'筛选' + label + '，' + options.find((o) => o.value === activeFilter)?.label}
              options={options}
              value={activeFilter}
              onSelect={setFilter}
              align="right"
              width={150}
            >
              <Icon name="ListFilter" size={17} />
              {activeFilter !== 'all' && <span>{activeFilter}</span>}
            </Picker>
          </div>
          <div className="kijun-index">
            {selected && (
              <Queue
                label={label + '队列'}
                value={selected.id}
                onChange={pick}
                controls="inspector"
                statusPlacement="group"
                itemClassName="queue-item"
                shortcuts={p.singleKeys}
                groups={groups.map((group) => {
                  const total = rows.filter((r) => sectionFor(r) === group).length
                  return {
                    id: group,
                    heading: (
                      <h2>
                        {group === '已完成' && collapsible ? (
                          <Button
                            variant="quiet"
                            size="sm"
                            aria-expanded={expanded}
                            onClick={() => expand(!expanded)}
                          >
                            {group}
                            <span>{total}</span>
                            <Icon name="ChevronRight" size={14} />
                          </Button>
                        ) : (
                          <>
                            {group}
                            <span>{total}</span>
                          </>
                        )}
                      </h2>
                    ),
                  }
                })}
                items={rows
                  .filter((r) => !folded(sectionFor(r)))
                  .map((r) => ({
                    id: r.id,
                    group: sectionFor(r),
                    title: isRoute(r) ? r.id : r.title,
                    subtitle: r.project,
                    icon: <ProjectMark project={r.project} size={24} />,
                    meta: isRoute(r) ? (r.latency ? fmt(r.latency) + ' ms' : '—') : since(r.age),
                    status: isRoute(r) ? routeStates[r.status] : taskLabel(r),
                    tone: statusTone(isRoute(r) ? r.status : taskTone(r)),
                  }))}
              />
            )}
            {!selected && (
              <Empty
                reset={() => {
                  search('')
                  setFilter('all')
                }}
              >
                {'没有匹配的' + label}
              </Empty>
            )}
          </div>
          <div className="queue-footer">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd>切换{label}
            </span>
            <Button
              size="sm"
              variant="quiet"
              className="tiny-action"
              onClick={() => p.go(p.admin ? 'routes' : 'tasks')}
            >
              完整列表
              <Icon name="CornerDownLeft" size={13} />
            </Button>
          </div>
        </>
      }
    >
      {selected ? (
        isRoute(selected) ? (
          <Insight route={selected} p={p} />
        ) : (
          <TaskInsight task={selected} p={p} />
        )
      ) : (
        <Empty>{'选择一个' + label + '查看详情'}</Empty>
      )}
    </SplitView>
  )
}
