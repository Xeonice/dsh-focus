import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pageRegistry, contracts, resolvePage, withPage } from '../scripts/browser/contracts.mjs'
import { configIssues, options } from '../scripts/browser/config.mjs'
import { uiPlan, checkUIConfig } from '../scripts/preflight.mjs'
import { pageStructure } from '../scripts/page-structure.mjs'
import { auditFile } from '../scripts/project-rules.mjs'
import index from '../dist/agent-index.json' with { type: 'json' }

const react = index.items.filter((i) => i.kind === 'react')
const policy = {
  library: new Set(react.map((r) => r.name)),
  apis: new Map(react.map((r) => [r.name, r.api])),
  roots: ['src'],
  approvedPackages: [],
}
const root = { root: 'src/Root.tsx', entry: 'src/Page.tsx', frame: 'app', content: 'queue', route: '/#/home' }
const file = (source, name = 'src/Page.tsx') => auditFile(name, source, policy)
const layout = file(
  `
  import {AppShell as Shell} from '@douglas-agent/kijun'
  export function Root({children}){return <Shell workspace="团队" navigation={links} account={user}>{children}</Shell>}
`,
  'src/Root.tsx',
)
const queue = `import { QueuePage as Inbox } from '@douglas-agent/kijun'
export default function Home(){ return <Inbox {...settings}>{panel}</Inbox> }`
const ui = readFileSync('examples/application/kijun.application.mjs', 'utf8')
const rules = (source, name) => file(source, name).issues.map((x) => x.rule)
const check = (rows, page = root) => pageStructure(rows, { home: page })
test('三个外框与七种内容独立选型，旧版参数保持有效', () => {
  assert.deepEqual(index.pageContracts, contracts)
  assert.equal(Object.keys(contracts.rules).length, 14)
  for (const frame of Object.keys(contracts.frames))
    for (const content of Object.keys(contracts.contents)) {
      const plan = uiPlan({ frame, content })
      assert.equal(plan.executed, false)
      assert.equal(!!plan.shell, frame === 'app')
      assert.equal(!!plan.queue, content === 'queue' && frame === 'app')
      assert.equal('app-toggle' in plan.page.rules, frame === 'app')
      assert.equal('account-menu' in plan.page.rules, frame === 'app')
      assert.equal('queue-title' in plan.page.rules, content === 'queue' && frame === 'app')
      assert.equal('embedded-queue' in plan.page.rules, content === 'queue' && frame !== 'app')
      assert.equal(
        'page-heading' in plan.page.rules,
        frame === 'app' && !['queue', 'custom'].includes(content),
      )
    }
  assert.deepEqual(resolvePage('shell').required, ['AppShell', 'QueuePage'])
  assert.deepEqual(resolvePage('queue').required, ['SplitView'])
  assert.equal(resolvePage('standalone').required.length, 0)
  const user = uiPlan(root)
  assert.equal(Object.keys(user.shell).length, 9)
  assert.ok(user.examples.some((s) => s.id === 'kijun-accountmenu--opened'))
  for (const [id, rule] of Object.entries(contracts.rules)) {
    const item = react.find((i) => i.name === rule.component)
    assert.deepEqual(item.checks[id], rule)
    for (const story of rule.stories)
      assert.ok(
        react.some((i) => i.storyIds.includes(story)),
        story,
      )
  }
})
test('登记页校验范围、文件、能力、路由和命令，拒绝降级、错误选择器及矛盾配置', () => {
  assert.deepEqual(pageRegistry({ home: root }), { home: root })
  assert.deepEqual(options(['--page', 'home', '--engine', 'all']).page, 'home')
  for (const change of [
    { config: '../unchecked.mjs' },
    { entry: 'src/../hidden.ts' },
    { root: 'node_modules/demo/index.tsx' },
    { frame: 'shell' },
    { content: 'business' },
    { extra: false },
    { route: '//off-site' },
    { route: 'https://example.org' },
    { capabilities: { account: 0 } },
    { capabilities: { orders: true } },
    { frame: 'hosted', capabilities: { project: true } },
  ])
    assert.throws(() => pageRegistry({ home: { ...root, ...change } }))
  for (const change of [
    { frame: 'standalone' },
    { content: 'custom' },
    { capabilities: { account: false } },
    { route: '/other' },
  ]) {
    assert.throws(() => withPage(change, root))
  }
  assert.throws(() => pageRegistry({}))
  assert.throws(() => pageRegistry({ '../bad': root }))
  assert.equal(
    configIssues({ frame: 'hosted', content: 'queue' }).some((s) => s.path === 'queue.rows'),
    true,
  )
  assert.equal(
    configIssues({ frame: 'standalone', content: 'detail', shell: {} }).some((s) => s.path === 'shell'),
    true,
  )
  assert.equal(
    configIssues({ frame: 'app', content: 'detail', queue: { rows: 'x' } }).some((s) => s.path === 'queue'),
    true,
  )
  assert.equal(checkUIConfig(ui, root, root).issues.length, 0)
  const table = ui
    .replace("frame: 'app'", "frame: 'standalone'")
    .replace("content: 'queue'", "content: 'queryTable'")
  const legacy = checkUIConfig(table, 'standalone')
  assert.deepEqual(legacy.issues, [])
  assert.equal(legacy.page.content, 'queryTable')
  assert.ok(legacy.page.rules['query-state'])
  assert.ok(checkUIConfig(ui, 'standalone').issues.some((e) => e.path === 'frame'))
  assert.ok(
    checkUIConfig(table, { frame: 'standalone', content: 'detail' }).issues.some((e) => e.path === 'content'),
  )
  assert.ok(checkUIConfig(ui.replace("frame: 'app'", "frame: 'hosted'"), root, root).issues.length)
  assert.equal(
    checkUIConfig(ui.replace('  frame:', '  capabilities:{account:false}, frame:'), root, root).issues.some(
      (i) => i.path === 'page',
    ),
    true,
  )
  assert.equal(
    checkUIConfig(ui.replace("frame: 'app',", '').replace("content: 'queue',", ''), root, root).issues.length,
    0,
  )
  // Parsing declarations must not call the module even on malformed user code.
  delete globalThis.kijunTestRan
  checkUIConfig('globalThis.kijunTestRan=true\n' + ui, root, root)
  assert.equal(globalThis.kijunTestRan, undefined)
})
test('应用根、跨模块别名、包装、宿主与匿名合法。只有未使用导入、不可达入口和缺少能力会失败', () => {
  const src = [layout, file(queue)]
  assert.deepEqual(check(src).issues, [])
  assert.deepEqual(
    check([...src, file("export {Root} from './Root.js'", 'src/index.ts')], { ...root, root: 'src/index.ts' })
      .issues,
    [],
  )
  assert.deepEqual(
    check([file("import {SplitView as Pane} from '@douglas-agent/kijun'; const a=<Pane {...data}/>")], {
      frame: 'hosted',
      content: 'queue',
      entry: root.entry,
    }).issues,
    [],
  )
  const anon = file(
    "import { AppShell } from '@douglas-agent/kijun'; const a=<AppShell workspace='匿名' navigation={nav}>{body}</AppShell>",
    root.root,
  )
  assert.ok(check([anon, src[1]]).issues.some((e) => e.rule === 'page-capability'))
  assert.deepEqual(check([anon, src[1]], { ...root, capabilities: { account: false } }).issues, [])
  assert.ok(check(src, { ...root, entry: 'src/Broken.tsx' }).issues.some((e) => e.rule === 'page-entry'))
  assert.ok(check([layout, file(queue.split('\n')[0])]).issues.some((e) => e.rule === 'page-component'))
  assert.ok(
    check([layout, file(queue.replace('<Inbox', '<Inbox hidden'))]).issues.some(
      (e) => e.rule === 'page-component',
    ),
  )
  const unknown = check([layout, file("import Scene from '@/pages/Scene';export const p=<Scene/>")])
  assert.deepEqual(unknown.issues, [])
  assert.ok(unknown.targets.some((t) => t.target === 'resolve-layout'))
})
test('来源、可访问名称、隐藏与重复布局检查都有最小反例', () => {
  const code = (jsx) =>
    `import {AppShell as A,QueuePage as Q, AccountMenu, SplitView,QueryTable,Grid} from '@douglas-agent/kijun'; const o=${jsx}`
  const cases = [
    ['<A {...p}><A {...q}/></A>', 'app-frame'],
    ['<><A {...p}/><A {...q}/></>', 'app-frame'],
    ['<A navigation={[]} workspace="a"/>', 'app-frame'],
    ['<div hidden><A {...p}/></div>', 'hidden-layout'],
    ['<div style={{display:"none"}}><A {...p}/></div>', 'hidden-layout'],
    ['false && <Q {...p}/>', 'hidden-layout'],
    ['<SplitView {...p}><Q {...q}/></SplitView>', 'nested-split'],
    ['<Grid columns={2}><Q {...p}/></Grid>', 'nested-grid'],
    ['<div data-kijun-region="account"/>', 'region-marker'],
    ['<div aria-label="abc"/>', 'generic-name'],
    ['<pre aria-label="abc"/>', 'generic-name'],
    ['<AccountMenu name="" />', 'page-identity'],
    ['<AccountMenu name="A" items={[{label:"B",value:"b"}]} />', 'interaction-handler'],
    ['<A drawerOpen={open} workspace="团队" navigation={nav}>{page}</A>', 'interaction-handler'],
    ['<QueryTable remote={{total:4}} compare={sort}/>', 'remote-query'],
    ['<QueryTable remote={{total:4}}/>', 'interaction-handler'],
  ]
  for (const [sample, rule] of cases) assert.ok(rules(code(sample)).includes(rule), rule + ' ' + sample)
  for (const sample of [
    'ok ? <A {...p}/> : <A {...q}/>',
    '<div role="group" aria-label="abc"/>',
    '<Grid columns={2}><Q {...p}/><aside/></Grid>',
    '<Grid columns={2}><Q {...p}/>{aside}</Grid>',
    '<Grid columns={2}><Q {...p}/>{ready && <aside/>}</Grid>',
    '<AccountMenu name="宁" />',
  ])
    assert.deepEqual(rules(code(sample)), [], sample)
  assert.ok(rules('[data-kijun-region=header]{padding:0}', 'src/s.css').includes('region-style'))
  const sheet = file('.extra {display:grid;grid-template-columns: var(--ah-queue-width) 1fr}', 'src/s.css')
  assert.ok(
    check([layout, sheet, file(code('<div className="extra"><Q {...p}/></div>'))]).issues.some(
      (s) => s.rule === 'nested-grid',
    ),
  )
  assert.deepEqual(check([layout, sheet, file(queue)]).issues, [])
})
test('组件故事可使用已安装的 storybook/test，普通业务源码仍需依赖审核', () => {
  const src = "import { expect } from 'storybook/test'"
  const story = 'src/Page.stories.tsx'
  assert.deepEqual(rules(src, story), ['dependency'])
  assert.deepEqual(auditFile(story, src, { ...policy, storybook: true }).issues, [])
  assert.ok(
    auditFile(root.entry, src, { ...policy, storybook: true }).issues.some((r) => r.rule === 'dependency'),
  )
})
