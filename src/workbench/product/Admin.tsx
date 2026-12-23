import {
  Icon,
  Tag,
  Badge,
  Pagination,
  Form,
  InputNumber,
  Button,
  ChartCursor,
  Link,
  Field,
  DataTable,
  TextArea,
  SelectField,
  Slider,
} from '@douglas-agent/kijun'
import { RecordView } from '../workspace/Lists'
import { useState } from 'react'
import { agents, fmt, projects, type Project } from '../data'
import { Picker, SearchBox } from '../ui'
import {
  ButtonLink,
  DiscardDraft,
  Code,
  Dot,
  EmptyState,
  Jump,
  Missing,
  Notice,
  PageHead,
  ProjectName,
  Properties,
  Section,
  FilterGroup,
  stamp,
  time,
  useWorkspace,
} from './common'
import {
  backup,
  pendingFor,
  propose,
  provider,
  states,
  protectionLimit,
  validateChange,
  visible,
  type Config,
  type Event,
  type Live,
} from './domain'
import { routeSnapshot } from './history'
import { useDraft } from './drafts'
import { ChangesTable } from './Reviews'

const readOnly = '当前身份只能查看生产配置'
const order = { degraded: 0, sampling: 1, healthy: 2, disabled: 3 }
export const rank = (a: Live, b: Live) => order[a.status] - order[b.status] || b.changedAt - a.changedAt
function Health({ route: r }: { route: Live }) {
  return (
    <Dot
      tone={
        r.status === 'healthy'
          ? 'success'
          : r.status === 'degraded'
            ? 'warning'
            : r.status === 'sampling'
              ? 'active'
              : 'quiet'
      }
    >
      {states[r.status]}
    </Dot>
  )
}
function Split({ value }: { value: number }) {
  return (
    <div className="app-split-weight">
      <div className="app-weight-label">
        <span>
          主集群 <b>{value}%</b>
        </span>
        <span>
          备用 <b>{100 - value}%</b>
        </span>
      </div>
      <div className="app-weight-track">
        <div style={{ width: value + '%' }} />
      </div>
    </div>
  )
}
export function Routes() {
  const { db, scope, link, params, update, write, directory, remember, go } = useWorkspace()
  const q = directory.query ?? '',
    state = params.get('state') || 'all'
  const all = db.active.filter(visible(scope))
  const model = params.get('model')
  const only = model !== null && agents[+model] ? +model : null
  const matches = (r: Config) =>
    (only === null || r.agent === only) &&
    [r.id, r.project, agents[r.agent].model, provider(r.agent)]
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  const list = all.filter(matches)
  const sorted = list.filter((r) => state === 'all' || state === r.status).sort(rank)
  const pending = db.changes.filter(visible(scope)).filter((x) => x.state === 'pending')
  const held = pending.filter((x) => !x.before && state === 'all' && matches(x.after))
  return (
    <>
      <PageHead
        title="模型路由"
        tag={<Badge subtle showZero label="当前范围总数" count={all.length} />}
        tools={
          <>
            <ButtonLink to={link('changes')}>
              <Icon name="GitPullRequestArrow" size={16} />
              变更审核{pending.length ? ' · ' + pending.length : ''}
            </ButtonLink>
            <ButtonLink
              to={link('add', undefined, Object.fromEntries(params))}
              primary
              disabled={!write ? readOnly : undefined}
            >
              <Icon name="Plus" size={17} />
              新增路由
            </ButtonLink>
          </>
        }
      />
      <div className="app-tools">
        <FilterGroup
          label="路由状态"
          selected={state}
          choices={[
            ['all', '全部', list.length],
            ...(['healthy', 'degraded', 'sampling', 'disabled'] as const)
              .filter((s) => s !== 'sampling' || all.some((r) => r.status === 'sampling') || s === state)
              .map(
                (s) => [s, states[s], list.filter((r) => r.status === s).length] as [string, string, number],
              ),
          ]}
          onSelect={(s) => update({ state: s })}
        />
        {only !== null && (
          <Button size="sm" className="btn small" onClick={() => update({ model: null })}>
            {agents[only].model} · 清除模型筛选
          </Button>
        )}
        <SearchBox
          label="搜索路由、项目或模型"
          value={q}
          update={(query) => remember({ query, selected: undefined })}
        />
      </div>
      {sorted.length ? (
        <RecordView kind="routes" rows={sorted} />
      ) : (
        <section className="surface">
          <EmptyState
            title="没有匹配的生效配置"
            action={
              <Button
                onClick={() => {
                  remember({ query: '', selected: undefined })
                  go('routes')
                }}
              >
                清除筛选
              </Button>
            }
          />
        </section>
      )}
      <div className="app-footnote">
        每条路由按项目和路由名独立匹配，主备权重合计 100%。延迟为主集群最近 5 分钟的平均值。
      </div>
      {held.length > 0 && (
        <div className="app-flow app-margin-top">
          {held.map((p) => (
            <Link
              variant="block"
              className="surface app-pending app-pair"
              key={p.id}
              href={link('changes', p.id)}
            >
              <span className="app-inline">
                <Icon name="Clock3" size={16} />
                <strong>{p.after.id}</strong>
                {p.project} · 新增申请待审，暂无生产流量
              </span>
              <Icon name="ChevronRight" size={16} />
            </Link>
          ))}
        </div>
      )}
      {!!sorted.length && (
        <section className="app-routing-rules">
          <h2>流量策略</h2>
          <div className="surface app-rule-grid">
            <div>
              <h3>
                <Icon name="ShieldCheck" size={17} />
                自动分流
              </h3>
              <p>主集群连续 3 次采样超过 2,000 ms，系统自动降低其权重。</p>
            </div>
            <div>
              <h3>
                <Icon name="SlidersHorizontal" size={17} />
                备用集群
              </h3>
              <p>主集群停用时，所有请求转至 GPT-5.4 备用集群。</p>
            </div>
          </div>
        </section>
      )}
    </>
  )
}
function Latency({ route: r }: { route: Live }) {
  const { db } = useWorkspace()
  const [hover, mark] = useState<number | null>(null)
  const { line, observed } = routeSnapshot(r, db.anchor)
  const max = 4000
  const h = (n: number) => 100 - (100 * n) / max
  const points = line
    .filter((x) => Number.isFinite(x.y))
    .map((p) => (p.x * 100) / 60 + ',' + h(p.y))
    .join(' ')
  const degraded = observed?.status === 'degraded'
  const at = (n: number) => time(db.anchor + (n - 60) * 60000, false, false)
  const index = hover ?? 60
  const event = db.events.find((e) => e.id === 'act_817' && e.subject === r.id && e.project === r.project)
  return (
    <Section
      title={r.latency || !line.length ? '主集群延迟' : '历史延迟 · ' + agents[observed!.agent].model}
      tools={<small>{r.latency || !line.length ? '过去 1 小时' : '变更前的 1 小时'}</small>}
    >
      {!line.length ? (
        <EmptyState
          title={r.status === 'disabled' ? '主集群已停用' : '等待采样'}
          description={
            r.status === 'disabled' ? '匹配的请求已转至备用集群。' : '当前模型暂无已结算的延迟样本。'
          }
        />
      ) : (
        <div className="app-latency-plot">
          <div className="app-pair app-latency-stat">
            <strong>
              {Number.isFinite(line[index].y) ? fmt(line[index].y) : '—'} <span>ms</span>
            </strong>
            <small>{at(index)} · 5 分钟滑动平均</small>
          </div>
          <ChartCursor
            className="app-plot"
            label="主集群延迟，使用方向键浏览"
            index={index}
            count={line.length}
            onInspect={mark}
            valueText={
              at(index) + ' ' + (Number.isFinite(line[index].y) ? line[index].y + ' 毫秒' : '未启用')
            }
          >
            {[0, 1, 2, 3, 4].map((n) => (
              <div
                className={'app-gridline' + (n === 2 ? ' limit' : '')}
                style={{ top: n * 25 + '%' }}
                key={n}
              >
                <span>{fmt(max - n * 1000)}</span>
                {n === 2 && <b>分流阈值</b>}
              </div>
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="latency" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="currentColor" stopOpacity=".15" />
                  <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
                </linearGradient>
              </defs>
              <polygon
                points={(line[0].start * 100) / 60 + ',100 ' + points + ' 100,100'}
                fill="url(#latency)"
              />
              <polyline
                points={points}
                stroke="currentColor"
                fill="none"
                strokeLinejoin="round"
                strokeWidth={1.8}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {degraded && event && (
              <span
                className="app-trigger"
                style={{ left: (1 - (db.anchor - event.time) / 3600000) * 100 + '%' }}
              >
                <b>{time(event.time, false, false)} 自动分流</b>
              </span>
            )}
            {Number.isFinite(line[index].y) && (
              <i
                className="app-point"
                style={{ left: (index * 100) / 60 + '%', top: h(line[index].y) + '%' }}
              />
            )}
            <div className="app-ticks">
              {[0, 15, 30, 45, 60].map((n) => (
                <span key={n} style={{ left: (n * 100) / 60 + '%' }}>
                  {at(n)}
                </span>
              ))}
            </div>
          </ChartCursor>
        </div>
      )}
    </Section>
  )
}
export function RouteDetail() {
  const { db, scope, id, link, params, write } = useWorkspace()
  const r = db.active.find((x) => x.id === id && visible(scope)(x))
  if (!r) return <Missing page="routes" />
  const pending = pendingFor(db, r.id)
  const { from, ...previous } = Object.fromEntries(params)
  const history = db.events
    .filter(
      (e) =>
        e.subject === id && e.project === r.project && (e.category === 'route' || e.category === 'change'),
    )
    .slice(0, 3)
  return (
    <>
      <PageHead
        title={r.id}
        tag={<Health route={r} />}
        back={
          from === 'admin'
            ? ['管理后台', link('admin', undefined, previous)]
            : ['模型路由', link('routes', undefined, previous)]
        }
        desc={
          <>
            <ProjectName project={r.project} />
            <span>生效版本 v{r.version}</span>
            <span>更新于 {time(r.changedAt, true, false)}</span>
          </>
        }
        tools={
          <>
            <ButtonLink to={link('audit', undefined, { q: r.id, object: 'route' }, r.project)}>
              <Icon name="History" size={16} />
              查看审计
            </ButtonLink>
            {pending ? (
              <ButtonLink to={link('changes', pending.id)} primary>
                查看待审变更
              </ButtonLink>
            ) : (
              <ButtonLink
                to={link('edit', r.id, Object.fromEntries(params))}
                primary
                disabled={!write ? readOnly : undefined}
              >
                <Icon name="Pencil" size={15} />
                编辑路由
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="app-columns app-route-layout">
        <Latency route={r} />
        <Section
          title="当前流量分配"
          tools={
            <Tag tone="danger" className="prod">
              PROD
            </Tag>
          }
          extra="app-current-route"
        >
          <Split value={r.traffic} />
          <Properties
            rows={[
              ['主模型', agents[r.agent].model],
              ['服务商', provider(r.agent)],
              ['备用模型', backup],
            ]}
          />
          <div className="app-note-block">
            <Icon name="ShieldCheck" size={16} />
            <p>
              {r.status === 'degraded'
                ? '主集群连续 3 次超过阈值，已自动分流。'
                : r.status === 'disabled'
                  ? '主集群已停用，备用集群接收全部流量。'
                  : r.status === 'sampling'
                    ? '新配置还没有延迟样本。历史样本只用于回看。'
                    : '主集群连续 3 次超过 2,000 ms 时自动分流。'}
            </p>
          </div>
        </Section>
      </div>
      <section className="recent">
        <div className="section-title">
          <h2>最近变更</h2>
          <Jump to={link('audit', undefined, { q: r.id, object: 'route' }, r.project)}>全部记录</Jump>
        </div>
        <EventList items={history} />
      </section>
    </>
  )
}

export function Edit() {
  const { db, id, scope, page, params, commit, confirm, write, link, go } = useWorkspace()
  const adding = page === 'add'
  const base = adding ? undefined : db.active.find((x) => x.id === id && visible(scope)(x))
  const example = params.get('example') === '1' && base?.id === 'auth-eval' && base.version === 12
  const sampleNew = adding && params.get('example') === '1'
  const retry =
    adding &&
    db.changes.find(
      (entry) =>
        entry.id === params.get('retry') &&
        entry.author === db.actor &&
        !entry.before &&
        entry.project === scope &&
        ['rejected', 'revoked'].includes(entry.state),
    )
  const initialProject =
    base?.project ?? (scope === 'all' ? (sampleNew ? 'web-console' : projects[0]) : scope)
  const form = useDraft(
    retry
      ? 'retry:' + retry.id
      : ['route', base?.project, base?.id, base?.version, example, sampleNew].join(':'),
    initialProject,
    (project) => {
      if (retry && retry.project === project)
        return { config: { ...retry.after }, reason: retry.reason, percent: String(retry.after.traffic) }
      const sample = sampleNew && project === 'web-console'
      const config: Config = sample
        ? { project, id: 'console-summary', agent: 3, traffic: 20 }
        : {
            project,
            id: base?.id || '',
            agent: base?.agent || 0,
            traffic: example ? 35 : (base?.traffic ?? 100),
          }
      return {
        config,
        reason: sample
          ? '为控制台的变更摘要接入轻量模型，先切换 20% 的请求，观察输出质量和延迟。'
          : example
            ? '主集群平均延迟超过 2,000 ms。分流至备用集群，缩短登录等待时间。'
            : '',
        percent: String(config.traffic),
      }
    },
  )
  const { config, reason, percent } = form.value
  const touched = form.saved
  if ((!adding && !base) || (params.has('retry') && !retry)) return <Missing page="routes" />
  const pending = pendingFor(db, config.id)
  const existing = adding && db.active.find((r) => r.id === config.id && visible(scope)(r))
  const cap = protectionLimit(config)
  const weightError =
    percent === ''
      ? '请填写主集群权重。'
      : !/^\d+$/.test(percent) || Number(percent) > 100
        ? '主集群权重应为 0 至 100 的整数。'
        : Number(percent) > cap
          ? '自动分流仍在生效。该模型的主集群权重不能超过 ' + cap + '%。'
          : adding && Number(percent) === 0
            ? '新路由至少需要分配 1% 流量。'
            : ''
  const error = weightError || validateChange(db, config, base)
  const { example: _example, retry: _retry, ...previous } = Object.fromEntries(params)
  const back = base ? link('route', base.id, previous) : link('routes', undefined, previous)
  const valid = !error && reason.trim() && write
  const edit = (d: Partial<Config>) => form.edit({ config: { ...config, ...d } })
  const weight = (n: string) =>
    form.edit({
      percent: n,
      config: { ...config, traffic: /^\d+$/.test(n) && Number(n) <= 100 ? Number(n) : config.traffic },
    })
  function submit() {
    if (!valid) return
    confirm({
      title: '提交变更审核',
      body: (
        <div className="app-flow">
          <p>
            <strong>
              PROD · {config.project} / {config.id}
            </strong>
          </p>
          <ChangesTable before={base} after={config} />
          <p>变更原因　{reason.trim()}</p>
          <Notice>
            {base ? '现有版本 v' + base.version + ' 将继续服务。' : '新路由暂不接收流量。'}
            请由另一位管理员审核。
          </Notice>
        </div>
      ),
      action: '提交申请',
      onAccept: () =>
        commit(
          (d) => propose(d, config, reason, base),
          '已提交申请，等待另一位管理员审核',
          (id) => {
            form.clear()
            go('changes', id as string)
          },
        ),
    })
  }
  return (
    <>
      <PageHead
        title={adding ? '新增路由' : '编辑路由'}
        back={[base?.id || '模型路由', back]}
        desc={
          base ? (
            <>
              <ProjectName project={base.project} />
              <span>{base.id}</span>
              <span>生效版本 v{base.version}</span>
            </>
          ) : undefined
        }
      />
      {retry && (
        <Notice>
          基于 {retry.id} 新建申请，请核对原申请的处理结果再提交。{retry.response}
        </Notice>
      )}
      <div className="app-columns app-edit">
        <Section
          title="生产配置"
          tools={
            <div className="app-inline">
              {touched && <small>草稿已保留</small>}
              <Tag tone="danger" className="prod">
                PROD
              </Tag>
            </div>
          }
        >
          <Form
            className="app-feature-form"
            label="生产配置"
            onSubmit={submit}
            submitDisabled={!valid}
            submitLabel={
              <>
                {' '}
                提交审核
                <Icon name="ArrowRight" size={15} />
              </>
            }
            footer={
              <DiscardDraft
                saved={touched}
                label={config.project + ' / ' + (config.id || '新增路由')}
                leave={() => {
                  form.clear()
                  go(base ? 'route' : 'routes', base?.id, previous)
                }}
              />
            }
          >
            <div className="app-form">
              {adding && (
                <div className="app-fields">
                  <SelectField
                    label="项目"
                    name="project"
                    value={config.project}
                    disabled={scope !== 'all'}
                    onChange={(e) => form.selectProject(e.target.value as Project)}
                  >
                    {projects.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </SelectField>
                  <Field
                    label="路由名"
                    name="id"
                    spellCheck={false}
                    value={config.id}
                    maxLength={40}
                    onChange={(e) => edit({ id: e.target.value })}
                    placeholder="例如 payments-fallback"
                  />
                </div>
              )}
              <div className="app-fields">
                <SelectField
                  label="主模型"
                  name="primary"
                  value={config.agent}
                  onChange={(e) => edit({ agent: Number(e.target.value) })}
                >
                  {agents.map((a, i) => (
                    <option key={a.model} value={i}>
                      {a.model}
                    </option>
                  ))}
                </SelectField>
                <Field label="备用模型" value={backup} readOnly />
              </div>
              <div className="app-weight-control">
                <InputNumber
                  label="主集群权重"
                  name="traffic"
                  id="app-percent"
                  value={percent}
                  min={0}
                  max={cap}
                  aria-describedby="app-percent-range"
                  error={weightError || undefined}
                  onRawChange={weight}
                />
                <div className="app-rail">
                  <div style={{ width: cap + '%' }}>
                    <Slider
                      trackOnly
                      label="拖动调整主集群权重"
                      min={0}
                      max={cap}
                      suffix="%"
                      value={Math.min(cap, config.traffic)}
                      onChange={(value) => weight(String(value))}
                    />
                  </div>
                  {cap < 100 && <span style={{ left: cap + '%' }}>保护上限 {cap}%</span>}
                </div>
                <div className="app-pair" id="app-percent-range">
                  <small>0% · 全部转至备用</small>
                  <small>100% · 仅主集群</small>
                </div>
              </div>
              {base && (cap < 100 || protectionLimit(base) < 100) && (
                <Notice tone={config.traffic > cap ? 'warning' : 'quiet'}>
                  {cap < 100
                    ? '自动分流保护生效。所选模型的主集群权重上限为 ' + cap + '%。'
                    : '主模型将变更，发布后需重新采集延迟数据。'}
                </Notice>
              )}
              {!weightError && config.traffic === 0 && (
                <Notice tone="warning">权重为 0 将停用主集群，匹配的请求全部由备用集群处理。</Notice>
              )}
              <TextArea
                label="变更原因"
                name="reason"
                showCount
                value={reason}
                rows={3}
                maxLength={240}
                hint={!reason.trim() && !touched ? '请填写变更原因，说明影响与预期。' : undefined}
                error={!reason.trim() && touched ? '请填写变更原因，说明影响与预期。' : undefined}
                onChange={(e) => form.edit({ reason: e.target.value })}
                placeholder="说明变更原因和预期影响，供审核人核对"
              />
              {!!error && !weightError && (touched || pending || !write) && (
                <div className="app-validation" role="status">
                  {error}
                  {pending && visible(scope)(pending) ? (
                    <Jump to={link('changes', pending.id)}>查看申请</Jump>
                  ) : existing ? (
                    <Jump to={link('route', existing.id)}>查看现有路由</Jump>
                  ) : null}
                </div>
              )}
            </div>
          </Form>
        </Section>
        <div className="app-flow">
          <Section title="变更预览">
            {weightError ? (
              <div className="app-diff-panel">
                <Notice>请填写有效的主集群权重后预览。</Notice>
              </div>
            ) : (
              <Split value={config.traffic} />
            )}
            {adding ? (
              <Properties
                rows={[
                  ['项目', <ProjectName project={config.project} />],
                  ['路由名', <code>{config.id || '待填写'}</code>],
                  ['主模型', agents[config.agent].model],
                  ['备用模型', backup],
                ]}
              />
            ) : (
              !weightError && (
                <div className="app-diff-panel">
                  <ChangesTable before={base} after={config} />
                </div>
              )
            )}
            <div className="app-note-block">
              <Icon name="ShieldCheck" size={17} />
              <p>
                {base
                  ? '提交后需另一位管理员审核。在此之前，当前版本继续服务。'
                  : '另一位管理员批准后才会接收生产流量。'}
              </p>
            </div>
          </Section>
          <div className="app-inset">
            <h3>{adding ? '匹配规则' : '影响范围'}</h3>
            <p>
              {adding
                ? '路由名在组织内唯一，按项目和路由名匹配。'
                : '仅影响 ' + config.project + ' 中调用 ' + config.id + ' 的新请求。已发出的请求保持原路径。'}
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
const category = { route: '路由配置', change: '路由申请', approval: '工具审批', task: '任务' }
function EventList({ items }: { items: Event[] }) {
  const { link, params, page, id } = useWorkspace()
  const href = (e: Event) =>
    link(
      'event',
      e.id,
      page === 'route'
        ? { from: 'route' }
        : page === 'event'
          ? { ...Object.fromEntries(params), from: 'event', related: id }
          : Object.fromEntries(params),
    )
  return (
    <DataTable
      responsive
      className="app-events"
      caption={page === 'route' ? '路由近期活动' : '相关审计事件'}
      hideCaption
      rows={items}
      rowKey={(item) => item.id}
      empty="暂无相关事件"
      columns={[
        { key: 'time', label: '时间', cell: (e) => <time title={stamp(e.time)}>{time(e.time, true)}</time> },
        {
          key: 'event',
          label: '事件与编号',
          rowHeader: true,
          cell: (e) => (
            <Link variant="block" className="app-evt-title" href={href(e)}>
              <strong>
                {e.title}
                <Icon name="ChevronRight" size={14} />
              </strong>
              <small>
                {e.id}
                {e.ref && ' · ' + e.ref}
              </small>
            </Link>
          ),
        },
        { key: 'actor', label: '操作人', cell: (e) => e.who },
        {
          key: 'effect',
          label: '当时结果',
          cell: (e) => (
            <Dot
              tone={
                e.effect.includes('拒绝')
                  ? 'error'
                  : e.effect.startsWith('待')
                    ? 'warning'
                    : ['已生效', '已完成', '已授权'].includes(e.effect)
                      ? 'success'
                      : 'quiet'
              }
            >
              {e.effect}
            </Dot>
          ),
        },
      ]}
    />
  )
}
export function Audit() {
  const { db, scope, params, update, directory, remember, go } = useWorkspace()
  const query = params.get('q') ?? directory.query ?? '',
    type = params.get('type') || 'all',
    actor = params.get('actor') || 'all'
  const all = db.events.filter(visible(scope))
  const object = params.get('object')
  const results = all.filter(
    (e) =>
      (!object ||
        ((object === 'route' ? ['route', 'change'] : ['task', 'approval']).includes(e.category) &&
          e.subject === query)) &&
      (actor === 'all' || actor === e.who) &&
      (type === 'all' || e.category === type) &&
      [e.id, e.title, e.subject, e.project, e.ref, e.who, e.effect]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const perPage = 9
  const pages = Math.max(1, Math.ceil(results.length / perPage))
  const page = Math.min(pages, Math.max(1, parseInt(params.get('p') || '1') || 1))
  return (
    <>
      <PageHead
        title="审计日志"
        tag={<Badge subtle showZero label="当前范围总数" count={results.length} />}
      />
      <div className="app-tools">
        <SearchBox
          label="搜索事件、申请编号或操作对象"
          value={query}
          update={(query) => {
            remember({ query, selected: undefined })
            if (params.has('p') || params.has('object')) update({ q: null, p: null, object: null }, true)
          }}
        />
        <div className="app-inline">
          <Picker
            label={type === 'all' ? '全部类型' : '操作类型，' + category[type as keyof typeof category]}
            value={type}
            options={[
              { label: '全部类型', value: 'all' },
              ...Object.entries(category).map(([value, label]) => ({ label, value })),
            ]}
            onSelect={(v) => update({ type: v, p: null })}
          />
          <Picker
            label={actor === 'all' ? '全部操作人' : '操作人，' + actor}
            value={actor}
            align="right"
            options={[
              { label: '全部操作人', value: 'all' },
              ...Array.from(new Set(all.map((x) => x.who)))
                .sort()
                .map((v) => ({ value: v, label: v })),
            ]}
            onSelect={(v) => update({ actor: v, p: null })}
          />
        </div>
      </div>
      {results.length ? (
        <RecordView kind="audit" rows={results.slice((page - 1) * perPage, page * perPage)} />
      ) : (
        <section className="surface">
          <EmptyState
            title="当前范围没有符合条件的事件"
            action={
              <Button
                onClick={() => {
                  remember({ query: '', selected: undefined })
                  go('audit')
                }}
              >
                清除筛选
              </Button>
            }
          />
        </section>
      )}
      <div className="app-pair app-pagination">
        <span>仅展示事件发生时的结果 · 本地时间</span>
        {pages > 1 && (
          <Pagination
            label="审计日志分页"
            total={results.length}
            pageSize={perPage}
            page={page}
            onChange={(p) => update({ p })}
          />
        )}
      </div>
    </>
  )
}
export function EventDetail() {
  const { db, link, scope, id, params } = useWorkspace()
  const event = db.events.find((e) => e.id === id && visible(scope)(e))
  if (!event) return <Missing page="audit" />
  const { from, related: prior, ...previous } = Object.fromEntries(params)
  const e = event
  const route = e.category === 'route' || e.category === 'change'
  const exists = route
    ? db.active.some((r) => r.id === e.subject && r.project === e.project)
    : db.runs.some((r) => r.id === e.subject && r.project === e.project)
  const related = db.events
    .filter(
      (x) =>
        x.id !== e.id &&
        x.subject === e.subject &&
        x.project === e.project &&
        (x.category === 'route' || x.category === 'change') === route,
    )
    .slice(0, 3)
  const ref = e.ref
  return (
    <>
      <PageHead
        title={e.title}
        tag={<Tag className="app-badge">{e.effect}</Tag>}
        back={
          from === 'event' && prior
            ? ['上一条事件', link('event', prior, previous)]
            : from === 'route' && route && exists
              ? ['路由详情', link('route', e.subject)]
              : ['审计日志', link('audit', undefined, previous)]
        }
        desc={
          <>
            <code>{e.id}</code>
            <span>{stamp(e.time)}</span>
          </>
        }
        tools={
          exists && (
            <ButtonLink to={link(route ? 'route' : 'run', e.subject)}>
              {route ? '查看当前路由' : '查看任务'}
              <Icon name="ArrowUpRight" size={15} />
            </ButtonLink>
          )
        }
      />
      <div className="app-columns">
        <Section
          title={e.category === 'approval' ? '审批事件' : route ? '配置快照' : '操作记录'}
          tools={
            <span className="app-inline app-muted">
              <Icon name="LockKeyhole" size={14} />
              只读
            </span>
          }
        >
          <div className="app-event-body">
            <p>{e.detail}</p>
            {e.diff && (
              <Code
                title={
                  e.subject +
                  (route ? ' · ' + (e.effect === '已生效' ? '发布差异' : '申请差异') : ' · 操作内容')
                }
                text={e.diff}
                diff={route}
              />
            )}
            {e.id === 'act_817' && (
              <>
                <Split value={65} />
                <Notice>历史快照记录了分流发生时的权重。后续配置变更不会覆盖本条事件。</Notice>
              </>
            )}
            {ref && (
              <Link
                variant="block"
                className="app-text app-inline"
                href={link(e.category === 'approval' ? 'approvals' : 'changes', ref)}
              >
                查看关联申请 {ref}
                <Icon name="ArrowUpRight" size={15} />
              </Link>
            )}
          </div>
        </Section>
        <Section title="事件信息">
          <Properties
            rows={[
              ['事件编号', <code>{e.id}</code>],
              ['操作类型', category[e.category]],
              ['项目', <ProjectName project={e.project} />],
              ['对象', <code>{e.subject}</code>],
              ['操作人', e.who],
              ...(e.initiatedBy ? [['触发人', e.initiatedBy] as [string, string]] : []),
              ...(route || e.category === 'approval' ? [['环境', 'PROD'] as [string, string]] : []),
              ...(e.version ? [['当时生效版本', 'v' + e.version] as [string, string]] : []),
              ['结果', e.effect],
            ]}
          />
        </Section>
      </div>
      <section className="recent">
        <div className="section-title">
          <h2>同一对象的其他事件</h2>
          <Jump to={link('audit', undefined, { q: e.subject, object: route ? 'route' : 'task' }, e.project)}>
            全部事件
          </Jump>
        </div>
        {related.length ? (
          <EventList items={related} />
        ) : (
          <section className="surface">
            <EmptyState title="暂无其他事件" />
          </section>
        )}
      </section>
    </>
  )
}
