import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
  existsSync,
  symlinkSync,
  copyFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { auditFile } from '../scripts/project-rules.mjs'
import { skillFiles } from '../scripts/skill-files.mjs'
import manifest from '../component-manifest.json' with { type: 'json' }

const library = new Set(manifest.components.filter((row) => row.kind === 'react').map((row) => row.name))
const inspect = (source, file = 'src/App.tsx') =>
  auditFile(file, source, { library, roots: ['src'], approvedPackages: ['react-router-dom'] })
const rules = (source, file) => inspect(source, file).issues.map((item) => item.rule)

test('浏览器复核线索记录业务组件位置，不把静态使用当成交互通过', () => {
  const input = [
    'import { Queue as Q, Button as B, Drawer, Link, Dialog, Menu, CodeDiff, SplitView } from "@douglas-agent/kijun"',
    'const nav = <B aria-pressed={active}>项目</B>',
    'const list = <Q />',
    'const drawer = createElement(Drawer, {})',
    'const plain = <B>操作</B>',
    'const heading = <div aria-label="策略">...</div>',
    'const group = <div role="group" aria-label="策略">...</div>',
    'const counted = <B aria-label="审批">审批 2</B>',
    'const bar = createElement(Link, { "aria-labelledby": title })',
    'const review = <Dialog />',
    'const menu = <Menu />',
    'const diff = <CodeDiff />',
    'const split = <SplitView />',
  ].join('\n')
  assert.deepEqual(
    inspect(input).browser.map((x) => [x.line, x.component, x.target]),
    [
      [2, 'Button', 'selected-contrast'],
      [3, 'Queue', 'queue-status'],
      [3, 'Queue', 'queue-identity'],
      [4, 'Drawer', 'drawer-contrast'],
      [6, 'div', 'accessible-name'],
      [8, 'Button', 'accessible-name'],
      [9, 'Link', 'accessible-name'],
      [10, 'Dialog', 'dialog-focus'],
      [10, 'Dialog', 'dialog-target'],
      [11, 'Menu', 'expanded-navigation-name'],
      [12, 'CodeDiff', 'panel-scroll'],
      [13, 'SplitView', 'responsive-layout'],
      [13, 'SplitView', 'panel-keyboard'],
    ],
  )
})

test('弹窗直接取首行回退时指出来源，不阻止正常的列表浏览和已固定目标', () => {
  const result = inspect(
    [
      'import { Dialog as D } from "@douglas-agent/kijun"',
      'const item = useMemo(() => { if (!rows.length) return null; return rows.find(match) ?? rows[0] }, [rows])',
      'const pinned = useMemo(() => { if (open && snapshot) return snapshot; return rows.find(match) ?? rows[0] }, [snapshot, rows, open])',
      'const list = <QueueView value={item} />',
      'const a = <ApproveDialog request={item} />',
      'const b = <RejectDialog request={pinned} />',
      'const c = createElement(D, { title: rows.find(match) || rows[0] })',
      'const d = <Dialog title={rows.find(match) ?? other[0]} />',
    ].join('\n'),
  )
  assert.deepEqual(
    result.browser
      .filter((x) => x.target === 'dialog-selection-fallback')
      .map((x) => [x.line, x.originLine, x.prop]),
    [
      [5, 2, 'request'],
      [7, 7, 'title'],
    ],
  )
  assert.deepEqual(result.issues, [])
})

test('项目规则识别条件分支、别名、不同 JSX 写法和包边界', () => {
  for (const [code, expected] of [
    ['returning && <button/>', 'native-control'],
    ['const x=<span role={"checkbox"}/>', 'interactive-role'],
    ['const x=<span {...{onClick:send}}/>', 'native-action'],
    ['const x=<span onKeyDownCapture={send}/>', 'native-action'],
    ['const x=<span tabIndex={0}/>', 'native-action'],
    ['React.createElement("select")', 'native-control'],
    ['import {createElement as h} from "react";h("span",{role:"button"})', 'interactive-role'],
    ['import {jsx as create} from "react/jsx-runtime";create("dialog",{})', 'native-control'],
    ['import {Dialog} from "@douglas-agent/kijun/dist/core.js"', 'private-import'],
    ['import "@douglas-agent/kijun/tokens.css"', 'private-import'],
    ['import * as Kijun from "@douglas-agent/kijun"', 'public-import'],
    ['import {ApprovalReview} from "@douglas-agent/kijun"', 'public-import'],
    ['const {Button}=require("@douglas-agent/kijun")', 'public-import'],
    ['const x = import("@mui/material/Button")', 'foreign-ui'],
    ['export {Form} from "antd"', 'foreign-ui'],
    ['import {X} from "lucide-react"', 'foreign-ui'],
    ['import "./theme.scss"', 'unsupported'],
    ['import {Control} from "another-library"', 'dependency'],
    ['import "../unreviewed/button"', 'outside-scope'],
    ['const x = <article className="ah-button"/>', 'private-class'],
    ['const x = <i style={{zIndex: 100}}/>', 'layer'],
    ['const x=<main style={{"--ah-bg-canvas": tone}}/>', 'token'],
    ['let x = <p style={{color: "var(--ah-unknown)"}}/>', 'token'],
    ['let x = <Tag style={{backgroundColor: open ? "#bad" : "transparent"}}/>', 'color'],
    ['const warning={border:"1px solid red"}; let x=<Box style={warning}/>', 'color'],
    ['const x=<path stroke="#123"/>', 'color'],
    ['const x=<html data-theme="blue"/>', 'theme'],
    ['const broken= <div>', 'parse'],
  ])
    assert.ok(rules(code).includes(expected), code)
  const valid = inspect(
    [
      'import {Theme as Scope, Button as Save, statusText, type ButtonProps} from "@douglas-agent/kijun"',
      'import {createElement} from "react"',
      'import {Outlet} from "react-router-dom"',
      'import "./App.css"',
      'import type {GetProps} from "@douglas-agent/kijun"',
      'const view=<Scope mode="dark"><section tabIndex={-1}><pre>{"<button>"}</pre>',
      '<Save style={{backgroundColor:"var(--ah-bg-surface)"}}>保存</Save><Outlet/>',
      '<svg><path stroke="currentColor" fill="url(#abc)"/></svg></section></Scope>',
    ].join('\n'),
  )
  assert.deepEqual(valid.issues, [])
  assert.deepEqual(valid.components, ['Button', 'Theme'])
  assert.deepEqual(valid.tokens, ['--ah-bg-surface'])
  assert.deepEqual(valid.themes, ['src/App.tsx'])
})

test('普通 CSS 和 JSX 采用相同令牌限制，CSS 还检查外部样式、私有选择器及语法', () => {
  const file = 'src/App.module.css'
  const invalid = inspect(
    [
      '@import "antd/dist/reset.css";',
      '.form .ah-button {',
      '  --ah-bg-surface: var(--surface);',
      '  border: 1px solid #222;',
      '  color: rebeccapurple;',
      '  background: var(--ah-missing);',
      '  z-index: 2000;',
      '}',
    ].join('\n'),
    file,
  )
  assert.deepEqual(
    invalid.issues.map(({ rule, line }) => [rule, line]).sort(),
    [
      ['foreign-ui', 1],
      ['private-class', 2],
      ['token', 3],
      ['color', 4],
      ['color', 5],
      ['token', 6],
      ['layer', 7],
    ].sort(),
  )
  assert.ok(rules('p { color:', file).includes('parse'))
  assert.deepEqual(rules('p {z-index:+010}', file), ['layer'])
  assert.deepEqual(
    rules(
      'p{content:"red #fff"; background:url(#fff); color:var(--ah-text-primary);z-index:0} /* #fff */',
      file,
    ),
    [],
  )
})

const root = mkdtempSync(join(tmpdir(), 'kijun-consumer-'))
after(() => rmSync(root, { recursive: true, force: true }))
function write(base, name, content) {
  writeFileSync(join(base, name), content)
}
const read = (base, name) => readFileSync(join(base, name), 'utf8')

test('安装实际 tgz 后离线初始化、查询并检查消费项目，失败时不可静默跳过', () => {
  const app = join(root, 'console')
  mkdirSync(join(app, 'src'), { recursive: true })
  const [pkg] = JSON.parse(
    execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--json', '--pack-destination', root], {
      encoding: 'utf8',
    }),
  )
  assert.equal(pkg.version, manifest.version)
  write(
    app,
    'package.json',
    JSON.stringify({
      name: 'consumer-test',
      private: true,
      dependencies: { '@douglas-agent/kijun': 'file:../' + pkg.filename },
    }),
  )
  // Only install the local archive. The CLI must not resolve parser dependencies from this repository.
  execFileSync(
    'npm',
    ['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--legacy-peer-deps'],
    { cwd: app, stdio: 'pipe' },
  )
  const bin = join(app, 'node_modules/@douglas-agent/kijun/scripts/design.mjs')
  const cli = (exit, ...args) => {
    const res = spawnSync(process.execPath, [bin, ...args, '--json'], { cwd: app, encoding: 'utf8' })
    assert.equal(res.status, exit, args.join(' ') + ' ' + (res.stderr || res.stdout).slice(0, 600))
    return JSON.parse(exit === 2 ? res.stderr : res.stdout)
  }
  assert.equal(cli(0, 'show', 'kijun-queue--keyboard').version, pkg.version)
  assert.ok(cli(0, 'show', 'admin--edit').rendered.includes('Slider'))
  assert.ok(cli(0, 'token', 'queue-selected').tokens.length)
  const dir = '.agents/skills/kijun-design/'
  assert.equal(cli(0, 'skill', '--dry-run').changes.length, skillFiles.length)
  assert.ok(!existsSync(join(app, dir)))
  assert.equal(cli(0, 'skill').changes.length, skillFiles.length)
  for (const file of skillFiles)
    assert.equal(read(app, dir + file), readFileSync('skills/kijun-design/' + file, 'utf8'))
  const help = cli(0, 'browser', '--help')
  assert.ok(help.usage.includes('kijun browser'))
  assert.equal(help.approvalRequiresCheckStory, true)
  const checks = [...help.approvalCases, ...Object.values(help.approvalByLayout).flat()]
  assert.equal(new Set(checks).size, checks.length)
  const plan = cli(0, 'preflight', 'approval', '--layout', 'shell')
  assert.equal(plan.mode, 'plan')
  assert.equal(plan.executed, false)
  assert.equal(plan.version, pkg.version)
  assert.deepEqual(plan.requiredScenarios, checks)
  for (const ref of plan.references) assert.equal(cli(0, 'show', ref).version, pkg.version)
  assert.match(cli(2, 'preflight', 'approval', '--layout', 'other').error, /layout/)
  assert.match(cli(2, 'preflight', 'approval', '--layout', 'shell', '--layout', 'queue').error, /layout/)
  const beforeBuild = ['preflight', 'approval', '--layout', 'standalone', '--config']
  // No build, Playwright or project imports. Executing either dependency would fail or create the sentinel.
  const base = [
    "import {writeFileSync} from 'node:fs'",
    "writeFileSync('executed.txt','unexpected')",
    "const checkStory = ({check}) => check(true, 'example')",
    "const base = {profile:'approval',ready:'main',stories:['test--default'],play:['test--default'],checkStory}",
  ].join('\n')
  const scenarios = help.approvalCases.map(
    (id) => 'async ' + id + "({check, audit}) { check(true, 'example'); await audit('test') }",
  )
  write(
    app,
    'staged.mjs',
    base + '\nconst cases = {' + scenarios.join(',') + '}\nexport default { ...base, scenarios: cases }',
  )
  const early = cli(0, ...beforeBuild, 'staged.mjs')
  assert.equal(early.ok, true)
  assert.equal(early.mode, 'static')
  assert.equal(early.executed, false)
  write(
    app,
    'partial.mjs',
    base + '\nexport default {...base, scenarios: { async retryConfirmation({check}) { check(true) } }}',
  )
  const incomplete = cli(1, ...beforeBuild, 'partial.mjs')
  assert.equal(incomplete.ok, false)
  assert.ok(incomplete.issues.some((x) => x.path === 'scenarios.receiptReopen'))
  assert.ok(
    incomplete.issues.some((x) => x.path === 'scenarios.retryConfirmation' && x.message.includes('audit')),
  )
  write(app, 'dynamic.mjs', base + '\nexport default generateConfig()')
  assert.match(cli(2, ...beforeBuild, 'dynamic.mjs').error, /无法静态确认/)
  symlinkSync(join(app, 'staged.mjs'), join(app, 'link.mjs'))
  for (const path of ['link.mjs', '../staged.mjs', 'absent.mjs', 'package.json'])
    assert.ok(cli(2, ...beforeBuild, path).error)
  assert.equal(existsSync(join(app, 'executed.txt')), false)
  for (const path of [
    dir + 'references/browser.md',
    'node_modules/@douglas-agent/kijun/docs/10-agent-implementation.md',
    'context7/workflows.md',
  ]) {
    const guide = path.startsWith('context7/') ? readFileSync(path, 'utf8') : read(app, path)
    assert.ok(guide.includes('kijun preflight approval --layout shell'), path)
    for (const check of checks) assert.ok(guide.includes(check), path + ' omits ' + check)
  }
  assert.equal(cli(0, 'browser', '--init').created, 'kijun.browser.mjs')
  assert.equal(read(app, 'kijun.browser.mjs'), readFileSync('examples/kijun.browser.mjs', 'utf8'))
  assert.match(cli(2, 'browser', '--init').error, /已存在/)
  assert.match(cli(2, 'browser', '--engine', 'unknown').error, /engine/)
  assert.deepEqual(cli(0, 'skill').changes, [])
  const draft = cli(0, 'feedback', 'kijun-dialog--draft')
  assert.equal(draft.version, pkg.version)
  write(
    app,
    'feedback.json',
    JSON.stringify({ ...draft, steps: '点击取消', actual: '关闭', expected: '保留草稿', impact: '编辑时' }),
  )
  assert.equal(cli(0, 'feedback', '--check', 'feedback.json').ok, true)
  const lock = read(app, 'package-lock.json')
  const previous = JSON.parse(lock)
  previous.packages['node_modules/@douglas-agent/kijun'].version = '0.1.0'
  write(app, 'package-lock.json', JSON.stringify(previous))
  assert.match(cli(2, 'init', 'src').error, /package-lock/)
  write(app, 'package-lock.json', lock)
  const original = readFileSync(join(root, pkg.filename))
  write(root, pkg.filename, 'wrong artifact')
  assert.match(cli(2, 'init', 'src').error, /完整性/)
  rmSync(join(root, pkg.filename))
  assert.match(cli(2, 'init', 'src').error, /找不到本地组件包/)
  write(root, pkg.filename, original)
  assert.ok(!existsSync(join(app, 'AGENTS.md')))
  const old = '# Existing project\n\nKeep these instructions.\n'
  write(app, 'AGENTS.md', old)
  assert.ok(cli(2, 'check').error)
  assert.deepEqual(cli(0, 'init', 'src', '--dry-run').changes, ['kijun.json', 'AGENTS.md'])
  assert.equal(read(app, 'AGENTS.md'), old)
  assert.ok(!existsSync(join(app, 'kijun.json')))
  assert.equal(cli(0, 'init', 'src').changes.length, 2)
  const instructions = read(app, 'AGENTS.md')
  assert.ok(instructions.startsWith(old))
  assert.ok(instructions.includes('kijun check'))
  assert.deepEqual(cli(0, 'init', 'src').changes, [])
  assert.equal(read(app, 'AGENTS.md'), instructions)
  assert.ok(cli(2, 'check', 'src').error)
  for (const file of ['TaskInbox.tsx', 'task-inbox.css'])
    copyFileSync(join(app, 'node_modules/@douglas-agent/kijun/examples', file), join(app, 'src', file))
  const result = cli(0, 'check', 'src')
  assert.equal(result.browserReview.executed, false)
  assert.equal(result.browserReview.command, 'kijun browser')
  assert.equal(result.checked, 2)
  assert.equal(result.ok, true)
  assert.ok(result.stories.Queue.includes('kijun-queue--keyboard'))
  assert.ok(result.components.includes('Button'))
  assert.ok(result.tokens.includes('--ah-text-primary'))
  assert.deepEqual(result.styles, ['src/TaskInbox.tsx'])
  assert.ok(cli(2, 'check', '.').error)
  assert.ok(cli(2, 'init', '..').error)
  write(app, 'src/QuickFix.jsx', 'export const x = <button style={{color:"red"}}>Retry</button>')
  const bad = cli(1, 'check')
  assert.ok(!bad.ok)
  assert.deepEqual(
    bad.issues.map((issue) => issue.rule),
    ['native-control', 'color'],
  )
  assert.ok(
    bad.issues.every((issue) => issue.file === 'src/QuickFix.jsx' && issue.line === 1 && issue.column > 0),
  )
  write(app, 'src/QuickFix.jsx', 'import "@douglas-agent/kijun/kijun.css"')
  assert.deepEqual(
    cli(1, 'check').issues.map((i) => i.rule),
    ['stylesheet'],
  )
  write(app, 'src/QuickFix.jsx', '')
  write(app, 'src/TaskInbox.stories.tsx', read(app, 'src/TaskInbox.tsx'))
  write(app, 'src/TaskInbox.tsx', 'export const page=<main/>')
  write(app, 'src/TaskInbox.test.tsx', 'const x=<button/>')
  assert.deepEqual(
    cli(1, 'check').issues.map((i) => i.rule),
    ['native-control', 'stylesheet', 'theme', 'no-components'],
  )
  write(app, 'src/TaskInbox.test.tsx', '')
  write(
    app,
    'src/TaskInbox.tsx',
    'import {Button} from "@douglas-agent/kijun"; export const x = <Button>OK</Button>',
  )
  assert.deepEqual(
    cli(1, 'check').issues.map((i) => i.rule),
    ['stylesheet', 'theme'],
  )
  write(
    app,
    'src/TaskInbox.tsx',
    'import {Button} from "@douglas-agent/kijun"; import "@douglas-agent/kijun/kijun.css"; const x=<div data-theme="dark"/>',
  )
  assert.deepEqual(
    cli(1, 'check').issues.map((i) => i.rule),
    ['no-components'],
  )
  const config = JSON.parse(read(app, 'kijun.json'))
  for (const change of [
    { roots: [] },
    { version: '0.1.0' },
    { approvedPackages: ['antd'] },
    { ignore: ['src'] },
  ]) {
    write(app, 'kijun.json', JSON.stringify({ ...config, ...change }))
    assert.ok(cli(2, 'check').error)
  }
  write(app, 'kijun.json', JSON.stringify(config))
  const modified = instructions.replace('kijun check', 'skip checks')
  write(app, 'AGENTS.md', modified)
  assert.ok(cli(1, 'check').issues.some((issue) => issue.rule === 'agent-rules'))
  assert.ok(cli(2, 'init', 'src').error)
  assert.equal(read(app, 'AGENTS.md'), modified)
  if (process.platform !== 'win32') {
    symlinkSync(root, join(app, 'src/linked'))
    assert.ok(cli(2, 'check').error)
  }
})
