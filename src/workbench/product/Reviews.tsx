import { Icon, Tag, Button, Link, DataTable } from '@douglas-agent/kijun'
import { ProjectMark, Status, Picker } from '../ui'
import { agents, taskLabel, taskTone } from '../data'
import {
  authTarget,
  backup,
  decideTool,
  decideChange,
  diffFor,
  matchesBaseline,
  states,
  verdicts,
  visible,
  type Ticket,
  type Change,
  type Config,
} from './domain'
import {
  ButtonLink,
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
  ago,
  stamp,
  useWorkspace,
} from './common'

function Result({ item }: { item: Ticket | Change }) {
  const { link, db } = useWorkspace()
  const event = db.events.find((e) => e.ref === item.id && e.time === item.decided)
  const outcome = 'operation' in item ? item.invalidated || item.consumed : undefined
  const followup = outcome ? db.events.find((e) => e.ref === item.id && e.time === outcome) : undefined
  const applied = 'after' in item && item.version
  return (
    <div className="app-verdict" tabIndex={-1} role="region" aria-label="处理结果">
      <div className="app-pair">
        <Dot tone={item.state === 'approved' ? 'success' : item.state === 'rejected' ? 'error' : 'quiet'}>
          {applied ? '已批准 · v' + applied + ' 已生效' : verdicts[item.state]}
        </Dot>
        {event && <Jump to={link('event', event.id)}>审计详情</Jump>}
      </div>
      <p>
        {item.reviewer} · {stamp(item.decided!)}
        {item.response && ' · ' + item.response}
      </p>
      {'operation' in item && item.state === 'approved' && (
        <p>
          {item.consumed
            ? '授权已使用 · ' + stamp(item.consumed)
            : item.invalidated
              ? '任务已中止，未用授权已撤销。'
              : '仅已授权，操作尚未执行。'}
          {followup && (
            <>
              {' '}
              <Jump to={link('event', followup.id)}>
                {item.invalidated ? '查看失效记录' : '查看执行记录'}
              </Jump>
            </>
          )}
        </p>
      )}
    </div>
  )
}
function ToolReview({ item: t }: { item: Ticket }) {
  const { db, link, write, commit, confirm, go } = useWorkspace()
  const r = db.runs.find((r) => r.id === t.run)!
  const op = t.operation,
    dbTool = op.tool === 'db_migrate'
  function decide(yes: boolean) {
    const title = yes ? '批准一次生产操作' : '拒绝此操作并结束任务'
    confirm({
      title,
      action: yes ? '批准一次' : '确认拒绝',
      word: yes ? authTarget(op) : undefined,
      risk: true,
      reason: yes ? undefined : '拒绝原因',
      body: (
        <div className="app-flow">
          <p>
            {yes
              ? '仅授权下方请求一次。授权后回到任务详情模拟执行。'
              : '生产操作不会执行。当前任务将终止，拒绝原因会保存在审计记录中。'}
          </p>
          <p>
            <strong>
              {op.env} · {r.project}
            </strong>
            　<code>{t.id}</code> · <code>{op.tool}</code>
          </p>
          <Code title={op.target} text={op.payload} />
          {yes && <p>{op.impact}</p>}
        </div>
      ),
      onAccept: (s, c) =>
        commit(
          (d) => decideTool(d, t.id, yes, s, c),
          '',
          () => go('approvals', t.id),
        ),
    })
  }
  return (
    <section className="surface app-review-body">
      <div className="app-review-top">
        <div className="app-pair">
          <span className="app-inline">
            {dbTool ? <Icon name="Database" size={19} /> : <Icon name="Globe" size={19} />}
            <h2>{op.title}</h2>
            <Tag tone="danger" className="prod">
              {op.env}
            </Tag>
          </span>
          <code>{t.id}</code>
        </div>
        <p>
          {r.title}{' '}
          <Link variant="block" href={link('run', r.id)}>
            {r.id}
            <Icon name="ArrowUpRight" size={14} />
          </Link>
        </p>
      </div>
      <div className="app-review-data">
        <Properties
          rows={[
            ['所属项目', <ProjectName project={r.project} />],
            [
              '申请来源',
              <span className="app-inline">
                {agents[r.agent].name}
                <span className="app-muted">由 {r.owner} 发起任务</span>
              </span>,
            ],
            ['目标资源', <code>{op.target}</code>],
            ['申请时间', stamp(t.at)],
          ]}
        />
        <div className="app-flow">
          <Code title={op.tool + ' · ' + (dbTool ? 'SQL' : 'HTTP')} text={op.payload} />
          <div className="app-checks">
            {(dbTool
              ? ['18 项并发测试通过', '未发现重复键']
              : ['幂等键已设置', '仅发送批次号、数量和动作']
            ).map((s) => (
              <span className="app-inline" key={s}>
                <Icon name="Check" size={14} />
                {s}
              </span>
            ))}
          </div>
          {t.state === 'pending' ? (
            <Notice tone="warning">
              <strong>L2 · 生产环境</strong>
              <p>{op.impact}</p>
            </Notice>
          ) : (
            <p className="app-muted">原请求影响　{op.impact}</p>
          )}
        </div>
      </div>
      {t.state === 'pending' ? (
        <div className="app-bottom app-between">
          <span>授权仅对本次请求有效</span>
          <div className="app-inline">
            <Button className="btn" disabled={!write} onClick={() => decide(false)}>
              <Icon name="X" size={15} />
              拒绝
            </Button>
            <Button variant="primary" className="btn" disabled={!write} onClick={() => decide(true)}>
              <Icon name="ShieldCheck" size={16} />
              批准一次
            </Button>
          </div>
        </div>
      ) : (
        <>
          <Result item={t} />
          <div className="app-bottom app-between">
            <Status status={taskTone(r)} label={taskLabel(r)} />
            <ButtonLink to={link('run', r.id)} primary small>
              打开任务
              <Icon name="ArrowRight" size={14} />
            </ButtonLink>
          </div>
        </>
      )}
    </section>
  )
}
export function ChangesTable({
  before,
  after,
  caption = '配置变更对比',
}: {
  before?: Config
  after: Config
  caption?: string
}) {
  const rows = diffFor(before, after)
  return (
    <DataTable
      caption={caption}
      hideCaption
      className="app-change-table"
      rows={rows}
      rowKey={(r) => r.label}
      empty="配置未改变"
      columns={[
        { key: 'field', label: '配置项', rowHeader: true, cell: (row) => row.label },
        { key: 'from', label: '变更前', cell: (row) => row.from },
        { key: 'to', label: '变更后', cell: (row) => row.to },
      ]}
    />
  )
}
function ChangeReview({ item: c }: { item: Change }) {
  const { db, link, write, commit, confirm, go, settings } = useWorkspace()
  const { before, after } = c
  const owner = c.author === db.actor
  const current = db.active.find((r) => r.id === after.id && r.project === c.project)
  const changed = !matchesBaseline(db, c)
  const stale = c.state === 'pending' && changed
  function decide(kind: 'approved' | 'rejected' | 'revoked') {
    const approve = kind === 'approved',
      withdraw = kind === 'revoked'
    if (approve && stale) return
    const label = approve ? '批准并发布' : withdraw ? '撤回申请' : '拒绝变更'
    confirm({
      title: label,
      action: label,
      risk: approve || !withdraw,
      reason: kind === 'rejected' ? '拒绝原因' : undefined,
      word: approve ? after.id : undefined,
      body: (
        <div className="app-flow">
          <p>
            {approve
              ? '审核通过后将立即更新生产配置。'
              : withdraw
                ? '此申请将停止审核，原配置不变。'
                : '拒绝后不会更新当前生产配置。'}
          </p>
          <p>
            <strong>
              PROD · {c.project} / {after.id}
            </strong>
            <br />
            <code>{c.id}</code> · {before ? '基于 v' + before.version : '新建路由'}
            {stale ? ' · 申请已过期' : ''}
          </p>
          <ChangesTable before={before} after={after} caption="本次决定涉及的配置变更" />
          <p>
            申请人　{c.author} · {c.reason}
          </p>
          {approve && (
            <Notice tone="warning">
              仅匹配 {c.project} 的 {after.id} 请求受影响。
            </Notice>
          )}
        </div>
      ),
      onAccept: (reason, typed) =>
        commit(
          (d) => decideChange(d, c.id, kind, reason, typed),
          approve ? '审核已通过，生产版本已更新' : withdraw ? '已撤回申请' : '已拒绝变更',
          () => go('changes', c.id),
        ),
    })
  }
  return (
    <section className="surface app-review-body">
      <div className="app-review-top">
        <div className="app-pair">
          <div className="app-inline">
            <h2>{after.id}</h2>
            <Tag tone="danger" className="prod">
              PROD
            </Tag>
          </div>
          <code>{c.id}</code>
        </div>
        <p>
          {before ? '修改路由配置 · 基于 v' + before.version : '创建模型路由'}
          {current && (
            <Link variant="block" href={link('route', current.id)}>
              查看当前版本
              <Icon name="ArrowUpRight" size={14} />
            </Link>
          )}
        </p>
      </div>
      <div className="app-review-data">
        <Properties
          rows={[
            ['所属项目', <ProjectName project={c.project} />],
            ['申请人', c.author],
            ['申请时间', stamp(c.at)],
            ['申请说明', c.reason],
          ]}
        />
        <div className="app-flow">
          <ChangesTable before={before} after={after} />
          <div className="app-checks">
            <span>主模型　{agents[after.agent].model}</span>
            <span>备用模型　{backup}</span>
          </div>
          {stale && (
            <Notice tone="warning">
              <strong>申请已过期，无法发布</strong>
              <p>
                {before ? '原申请基于 v' + before.version + '。' : '申请的路由名称已被占用。'}
                {current
                  ? '生产环境当前为 v' + current.version + '，主集群权重 ' + current.traffic + '%。'
                  : '当前对象已不可用。'}
                {write
                  ? (owner ? '撤回' : '拒绝') + '过期申请后可按最新配置重新编辑。'
                  : '请联系申请人更新配置。'}
              </p>
              {current && before && diffFor(before, current).length > 0 && (
                <div>
                  <strong>原基线至当前版本</strong>
                  <ChangesTable before={before} after={current} caption="原基线至当前生产版本的差异" />
                </div>
              )}
            </Notice>
          )}
          {c.state === 'pending' && !stale && (
            <Notice tone={owner ? 'warning' : 'quiet'}>
              {owner ? (
                <>
                  你是申请人。请由另一位管理员审核，可通过账户菜单切换演示身份。
                  <Button size="sm" variant="quiet" className="app-text" onClick={settings}>
                    查看设置
                  </Button>
                </>
              ) : current ? (
                '当前仍使用 v' +
                current.version +
                '，主集群权重 ' +
                current.traffic +
                '%，状态为' +
                states[current.status] +
                '。审核通过后新配置立即生效。'
              ) : (
                '申请尚未生效。审核通过前，此路由不接收请求。'
              )}
            </Notice>
          )}
        </div>
      </div>
      {c.state !== 'pending' ? (
        <>
          <Result item={c} />
          {c.state !== 'approved' && !current && !before && owner && write && (
            <div className="app-bottom">
              <ButtonLink to={link('add', undefined, { retry: c.id }, c.project)}>
                重新申请新增路由
              </ButtonLink>
            </div>
          )}
          {c.state !== 'approved' && current && write && (
            <div className="app-bottom">
              <ButtonLink to={link('edit', current.id, undefined, current.project)}>
                基于 v{current.version} 重新编辑
              </ButtonLink>
            </div>
          )}
        </>
      ) : (
        <div className="app-bottom app-between">
          <span>申请人与审核人须为不同成员</span>
          {owner ? (
            <Button className="btn" disabled={!write} onClick={() => decide('revoked')}>
              撤回申请
            </Button>
          ) : (
            <div className="app-inline">
              <Button className="btn" disabled={!write} onClick={() => decide('rejected')}>
                拒绝
              </Button>
              <Button
                variant="primary"
                className="btn"
                disabled={!write || stale}
                onClick={() => decide('approved')}
              >
                <Icon name="Check" size={16} />
                批准并发布
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
export function ReviewDesk() {
  const { db, page, scope, id, link, params, go } = useWorkspace()
  const admin = page === 'changes'
  const items: (Change | Ticket)[] = admin
    ? db.changes.filter(visible(scope))
    : db.tickets.filter(visible(scope))
  const focused = items.find((t) => t.id === id)
  if (id && !focused) return <Missing page={page} />
  const open = focused ? focused.state === 'pending' : params.get('tab') !== 'done'
  const pending = items.filter((i) => i.state === 'pending').length
  const choices = items
    .filter((x) => (x.state === 'pending') === open)
    .sort((a, b) => (b.decided || b.at) - (a.decided || a.at))
  const selected = focused || choices[0]
  return (
    <>
      <PageHead
        title={admin ? '变更审核' : '审批中心'}
        tools={
          <FilterGroup
            label="审批进度"
            selected={open ? 'pending' : 'done'}
            choices={[
              ['pending', '待处理', pending],
              ['done', '已处理', items.length - pending],
            ]}
            onSelect={(v) => go(page, undefined, { tab: v })}
          />
        }
      />
      {!selected ? (
        <section className="surface">
          <EmptyState
            title={open ? '当前范围内没有待处理的请求' : '暂无已处理记录'}
            action={
              open && items.length ? (
                <ButtonLink to={link(page, undefined, { tab: 'done' })}>查看已处理</ButtonLink>
              ) : (
                <ButtonLink to={link(admin ? 'routes' : 'tasks')}>查看{admin ? '路由' : '任务'}</ButtonLink>
              )
            }
          />
        </section>
      ) : (
        <div className="app-master">
          <div className="app-flow">
            <div className="app-small-menu">
              <Picker
                label={'选择记录，' + ('after' in selected ? selected.after.id : selected.operation.title)}
                value={selected.id}
                width={275}
                onSelect={(v) => go(page, v)}
                options={choices.map((t) => ({
                  label: 'after' in t ? t.after.id : t.operation.title,
                  value: t.id,
                  hint: t.id,
                }))}
              />
            </div>
            <Section
              title={admin ? '路由申请' : '生产操作'}
              tools={<small>{choices.length} 项</small>}
              extra="app-queue"
            >
              {choices.map((item) => {
                const isRoute = 'after' in item
                const title = isRoute ? item.after.id : item.operation.title
                const detail = isRoute
                  ? item.before
                    ? diffFor(item.before, item.after)
                        .slice(0, 1)
                        .map((row) => row.label + ' ' + row.from + ' → ' + row.to)
                        .join('')
                    : '新增模型路由'
                  : db.runs.find((r) => r.id === item.run)?.title
                return (
                  <Link
                    variant="block"
                    key={item.id}
                    aria-current={selected === item ? 'page' : undefined}
                    href={link(page, item.id)}
                    className="app-queue-row"
                  >
                    <div className="app-pair">
                      <span className="app-inline">
                        <ProjectMark project={item.project} size={18} />
                        <strong>{title}</strong>
                      </span>
                      <Icon name="ChevronRight" size={15} />
                    </div>
                    <p className="app-queue-summary">{detail}</p>
                    <div className="app-pair">
                      <small>{open ? item.project : verdicts[item.state]}</small>
                      <small>{ago(item.decided || item.at, db)}</small>
                    </div>
                  </Link>
                )
              })}
            </Section>
            <div className="app-inset">
              <h3>{admin ? '生产变更' : '审批范围'}</h3>
              <p>
                {admin
                  ? '审核完成前，生产环境继续使用原配置。已发布的版本可通过新的变更申请回退。'
                  : '每次审批只针对一个任务和一份完整请求。目标或参数改变时，需要重新授权。'}
              </p>
            </div>
          </div>
          {'after' in selected ? <ChangeReview item={selected} /> : <ToolReview item={selected} />}
        </div>
      )}
    </>
  )
}
