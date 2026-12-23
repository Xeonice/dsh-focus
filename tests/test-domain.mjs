import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('.', import.meta.url))
const source = await build({
  stdin: {
    contents:
      "export * from '../src/workbench/product/domain';export * from '../src/workbench/product/history';export {projects} from '../src/workbench/data'",
    resolveDir: cwd,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})
const api = await import(
  'data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64')
)
const {
  initial,
  evolve,
  createTask,
  decideTool,
  decideChange,
  propose,
  allocated,
  boxID,
  report,
  seriesFor,
  routeSnapshot,
  projects,
} = api
const baseTask = {
  agent: 0,
  budget: 30,
  project: 'web-console',
  branch: 'main',
  goal: '复核首屏依赖',
  readOnly: true,
}
const auth = (d) => d.active.find((x) => x.id === 'auth-eval')
const modify = (d, overrides = {}) =>
  propose(
    d,
    { id: 'auth-eval', project: 'auth-service', agent: 2, traffic: 35, ...overrides },
    '减轻主集群负载',
    auth(d),
  )
const total = (a) => a.reduce((x, y) => x + y, 0)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, a + ' ≠ ' + b)
test('同一项目和日期的历史汇总与分桶一致，按不同周期查询不会重写过去', () => {
  for (const admin of [true, false]) {
    for (const scope of ['all', ...projects]) {
      const day = report(scope, 0, admin)
      if (scope === 'all') {
        assert.equal(day.total, admin ? 18642 : 2568)
        assert.equal(day.spend, admin ? 16384 : 4820000)
      }
      for (const range of [0, 1, 2]) {
        const stats = report(scope, range, admin)
        assert.equal(total(stats.rows.flatMap((r) => r.byAgent)), stats.spend)
        assert.equal(total(stats.rows.flatMap((r) => r.parts)), stats.total)
        const length = [288, 48, 12][range]
        const count = seriesFor(scope, range, admin, 0, 1)
        const spend = seriesFor(scope, range, admin, 3, 1).map((n) => n * (admin ? 100 : 1))
        near(total(count), stats.total)
        near(total(spend), stats.spend)
        near(total(count.slice(-length)), day.total)
        near(total(spend.slice(-length)), day.spend)
        const rate = seriesFor(scope, range, admin, 1, 1)
        const duration = seriesFor(scope, range, admin, 2, 1)
        const ratio = count.length / rate.length
        const weights = rate.map((_, i) => total(count.slice(i * ratio, (i + 1) * ratio)))
        const fails = rate.map((v, i) => (weights[i] ? (100 - v) * 0.01 * weights[i] : 0))
        const seconds = duration.map((v, i) => (weights[i] ? weights[i] * v : 0))
        near(total(fails), stats.errors)
        near(total(seconds) / stats.total, stats.duration)
        near(total(fails.slice(-length / ratio)), day.errors)
        near(total(seconds.slice(-length / ratio)) / day.total, day.duration)
        assert.ok(rate.every((v, i) => (weights[i] ? v >= 0 && v <= 100 : Number.isNaN(v))))
      }
    }
  }
})
test('计划取消不产生沙箱，多个任务不复用实例标识', () => {
  const d = initial()
  const a = createTask(d, baseTask),
    b = createTask(d, baseTask)
  const r = d.runs.find((x) => x.id === a)
  assert.equal(allocated(r), false)
  evolve(d, a, 'stop')
  assert.equal(allocated(r), false)
  assert.match(r.step, /未分配沙箱/)
  assert.throws(() => evolve(d, a, 'resume'))
  evolve(d, b, 'start')
  assert.equal(allocated(d.runs[0]), true)
  assert.equal(new Set(d.runs.map(boxID)).size, d.runs.length)
  assert.throws(() => createTask(d, { ...baseTask, agent: 1, readOnly: false }))
})
test('验证、暂停、继续、验收保留实际产物，追加指令使旧验收失效', () => {
  const d = initial(),
    id = createTask(d, baseTask),
    r = d.runs[0]
  for (const c of ['start', 'next', 'pause', 'resume']) evolve(d, id, c)
  assert.match(r.result, /检查报告/)
  evolve(d, id, 'steer', '请补充对比')
  assert.equal(r.verified, false)
  assert.equal(r.result, undefined)
  assert.throws(() => evolve(d, id, 'finish'))
  for (const c of ['next', 'pause', 'resume', 'finish']) evolve(d, id, c)
  assert.equal(r.status, 'succeeded')
  assert.match(r.result, /检查报告/)
  assert.throws(() => evolve(d, id, 'steer', '无效指令'))
})
test('授权与执行分离，目标不匹配或重复使用会被拒绝', () => {
  for (const index of [0, 1]) {
    const d = initial(),
      t = d.tickets[index],
      target = api.authTarget(t.operation)
    const snapshot = structuredClone(t.operation)
    assert.throws(() => evolve(d, t.run, 'execute'))
    assert.throws(() => decideTool(d, t.id, true, '', 'wrong'))
    decideTool(d, t.id, true, '', target)
    assert.equal(t.state, 'approved')
    assert.equal(t.consumed, undefined)
    assert.throws(() => evolve(d, t.run, 'finish'))
    assert.throws(() => evolve(d, t.run, 'steer', '修改内容'))
    evolve(d, t.run, 'execute')
    assert.equal(d.runs[0].status, 'succeeded')
    assert.ok(t.consumed)
    assert.deepEqual(t.operation, snapshot)
    assert.throws(() => evolve(d, t.run, 'execute'))
    assert.equal(d.events.filter((e) => e.ref === t.id).length, 3)
  }
})
test('拒绝、授权前中止与授权后中止均不会绕过生产审批', () => {
  for (const scenario of ['deny', 'stop', 'invalidate']) {
    const d = initial(),
      t = d.tickets[0]
    if (scenario === 'deny') {
      assert.throws(() => decideTool(d, t.id, false, ' ', ''))
      decideTool(d, t.id, false, '需要修改索引', '')
      assert.equal(t.response, '需要修改索引')
    } else {
      if (scenario === 'invalidate') decideTool(d, t.id, true, '', api.authTarget(t.operation))
      evolve(d, t.run, 'stop')
      if (scenario === 'invalidate') assert.ok(t.invalidated)
      else assert.equal(t.state, 'revoked')
    }
    for (const c of ['start', 'resume', 'retry', 'next', 'execute', 'finish'])
      assert.throws(() => evolve(d, t.run, c))
    assert.throws(() => decideTool(d, t.id, true, '', api.authTarget(t.operation)))
    assert.equal(d.tickets.length, 2)
  }
})
test('内存超限只能恢复一次，原始日志和快照可回查', () => {
  const d = initial(),
    r = d.runs.find((r) => r.status === 'failed')
  const original = structuredClone(r.logs),
    box = boxID(r)
  evolve(d, r.id, 'retry')
  assert.equal(r.memory, 8)
  assert.notEqual(box, boxID(r))
  assert.match(r.step, /第 7/)
  assert.ok(r.checkpoint)
  assert.deepEqual(r.logs.slice(0, original.length), original)
  assert.throws(() => evolve(d, r.id, 'retry'))
})
test('申请期间保持线上权重和延迟，限额、双人审核、目标确认和重复提交均有效', () => {
  const d = initial(),
    before = structuredClone(auth(d)),
    old = structuredClone(d.events)
  assert.throws(() => modify(d, { traffic: 85 }))
  const id = modify(d)
  assert.deepEqual(auth(d), before)
  assert.throws(() => modify(d))
  assert.throws(() => decideChange(d, id, 'approved', '', 'auth-eval'))
  d.actor = 'Min'
  assert.throws(() => decideChange(d, id, 'approved', '', 'wrong'))
  assert.throws(() => decideChange(d, id, 'revoked', '', ''))
  decideChange(d, id, 'approved', '', 'auth-eval')
  assert.equal(auth(d).traffic, 35)
  assert.equal(auth(d).version, before.version + 1)
  assert.equal(auth(d).latency, 2810)
  assert.equal(auth(d).status, 'degraded')
  assert.equal(d.events[0].ref, id)
  assert.equal(d.events[1].effect, '待审核')
  assert.deepEqual(d.events.slice(2), old)
  assert.throws(() => decideChange(d, id, 'approved', '', 'auth-eval'))
})
test('撤回、驳回与生产版本变更不会覆盖当前版本', () => {
  for (const mode of ['revoked', 'rejected', 'stale']) {
    const d = initial(),
      id = modify(d)
    if (mode !== 'revoked') d.actor = 'Min'
    if (mode === 'stale') auth(d).version++
    const before = structuredClone(auth(d))
    if (mode === 'stale') assert.throws(() => decideChange(d, id, 'approved', '', 'auth-eval'))
    else {
      if (mode === 'rejected') assert.throws(() => decideChange(d, id, mode, '', ''))
      decideChange(d, id, mode, '复核', '')
    }
    assert.deepEqual(auth(d), before)
  }
})
test('新增只在批准后可见，模型替换不伪造样本，历史观测独立于当前配置', () => {
  const d = initial()
  const config = { id: 'new-route', project: 'web-console', agent: 1, traffic: 90 }
  const id = propose(d, config, '接入')
  assert.ok(!d.active.some((x) => x.id === config.id))
  d.actor = 'Min'
  decideChange(d, id, 'approved', '', config.id)
  const route = d.active.find((r) => r.id === config.id)
  assert.equal(route.status, 'sampling')
  assert.equal(route.latency, 0)
  assert.equal(routeSnapshot(route, d.anchor).line.length, 0)
  assert.throws(() => propose(d, config, '重复'))
  const observed = routeSnapshot(auth(d), d.anchor)
  const swap = modify(d, { agent: 1 })
  d.actor = 'Douglas'
  decideChange(d, swap, 'approved', '', 'auth-eval')
  assert.equal(auth(d).latency, 0)
  assert.equal(auth(d).status, 'sampling')
  assert.deepEqual(observed, routeSnapshot(auth(d), d.anchor))
  const docs = routeSnapshot(
    d.active.find((r) => r.id === 'docs-writer'),
    d.anchor,
  ).line
  assert.equal(docs.find((p) => Number.isFinite(p.y)).time, d.anchor - 32 * 60000)
})
test('观察者没有变更、审批、创建或控制任务的权限', () => {
  const d = initial(),
    id = modify(d)
  d.actor = 'Jun'
  const before = structuredClone(d)
  assert.throws(() => decideChange(d, id, 'approved', '', 'auth-eval'))
  assert.throws(() => createTask(d, baseTask))
  assert.throws(() => evolve(d, d.runs[1].id, 'pause'))
  assert.throws(() => propose(d, { id: 'new-route', project: 'web-console', agent: 0, traffic: 60 }, '测试'))
  assert.throws(() => decideTool(d, d.tickets[0].id, true, '', 'pg-prod-01'))
  assert.deepEqual(d, before)
})

test('降级保护独立于手动权重，允许在保护范围内恢复，停用和换回模型不能抬高上限', () => {
  const d = initial()
  const publish = (traffic, agent = 2) => {
    d.actor = 'Douglas'
    const id = modify(d, { traffic, agent })
    d.actor = 'Min'
    decideChange(d, id, 'approved', '', 'auth-eval')
  }
  publish(35)
  assert.equal(api.protectionLimit(auth(d)), 65)
  publish(65)
  assert.equal(auth(d).traffic, 65)
  assert.equal(auth(d).status, 'degraded')
  publish(0)
  assert.equal(auth(d).status, 'disabled')
  assert.throws(() => modify(d, { traffic: 66 }), /65%/)
  publish(45)
  assert.equal(auth(d).status, 'sampling')
  assert.equal(auth(d).latency, 0)
  assert.equal(api.protectionLimit(auth(d)), 65)
  publish(90, 1)
  assert.throws(() => modify(d, { traffic: 100 }), /65%/)
})
test('恢复前后的实例分别保存起止时间、执行秒数和日志，等待恢复时间不计入执行', () => {
  const db = initial(),
    task = db.runs.find((r) => r.status === 'failed')
  const failedAt = task.updated,
    consumed = task.seconds
  evolve(db, task.id, 'retry')
  const [restored, previous] = api.sandboxInstances(task)
  assert.equal(restored.attempt, 2)
  assert.equal(restored.seconds, 0)
  assert.equal(restored.created, previous.releasedAt)
  assert.ok(restored.created > failedAt)
  assert.equal(previous.updated, failedAt)
  assert.equal(previous.seconds, consumed)
  assert.equal(previous.logs.at(-1).time, failedAt)
  assert.deepEqual([...previous.logs, ...restored.logs], task.logs)
  evolve(db, task.id, 'next')
  const [updated, first] = api.sandboxInstances(task)
  assert.equal(updated.seconds, 24)
  assert.equal(updated.logs[0].title, '从检查点恢复')
  assert.equal(task.seconds, first.seconds + updated.seconds)
  assert.equal(first.seconds, consumed)
  assert.equal(first.result, undefined)
  assert.equal(first.verified, false)
})

test('中止与撤回分开审计，授权后撤销保留原决定且不再执行', () => {
  for (const approved of [false, true]) {
    const d = initial()
    const t = d.tickets[0]
    if (approved) decideTool(d, t.id, true, '', api.authTarget(t.operation))
    const prior = t.decided
    evolve(d, t.run, 'stop')
    const [revoke, stop] = d.events
    assert.equal(stop.category, 'task')
    assert.equal(stop.ref, undefined)
    assert.equal(revoke.category, 'approval')
    assert.equal(revoke.ref, t.id)
    assert.equal(revoke.subject, t.run)
    assert.equal(revoke.effect, approved ? '授权已失效' : '已撤回')
    assert.equal(revoke.time, approved ? t.invalidated : t.decided)
    assert.ok(revoke.time > stop.time)
    if (approved) {
      assert.equal(t.decided, prior)
      assert.ok(d.events.some((e) => e.ref === t.id && e.time === prior))
    }
    assert.throws(() => evolve(d, t.run, 'execute'))
  }
})
test('路由示例和生产表单共用 3–40 位命名规则', () => {
  for (const id of ['a-b', 'a00', 'abc', 'a'.repeat(40)]) assert.equal(api.validRouteName(id), true)
  for (const id of ['-a1', '1aa', 'ba-', 'AAa', 'a'.repeat(41), 'ab', ' a-1', '路由'])
    assert.equal(api.validRouteName(id), false)
})

test('Storybook 时钟从示例时刻推进，同一场景写入顺序可复现', () => {
  for (const now of [new Date(2020, 0, 1, 10, 42).getTime(), new Date(2099, 0, 1, 10, 42).getTime()]) {
    const d = initial(now)
    d.sampleClock = true
    const id = modify(d)
    assert.equal(d.events[0].time, now + 1000)
    d.actor = 'Min'
    decideChange(d, id, 'approved', '', 'auth-eval')
    assert.equal(d.events[0].time, now + 2000)
    assert.equal(auth(d).changedAt, api.asOf(d))
  }
})
test('审核与发布共用基线校验，项目与版本漂移都阻止生效', () => {
  for (const field of ['project', 'version']) {
    const d = initial(),
      change = d.changes[0]
    assert.ok(api.matchesBaseline(d, change))
    const live = d.active.find((r) => r.id === change.after.id)
    live[field] = field === 'version' ? live.version + 1 : 'docs-site'
    assert.equal(api.matchesBaseline(d, change), false)
    assert.throws(() => decideChange(d, change.id, 'approved', '', change.after.id), /生产版本/)
    assert.equal(change.state, 'pending')
    decideChange(d, change.id, 'rejected', '申请已过期', '')
    assert.equal(change.state, 'rejected')
  }
})

test('执行预算按模拟执行秒数限制，超额前停止且不能通过验收或恢复绕过', () => {
  const d = initial()
  const id = createTask(d, { ...baseTask, budget: 15 })
  const run = d.runs.find((r) => r.id === id)
  evolve(d, id, 'start')
  for (let i = 0; i < 37; i++) {
    evolve(d, id, 'next')
    assert.ok(run.result)
    evolve(d, id, 'steer', '检查下一处依赖')
  }
  assert.equal(run.seconds, 893)
  evolve(d, id, 'next')
  assert.equal(run.seconds, 893)
  assert.equal(run.status, 'budget_exceeded')
  assert.equal(run.result, undefined)
  assert.equal(d.events[0].who, '系统')
  assert.match(d.events[0].detail, /上限 15 分钟/)
  for (const action of ['finish', 'next', 'steer', 'resume', 'retry', 'start']) {
    assert.throws(() => evolve(d, id, action, '补充步骤'))
  }
})
test('新建与重新规划只接受该项目可用的分支和符合智能体约束的参数', () => {
  const d = initial()
  const before = structuredClone(d)
  for (const patch of [
    { branch: 'unknown/feature' },
    { project: 'unknown' },
    { agent: 1, readOnly: false },
    { agent: 99 },
    { budget: 1.5 },
    { goal: '  短 ' },
    { goal: '多'.repeat(501) },
  ])
    assert.throws(() => createTask(d, { ...baseTask, ...patch }))
  assert.deepEqual(d, before)
})
test('一次性授权校验授权人、执行轮次、请求内容和目标，审计同时保留触发人与执行者', () => {
  for (const index of [0, 1]) {
    const d = initial()
    const ticket = d.tickets[index]
    const run = d.runs.find((r) => r.id === ticket.run)
    const reviewer = d.actor
    decideTool(d, ticket.id, true, '', api.authTarget(ticket.operation))
    const entries = d.events.length
    d.actor = 'Min'
    assert.throws(() => evolve(d, run.id, 'execute'), /仅本次授权人/)
    d.actor = reviewer
    run.attempt++
    assert.throws(() => evolve(d, run.id, 'execute'), /不符/)
    run.attempt--
    for (const key of ['target', 'payload', 'env', 'tool']) {
      const saved = ticket.operation[key]
      ticket.operation[key] = saved + '-new'
      assert.throws(() => evolve(d, run.id, 'execute'), /不符/)
      ticket.operation[key] = saved
    }
    assert.equal(ticket.consumed, undefined)
    assert.equal(d.events.length, entries)
    evolve(d, run.id, 'execute')
    assert.equal(d.events[0].who, 'Agent')
    assert.equal(d.events[0].initiatedBy, reviewer)
    assert.throws(() => evolve(d, run.id, 'execute'))
  }
})
test('发布新版本不会把旧审计中记录的 v12 替换为当前路由版本', () => {
  const d = initial()
  const history = structuredClone(d.events.find((e) => e.id === 'act_817'))
  assert.equal(history.version, 12)
  assert.equal(history.subject, 'auth-eval')
  const id = modify(d)
  d.actor = 'Min'
  decideChange(d, id, 'approved', '', 'auth-eval')
  assert.equal(d.events[0].version, 13)
  assert.equal(auth(d).version, 13)
  assert.deepEqual(
    d.events.find((e) => e.id === 'act_817'),
    history,
  )
})
