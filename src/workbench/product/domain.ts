import {
  agents,
  auditRecords,
  projects,
  routes,
  tasks,
  statusText,
  taskLabel,
  type Project,
  type Task,
  type Scope,
  type Approval,
  type RunStatus,
} from '../data'

export const people = {
  Douglas: { role: '所有者', initials: 'DD' },
  Min: { role: '管理员', initials: 'MN' },
  Jun: { role: '观察者', initials: 'JL' },
}
export type Actor = keyof typeof people
export const canWrite = (name: Actor) => name === 'Douglas' || name === 'Min'
export type Person = Actor | '系统' | 'Agent'
export type Log = { time: number; who: Person; title: string; text: string }
export type Run = Task & {
  updated: number
  created: number
  owner: Actor
  logs: Log[]
  memory: number
  attempt: number
  previousAttempt?: { seconds: number; endedAt: number }
  releasedAt?: number
  pausedFrom?: RunStatus
  checkpoint?: string
  verified?: boolean
  instructions?: string[]
  // A ticket can authorize only the exact operation bound to its immutable payload.
  ticket?: string
}
type Verdict = 'pending' | 'approved' | 'rejected' | 'revoked'
export const verdicts = { pending: '待处理', approved: '已批准', rejected: '已拒绝', revoked: '已撤销' }
type Review = {
  id: string
  at: number
  state: Verdict
  author: Person
  reviewer?: Actor
  decided?: number
  response?: string
  project: Project
}
export type Ticket = Review & {
  run: string
  operation: Approval
  grant?: { actor: Actor; attempt: number; operation: Approval }
  consumed?: number
  invalidated?: number
}
export type Config = { id: string; project: Project; agent: number; traffic: number }
export type Live = Config & {
  changedAt: number
  version: number
  latency: number
  status: 'healthy' | 'degraded' | 'disabled' | 'sampling'
}
export type Change = Review & { before?: Live; after: Config; reason: string; version?: number }
export type Event = {
  id: string
  time: number
  who: Person
  title: string
  subject: string
  project: Project
  category: 'task' | 'approval' | 'change' | 'route'
  detail: string
  version?: number
  initiatedBy?: Actor
  ref?: string
  diff?: string
  effect: string
}
export type DB = {
  anchor: number
  /** Storybook examples advance deterministically, independent of the viewer's date. */
  sampleClock?: boolean
  actor: Actor
  runs: Run[]
  tickets: Ticket[]
  active: Live[]
  changes: Change[]
  events: Event[]
  next: number
}
export const visible = (scope: Scope) => (r: { project: Project }) => scope === 'all' || scope === r.project
export const backup = 'GPT-5.4 · 备用集群'
export const provider = (i: number) => ([0, 2].includes(i) ? 'OpenAI' : 'Anthropic')
export const states = { healthy: '正常', degraded: '降级', disabled: '主集群停用', sampling: '采集中' }
export const inScope = (s: Scope, p: Project) => s === 'all' || s === p
export const authTarget = (op: Approval) => op.target.split(' / ')[0]
export const pendingFor = (db: DB, id: string) =>
  db.changes.find((x) => x.after.id === id && x.state === 'pending')
export const diffFor = (before: Config | undefined, after: Config) => {
  const data = (r: Config) => [
    agents[r.agent].model,
    r.traffic + '%',
    100 - r.traffic + '%',
    r.traffic ? '已启用' : '已停用',
  ]
  const old = before ? data(before) : [],
    next = data(after)
  return ['主模型', '主集群权重', '备用集群权重', '主集群状态']
    .map((label, i) => ({ label, from: old[i] ?? '—', to: next[i] }))
    .filter((x) => x.from !== x.to)
}
export const describe = (b: Config | undefined, a: Config) =>
  diffFor(b, a)
    .map((x) => '- ' + x.label + '   ' + x.from + '\n+ ' + x.label + '   ' + x.to)
    .join('\n')
export const allocated = (r: Run) =>
  r.logs.some((l) => l.title === '沙箱就绪' || l.title === '确认计划并启动')
// Keep the run log intact, but project only the events and runtime of each VM.
// A failed VM can remain allocated until recovery without accruing execution time.
export function sandboxInstances(r: Run): Run[] {
  const split = r.logs.findIndex((l) => l.title === '从检查点恢复')
  if (r.attempt < 2 || split < 1) return [r]
  const restoredAt = r.logs[split].time
  const endedAt = r.previousAttempt?.endedAt ?? r.logs[split - 1].time
  const consumed = r.previousAttempt?.seconds ?? Math.min(r.seconds, Math.round((endedAt - r.created) / 1000))
  const previous: Run = {
    ...r,
    logs: r.logs.slice(0, split),
    seconds: consumed,
    updated: endedAt,
    releasedAt: restoredAt,
    memory: 4,
    attempt: 1,
    status: 'aborted',
    verified: false,
    result: undefined,
    step: '原沙箱因内存超限已释放。',
  }
  const current: Run = {
    ...r,
    logs: r.logs.slice(split),
    seconds: r.seconds - consumed,
    created: restoredAt,
  }
  return [current, previous]
}
export const boxID = (r: Run) => 'sbx_' + r.id.slice(-6) + '-' + r.attempt
export const approvalFor = (db: DB, r: Run) => db.tickets.find((x) => x.id === r.ticket)
export const idFor = (db: DB, stem: string) =>
  stem + '_' + (++db.next).toString(stem === 'run' ? 16 : 10).padStart(stem === 'run' ? 8 : 4, '0')
// Dates shown in the prototype use the last explicit event or the seed time.
export const asOf = (db: DB) => Math.max(db.anchor, db.events[0]?.time ?? 0)
export const nowOf = (db: DB) => (db.sampleClock ? asOf(db) + 1000 : Math.max(Date.now(), asOf(db) + 1))
export const operational = (r: Run) =>
  !['succeeded', 'aborted', 'failed', 'budget_exceeded'].includes(r.status)
export function ensure(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason)
}
export function permit(db: DB) {
  ensure(canWrite(db.actor), '当前为只读身份，无法执行此操作。')
}

export function initial(now = Date.now()): DB {
  const anchor = Math.floor(now / 60000) * 60000
  const ago = (min: number) => anchor - min * 60000
  const active: Live[] = routes.map((r, i) => ({
    id: r.id,
    project: r.project,
    agent: r.agent,
    traffic: r.traffic,
    changedAt: ago(r.id === 'payments-review' ? 1455 : r.age),
    latency: r.latency,
    status: r.status === 'pending' ? 'sampling' : r.status,
    version: [8, 5, 12, 3, 6, 4][i],
  }))
  const events: Event[] = auditRecords.map((x) => {
    const historical = x.diff.includes('traffic') ? x.diff.replaceAll('traffic:', '主集群权重  ') : x.diff
    return {
      id: x.id,
      time: ago(x.age),
      who: x.who as Person,
      subject: x.target,
      category: 'route',
      title: x.title,
      project: x.project,
      detail:
        x.id === 'act_817'
          ? '主集群连续 3 个采样窗口超过 2,000 ms，系统将 35% 的请求切换到备用集群。'
          : '已发布生产配置。',
      version: x.version,
      diff: historical,
      effect: '已生效',
    }
  })
  const tickets: Ticket[] = []
  const runs: Run[] = tasks.map((t, i) => {
    const updated = ago(t.age),
      created = updated - t.seconds * 1000
    const owner = i % 2 ? 'Douglas' : 'Min'
    const logs: Log[] = [
      { time: created, who: owner, title: '创建任务', text: t.project + ' / ' + t.branch },
      {
        time: created + 4000,
        who: '系统',
        title: '沙箱就绪',
        text: '已从 ' + t.branch + ' 创建独立工作区，内存上限 4 GB。',
      },
      {
        time: created + 12000,
        who: 'Agent',
        title: '开始执行',
        text: agents[t.agent].name + ' · ' + agents[t.agent].model,
      },
    ]
    if (t.id === 'run_7a94c112')
      logs.push({
        time: created + 59000,
        who: 'Agent',
        title: '拆分首屏依赖',
        text: '延迟加载报表模块，入口脚本减少 92 kB。',
      })
    if (t.id === 'run_4e11b209')
      logs.push({
        time: created + 293000,
        who: '系统',
        title: '保存检查点',
        text: '已通过 6 项测试，已保存浏览器环境与测试结果。',
      })
    if (t.approval)
      logs.push({
        time: updated - 15000,
        who: 'Agent',
        title: '预检完成',
        text:
          i === 0
            ? '18 项并发测试通过，重复键检查未发现冲突。'
            : '已检查请求体与幂等键，仅发送差异数量和批次号。',
      })
    logs.push({ time: updated, who: 'Agent', title: statusText[t.status], text: t.step })
    const { approval, ...fields } = t
    const r: Run = {
      ...fields,
      readOnly: t.agent === 1,
      updated,
      created,
      owner,
      logs,
      memory: 4,
      attempt: 1,
    }
    if (t.status === 'failed') r.checkpoint = 'snap_4e11b2'
    if (approval) {
      const id = 'apr_' + (312 - tickets.length)
      tickets.push({
        id,
        at: updated,
        author: 'Agent',
        operation: { ...approval },
        run: r.id,
        project: r.project,
        state: 'pending',
      })
      r.ticket = id
      events.push({
        id: 'act_' + (825 - i),
        time: updated,
        who: 'Agent',
        subject: r.id,
        category: 'approval',
        title: '申请' + approval.title,
        project: t.project,
        effect: '待审批',
        detail: approval.target,
        ref: id,
        diff: approval.payload,
      })
    }
    return r
  })
  const before = active.find((x) => x.id === 'payments-review')!
  const after: Config = { id: before.id, project: before.project, agent: before.agent, traffic: 90 }
  const changes: Change[] = [
    {
      id: 'chg_204',
      at: ago(8),
      state: 'pending',
      author: 'Min',
      project: before.project,
      before: { ...before },
      after,
      reason: '代码审查模型已通过最新评估，建议将主集群权重提高至 90%。',
    },
  ]
  events.push({
    id: 'act_822',
    time: changes[0].at,
    who: 'Min',
    subject: before.id,
    category: 'change',
    title: '提交路由变更',
    project: before.project,
    effect: '待审核',
    detail: changes[0].reason,
    ref: changes[0].id,
    diff: describe(before, after),
  })
  events.sort((a, b) => b.time - a.time)
  return { anchor, actor: 'Douglas', runs, tickets, active, changes, events, next: 825 }
}
function record(db: DB, event: Omit<Event, 'id'>) {
  db.events.unshift({ ...event, id: idFor(db, 'act') })
}
function step(
  db: DB,
  r: Run,
  status: RunStatus,
  title: string,
  text: string,
  who: Person = db.actor,
  duration = 0,
  ref?: string,
) {
  const time = nowOf(db)
  r.updated = time
  r.status = status
  r.step = text
  r.seconds += duration
  r.logs.push({ time, who, title, text })
  db.runs = [r, ...db.runs.filter((t) => t.id !== r.id)]
  record(db, {
    time,
    who,
    subject: r.id,
    category: ref ? 'approval' : 'task',
    title,
    project: r.project,
    effect: taskLabel(r),
    detail: text,
    ref,
  })
  return time
}
export const branches: Record<Project, string[]> = {
  'web-console': ['main', 'perf/initial-load', 'test/visual'],
  'payments-api': ['main', 'fix/webhook-retry', 'refactor/retries'],
  'auth-service': ['main', 'test/oauth-flow', 'feat/scoped-roles'],
  'docs-site': ['main', 'docs/quickstart'],
}
export type Draft = {
  project: Project
  goal: string
  agent: number
  branch: string
  readOnly: boolean
  budget: number
}
export function createTask(db: DB, d: Draft) {
  permit(db)
  ensure(d.goal.trim().length >= 3 && d.goal.trim().length <= 500, '请输入 3 至 500 字的任务目标。')
  ensure(Number.isInteger(d.budget) && d.budget >= 1 && d.budget <= 120, '请选择 1 至 120 分钟的执行上限。')
  ensure(d.agent !== 1 || d.readOnly, 'Review Agent 只允许只读访问。')
  ensure(
    agents[d.agent] && projects.includes(d.project) && branches[d.project].includes(d.branch),
    '请检查项目、分支与智能体。',
  )
  const created = nowOf(db),
    id = idFor(db, 'run')
  const r: Run = {
    ...d,
    goal: d.goal.trim(),
    id,
    title: d.goal.trim().split('\n')[0] || d.goal.trim(),
    owner: db.actor,
    created,
    updated: created,
    logs: [],
    memory: 4,
    attempt: 1,
    status: 'planning',
    step: '',
    seconds: 0,
    age: 0,
  }
  step(db, r, 'planning', '创建任务', '计划已生成，等待你确认后启动沙箱。')
  return id
}
export type Command =
  'pause' | 'resume' | 'stop' | 'retry' | 'start' | 'next' | 'steer' | 'execute' | 'finish'
export function executionBlock(actor: Actor, r: Run, ticket: Ticket) {
  if (!canWrite(actor)) return '观察者无法触发执行。'
  if (ticket.state !== 'approved' || ticket.invalidated || ticket.consumed) return '本次授权已不可用。'
  if (ticket.reviewer !== actor) return '仅本次授权人 ' + ticket.reviewer + ' 可触发模拟执行。'
  const grant = ticket.grant
  if (
    !grant ||
    grant.actor !== actor ||
    grant.attempt !== r.attempt ||
    ticket.project !== r.project ||
    ticket.run !== r.id ||
    r.ticket !== ticket.id ||
    grant.operation.env !== ticket.operation.env ||
    grant.operation.tool !== ticket.operation.tool ||
    grant.operation.target !== ticket.operation.target ||
    grant.operation.payload !== ticket.operation.payload
  )
    return '授权与当前请求不符，不能执行。请中止并重新发起。'
  return ''
}
export function evolve(db: DB, id: string, action: Command, note = '') {
  permit(db)
  const r = db.runs.find((x) => x.id === id)
  ensure(r, '找不到任务。')
  const ticket = approvalFor(db, r)
  const granted = ticket && ticket.state === 'approved' && !ticket.consumed && !ticket.invalidated
  const check = (valid: boolean) => ensure(valid, '该任务的状态已改变，请检查后重试。')
  switch (action) {
    case 'start':
      check(r.status === 'planning')
      step(
        db,
        r,
        'running',
        '确认计划并启动',
        '已创建隔离沙箱，正在分析 ' + r.branch + ' 分支。',
        db.actor,
        5,
      )
      break
    case 'pause':
      check(r.status === 'running')
      r.pausedFrom = r.status
      step(db, r, 'paused', '暂停执行', '已保留当前进度与工作区。')
      break
    case 'resume':
      check(r.status === 'paused' && !!r.pausedFrom)
      step(db, r, r.pausedFrom!, '继续执行', '从暂停位置继续，不重复已完成的步骤。')
      r.pausedFrom = undefined
      break
    case 'stop': {
      check(operational(r))
      step(
        db,
        r,
        'aborted',
        '中止任务',
        (allocated(r) ? '已释放沙箱，保留执行记录。' : '计划已取消，未分配沙箱。') +
          (note.trim() ? '原因为' + note.trim() : ''),
      )
      if (ticket && (ticket.state === 'pending' || granted)) {
        const time = nowOf(db)
        if (granted) ticket.invalidated = time
        else {
          ticket.state = 'revoked'
          ticket.reviewer = db.actor
          ticket.decided = time
          ticket.response = '任务已中止。'
        }
        record(db, {
          time,
          who: db.actor,
          subject: r.id,
          category: 'approval',
          project: r.project,
          ref: ticket.id,
          title: granted ? '撤销未使用的授权' : '撤回待审请求',
          effect: granted ? '授权已失效' : '已撤回',
          detail: ticket.operation.title + ' · 任务已中止，生产操作未执行。',
        })
      }
      break
    }
    case 'retry':
      check(r.status === 'failed' && !!r.checkpoint && r.attempt === 1)
      r.previousAttempt = { seconds: r.seconds, endedAt: r.updated }
      r.attempt++
      r.memory = 8
      r.result = undefined
      step(db, r, 'running', '从检查点恢复', '已换用 8 GB 沙箱，从第 7 个测试继续。前 6 个结果已保留。')
      break
    case 'steer':
      check(['running', 'paused', 'planning'].includes(r.status) && !ticket)
      ensure(note.trim(), '请输入补充说明。')
      r.instructions = [...(r.instructions || []), note.trim()]
      if (r.verified) r.result = undefined
      r.verified = false
      step(db, r, r.status, '补充指令', note.trim())
      break
    case 'execute':
      check(r.status === 'running' && !!granted)
      if (ticket && granted) {
        const blocked = executionBlock(db.actor, r, ticket)
        ensure(!blocked, blocked)
        ticket.consumed = step(
          db,
          r,
          'succeeded',
          '模拟执行已批准操作',
          ticket.operation.tool === 'db_migrate'
            ? '唯一索引已创建，幂等性检查通过。'
            : '账单服务已接收 24 条差异记录的汇总。',
          'Agent',
          14,
          ticket.id,
        )
        db.events[0].initiatedBy = db.actor
        r.result =
          ticket.operation.tool === 'db_migrate'
            ? 'CREATE INDEX\nidx_webhook_idem · valid\n18 / 18 checks passed'
            : '202 Accepted\nsync-dec-22-004 · received'
      }
      break
    case 'next': {
      check(r.status === 'running' && !ticket && !r.verified)
      const duration = 24
      if (r.budget != null && r.seconds + duration > r.budget * 60) {
        r.result = undefined
        step(
          db,
          r,
          'budget_exceeded',
          '执行时间不足',
          '已执行 ' +
            r.seconds +
            ' 秒，上限 ' +
            r.budget +
            ' 分钟。下一步需要 ' +
            duration +
            ' 秒，未启动本次验证。沙箱已释放，请调整上限后新建任务。',
          '系统',
        )
        break
      }
      r.verified = true
      step(
        db,
        r,
        'running',
        '完成执行，等待验收',
        r.checkpoint
          ? '回归测试已全部执行，6 项历史结果已复用。'
          : r.id === 'run_7a94c112'
            ? '入口脚本减少 92 kB，构建验证通过。'
            : r.id === 'run_6f02e881'
              ? '16 项集成测试均已通过。'
              : r.readOnly
                ? '分析完成，检查报告已生成。'
                : '已生成沙箱补丁，尚未合并。',
        'Agent',
        duration,
      )
      r.result =
        r.id === 'run_7a94c112' ? 'build/report.html\n入口文件由 318 kB 减至 226 kB，构建验证通过。' : r.step
      break
    }
    case 'finish':
      check(r.status === 'running' && !!r.verified && !ticket)
      ensure(r.result, '缺少验收结果。')
      step(
        db,
        r,
        'succeeded',
        '验收完成',
        r.readOnly || r.agent === 2 ? '已归档验证结果。' : '已保留沙箱产物，未向源分支写入。',
      )
      break
  }
}
export function decideTool(db: DB, id: string, approve: boolean, note: string, confirmation: string) {
  permit(db)
  const t = db.tickets.find((x) => x.id === id)
  const r = db.runs.find((x) => x.id === t?.run)
  ensure(
    t && t.state === 'pending' && r && r.ticket === id && r.status === 'waiting_approval',
    '请求已处理或任务已结束。',
  )
  if (approve) ensure(confirmation === authTarget(t.operation), '目标不匹配。')
  else ensure(note.trim(), '请填写拒绝原因。')
  const title = (approve ? '批准' : '拒绝') + t.operation.title
  const text = approve
    ? '仅授权本次请求。等待执行 ' + t.operation.tool + '。'
    : '已阻止生产操作。' + note.trim()
  const time = step(db, r, approve ? 'running' : 'aborted', title, text, db.actor, 0, id)
  Object.assign(t, {
    state: approve ? 'approved' : 'rejected',
    grant: approve ? { actor: db.actor, attempt: r.attempt, operation: { ...t.operation } } : undefined,
    reviewer: db.actor,
    decided: time,
    response: note.trim(),
  })
  Object.assign(db.events[0], { diff: t.operation.payload, effect: approve ? '已授权' : '已拒绝' })
}
// The automatic limit belongs to the affected route and model, not to the
// most recently chosen allocation. Reducing or pausing traffic keeps the limit.
export function protectionLimit(config: Config) {
  const incident = routes.find(
    (r) =>
      r.id === config.id &&
      r.project === config.project &&
      r.agent === config.agent &&
      r.status === 'degraded',
  )
  return incident?.traffic ?? 100
}
export const validRouteName = (value: string) => /^[a-z][a-z0-9-]{1,38}[a-z0-9]$/.test(value)
export function validateChange(db: DB, config: Config, base?: Live) {
  if (!canWrite(db.actor)) return '当前为只读身份，请切换为管理员。'
  if (!validRouteName(config.id))
    return '路由名为 3 至 40 位小写字母、数字或短横线，以字母开头，不以短横线结尾。'
  if (!agents[config.agent] || !projects.includes(config.project)) return '项目或模型不可用。'
  if (!Number.isInteger(config.traffic) || config.traffic < 0 || config.traffic > 100)
    return '主集群权重应为 0 至 100 的整数。'
  const current = db.active.find((x) => x.id === config.id)
  if (pendingFor(db, config.id)) return '该路由已有待审核申请，请先处理。'
  if (!base && current) return '路由名已存在，请使用其他名称。'
  if (!base && !config.traffic) return '新路由至少需要分配 1% 流量。'
  if (
    base &&
    (!current || base.id !== config.id || base.project !== config.project || base.version !== current.version)
  )
    return '生产版本已更新，请重新编辑。'
  if (base && !diffFor(base, config).length) return '尚未修改配置。'
  const cap = protectionLimit(config)
  if (config.traffic > cap) return '自动分流仍在生效。该模型的主集群权重不能超过 ' + cap + '%。'
  return ''
}
export function propose(db: DB, after: Config, reason: string, base?: Live) {
  permit(db)
  const error = validateChange(db, after, base)
  ensure(!error, error)
  ensure(reason.trim(), '请填写变更原因。')
  const change: Change = {
    id: idFor(db, 'chg'),
    at: nowOf(db),
    state: 'pending',
    author: db.actor,
    project: after.project,
    before: base ? { ...base } : undefined,
    after: { ...after },
    reason: reason.trim(),
  }
  db.changes.unshift(change)
  record(db, {
    time: change.at,
    title: base ? '提交路由变更' : '申请新增路由',
    category: 'change',
    subject: after.id,
    project: after.project,
    who: db.actor,
    detail: change.reason,
    diff: describe(base, after),
    ref: change.id,
    effect: '待审核',
  })
  return change.id
}
/** Check the same version and resource identity before enabling the control and at commit. */
export function matchesBaseline(db: DB, change: Change) {
  const { before, after } = change
  const current = db.active.find((row) => row.id === after.id)
  if (change.project !== after.project) return false
  if (!before) return !current
  return (
    !!current &&
    before.id === after.id &&
    current.project === after.project &&
    before.project === after.project &&
    current.version === before.version
  )
}

export function decideChange(
  db: DB,
  id: string,
  outcome: Exclude<Verdict, 'pending'>,
  reason: string,
  confirmation: string,
) {
  permit(db)
  const change = db.changes.find((c) => c.id === id)
  ensure(change && change.state === 'pending', '申请已处理。')
  const { before, after } = change
  const withdraw = outcome === 'revoked',
    approve = outcome === 'approved'
  ensure(
    withdraw ? db.actor === change.author : db.actor !== change.author,
    withdraw ? '只有申请人可以撤回。' : '申请人无法审核自己的变更。',
  )
  if (outcome === 'rejected') ensure(reason.trim(), '请填写拒绝原因。')
  const current = db.active.find((x) => x.id === after.id)
  const at = nowOf(db)
  if (approve) {
    ensure(confirmation === after.id, '路由名称不匹配。')
    ensure(matchesBaseline(db, change), '生产版本已更新，请重新提交。')
    ensure(after.traffic <= protectionLimit(after), '当前权重超过自动分流保护上限。')
    const version = (current?.version ?? 0) + 1
    const same = current?.agent === after.agent && current.traffic > 0
    const fresh: Live = {
      ...after,
      version,
      changedAt: at,
      latency: after.traffic && same ? current.latency : 0,
      status: !after.traffic ? 'disabled' : same ? current.status : 'sampling',
    }
    db.active = [fresh, ...db.active.filter((c) => c.id !== fresh.id)]
    change.version = version
  }
  Object.assign(change, { state: outcome, reviewer: db.actor, decided: at, response: reason.trim() })
  record(db, {
    time: at,
    who: db.actor,
    category: 'change',
    subject: after.id,
    project: after.project,
    ref: id,
    title: approve ? '发布路由配置' : withdraw ? '撤回路由申请' : '拒绝路由变更',
    effect: approve ? '已生效' : verdicts[outcome],
    version: change.version,
    detail:
      (approve ? '版本 v' + change.version + ' 已生效。' : '未修改生产配置。') +
      (reason.trim() || change.reason),
    diff: describe(before, after),
  })
}
