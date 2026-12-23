import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

const source = await build({
  stdin: {
    contents: [
      "export * from '../src/workbench/workspace/model'",
      "export * from '../src/workbench/product/domain'",
      "export {routeSnapshot} from '../src/workbench/product/history'",
      "export {reportFilters, href, parse} from '../src/workbench/product/common'",
      "export {weightChange} from '../src/workbench/data'",
      "export {projects,agents,taskLabel,routeStates,isExecuting,taskTone} from '../src/workbench/data'",
      "export {default as scenes} from '../src/workbench/product/scenes.json'",
    ].join('\n'),
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const api = await import(
  'data:text/javascript;base64,' + Buffer.from(source.outputFiles[0].contents).toString('base64')
)
const {
  initial,
  homeProps,
  current,
  projects,
  agents,
  decideTool,
  taskLabel,
  evolve,
  decideChange,
  routeSnapshot,
  delayAt,
  scenes,
} = api
function home(db, page = 'admin', scope = 'all', range = 0) {
  const jumps = []
  const props = homeProps(
    {
      db,
      page,
      scope,
      write: api.canWrite(db.actor),
      singleKeys: false,
      params: new URLSearchParams({ range }),
      go: (...args) => jumps.push(args),
    },
    () => {},
  )
  return { props, jumps }
}
test('工作台与管理后台各有八个独立场景，路径与导航一致', () => {
  assert.equal(scenes.length, 16)
  assert.equal(new Set(scenes.map((s) => s.id)).size, 16)
  assert.equal(scenes.filter((s) => s.admin).length, 8)
  for (const s of scenes) assert.equal(api.parse('#/' + s.path).page, s.id)
  assert.equal(api.parse('#/unknown').page, 'home')
})
test('工作台与后台使用同一项目范围与比较周期。待审申请单列，不改变线上配置', () => {
  const db = initial()
  for (const scope of ['all', ...projects]) {
    for (const range of [0, 1, 2]) {
      for (const page of ['home', 'admin']) {
        const { props } = home(db, page, scope, range)
        const admin = page === 'admin'
        assert.equal(props.range, range)
        assert.equal(props.admin, admin)
        assert.equal(props.project, scope)
        for (const list of [props.routes, props.tasks, props.events, props.waiting])
          assert.ok(list.every((item) => scope === 'all' || item.project === scope))
        assert.equal(props.waiting.length, admin && ['payments-api', 'all'].includes(scope) ? 1 : 0)
      }
    }
  }
  const { props, jumps } = home(db)
  props.waiting[0].open()
  assert.deepEqual(jumps, [['changes', 'chg_204']])
  const weight = (d) => current(d, 'all').routes.find((x) => x.id === 'payments-review').traffic
  assert.equal(weight(db), 75)
  decideChange(db, 'chg_204', 'approved', '', 'payments-review')
  assert.equal(weight(db), 90)
  assert.equal(home(db).props.waiting.length, 0)
  assert.equal(current(db, 'all').events[0].who, 'Douglas')
  assert.match(current(db, 'all').events[0].diff, /traffic: 90%/)
})
test('选择项目并按模型跳转只导航一次，序号零和相似模型名不混淆', async () => {
  for (const [index, agent] of agents.entries()) {
    const { props, jumps } = home(initial())
    props.changeProject('web-console')
    props.go('routes', agent.model)
    await Promise.resolve()
    assert.deepEqual(jumps, [['routes', undefined, { model: index }, 'web-console']])
  }
})
test('审批入口、单次授权、执行、验收与实际操作人同步到首页', () => {
  const db = initial()
  const { props, jumps } = home(db, 'home')
  const ticket = db.tickets[0]
  const run = () => current(db, 'all').tasks.find((r) => r.id === ticket.run)
  props.openTask(run())
  assert.deepEqual(jumps[0], ['approvals', ticket.id])
  db.actor = 'Min'
  decideTool(db, ticket.id, true, '', api.authTarget(ticket.operation))
  assert.equal(taskLabel(run()), '待执行')
  assert.ok(api.attention(run()))
  assert.equal(run().approval, undefined)
  assert.equal(current(db, 'all').events[0].who, 'Min')
  props.openTask(run())
  assert.equal(jumps[1][0], 'run')
  evolve(db, ticket.run, 'execute')
  assert.equal(taskLabel(run()), '已完成')
  evolve(db, 'run_7a94c112', 'next')
  assert.equal(taskLabel(current(db, 'all').tasks[0]), '待验收')
  assert.ok(api.attention(current(db, 'all').tasks[0]))
})
test('首页和内页使用同一时间基准，同一分钟的延迟样本完全相同', () => {
  const db = initial(1797949620123)
  const rows = current(db, 'all')
  for (const event of rows.events) assert.equal(event.age, Math.floor((api.asOf(db) - event.when) / 60000))
  for (const route of rows.routes) {
    const { line } = routeSnapshot(route, db.anchor)
    if (!route.latency) assert.equal(line.length, 0)
    for (const point of line) {
      const ago = (db.anchor - point.time) / 60000
      assert.equal(delayAt(route, ago), Number.isFinite(point.y) ? point.y : 0)
    }
  }
  assert.equal(api.routeStates.disabled, '仅备用')
})

test('首页的详情、审批、调权、待审申请与单路审计分流正确，观察者不进入编辑', () => {
  const db = initial()
  const work = home(db, 'home')
  const r = work.props.tasks.find((r) => r.id === db.tickets[0].run)
  work.props.openTask(r)
  work.props.openTask(r, 'detail')
  assert.deepEqual(
    work.jumps.map((j) => j.slice(0, 2)),
    [
      ['approvals', db.tickets[0].id],
      ['run', r.id],
    ],
  )
  const panel = home(db)
  const target = panel.props.routes.find((r) => r.id === 'auth-eval')
  panel.props.openRoute(target)
  panel.props.editRoute(target)
  panel.props.waiting[0].open()
  panel.props.auditRoute(target)
  assert.deepEqual(
    panel.jumps.map((j) => j.slice(0, 2)),
    [
      ['route', 'auth-eval'],
      ['edit', 'auth-eval'],
      ['changes', 'chg_204'],
      ['audit', undefined],
    ],
  )
  assert.deepEqual(panel.jumps.at(-1).slice(2), [{ q: 'auth-eval', object: 'route' }, 'auth-service'])
  db.actor = 'Jun'
  assert.equal(home(db).props.editRoute, undefined)
})
test('在等用户确认、执行和验收时，工作台、任务、审计与沙箱均不显示为执行中', () => {
  const db = initial()
  const waiting = (id, expected) => {
    const item = current(db, 'all').tasks.find((r) => r.id === id)
    assert.equal(taskLabel(item), expected)
    assert.equal(api.isExecuting(item), false)
    assert.equal(api.attention(item), true)
    assert.equal(api.taskTone(item), 'waiting_input')
    assert.equal(db.events[0].effect, expected === '待执行' ? '已授权' : expected)
  }
  const t = db.tickets[0]
  decideTool(db, t.id, true, '', api.authTarget(t.operation))
  waiting(t.run, '待执行')
  const id = api.createTask(db, {
    agent: 0,
    goal: '检查首页排版',
    budget: 30,
    readOnly: true,
    project: 'web-console',
    branch: 'main',
  })
  waiting(id, '待确认')
  evolve(db, id, 'start')
  assert.ok(api.isExecuting(db.runs[0]))
  evolve(db, id, 'next')
  waiting(id, '待验收')
})
test('变更模型后保留历史样本，首页当前曲线清空，不能把旧延迟记在新模型名下', () => {
  const db = initial()
  const before = db.active.find((r) => r.id === 'auth-eval')
  const id = api.propose(
    db,
    { project: before.project, id: before.id, agent: 3, traffic: 40 },
    '切换主模型',
    before,
  )
  db.actor = 'Min'
  decideChange(db, id, 'approved', '', before.id)
  const r = current(db, 'all').routes.find((r) => r.id === before.id)
  assert.equal(r.status, 'sampling')
  assert.equal(delayAt(r, 0), 0)
  assert.equal(delayAt(r, 20), 0)
  assert.equal(routeSnapshot(r, db.anchor).observed.agent, before.agent)
})
test('工作台、用量和项目切换保留统计周期与分组，其他清单不带统计筛选', () => {
  const { reportFilters, href, parse } = api
  const params = new URLSearchParams('range=1&group=agent&project=web-console&q=test')
  for (const target of ['usage', 'home']) {
    const link = href('payments-api', target, undefined, reportFilters(target, params))
    const view = parse(link)
    assert.equal(view.scope, 'payments-api')
    assert.equal(view.params.get('range'), '1')
    assert.equal(view.params.get('group'), 'agent')
    assert.equal(view.params.get('q'), null)
  }
  assert.deepEqual(reportFilters('admin', params), { range: '1' })
  assert.equal(reportFilters('tasks', params), undefined)
  assert.deepEqual(reportFilters('usage', new URLSearchParams('range=7&group=x')), {})
})
test('待办显示具体操作，观察者禁用创建入口，单键偏好传到队列', () => {
  const db = initial()
  const list = current(db, 'all').tasks.filter(api.attention)
  assert.deepEqual(
    list
      .filter((t) => t.approval)
      .map((t) => t.approval.title)
      .sort(),
    ['创建唯一索引', '发送对账结果'].sort(),
  )
  for (const page of ['home', 'admin']) {
    db.actor = 'Jun'
    assert.match(home(db, page).props.createDisabled, /观察者/)
    assert.equal(home(db, page).props.singleKeys, false)
    db.actor = 'Min'
    assert.equal(home(db, page).props.createDisabled, undefined)
  }
})
test('待审、发布、拒绝及撤回的权重说明与实际生效值一致', () => {
  for (const result of ['approved', 'rejected', 'revoked']) {
    const db = initial()
    const events = () => current(db, 'all').events.filter((e) => e.target === 'payments-review')
    const request = () => events().find((e) => e.id === 'act_822')
    assert.equal(api.weightChange(request()), '拟调至 90% · 待审核')
    if (result === 'revoked') db.actor = 'Min'
    decideChange(db, 'chg_204', result, '样例审核', 'payments-review')
    assert.equal(api.weightChange(request()), '拟调至 90%')
    assert.equal(api.weightChange(events()[0]), result === 'approved' ? '75% → 90%' : '拟调至 90% · 未生效')
    assert.equal(db.active.find((r) => r.id === 'payments-review').traffic, result === 'approved' ? 90 : 75)
  }
})

test('普通列表搜索不写入路由参数，明确指向审计对象的稳定链接可还原', () => {
  for (const path of ['tasks', 'audit', 'routes', 'changes']) {
    const view = api.parse('#/' + path + '?project=auth-service&q=hello&object=unknown')
    assert.equal(view.scope, 'auth-service')
    assert.equal(view.params.has('q'), false)
  }
  for (const [object, q] of [
    ['route', 'auth-eval'],
    ['task', 'run_7a94c112'],
  ]) {
    const view = api.parse(api.href('all', 'audit', undefined, { object, q }))
    assert.equal(view.params.get('object'), object)
    assert.equal(view.params.get('q'), q)
  }
})
