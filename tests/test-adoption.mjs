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
import index from '../dist/agent-index.json' with { type: 'json' }
import manifest from '../component-manifest.json' with { type: 'json' }

const library = new Set(manifest.components.filter((row) => row.kind === 'react').map((row) => row.name))
const apis = new Map(index.items.filter((row) => row.kind === 'react').map((row) => [row.name, row.api]))
const inspect = (source, file = 'src/App.tsx') =>
  auditFile(file, source, { library, apis, roots: ['src'], approvedPackages: ['react-router-dom'] })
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
      [3, 'Queue', 'queue-keyboard'],
      [4, 'Drawer', 'drawer-contrast'],
      [4, 'Drawer', 'drawer-focus'],
      [6, 'div', 'accessible-name'],
      [8, 'Button', 'accessible-name'],
      [9, 'Link', 'accessible-name'],
      [10, 'Dialog', 'dialog-focus'],
      [10, 'Dialog', 'dialog-dismiss'],
      [11, 'Menu', 'expanded-navigation-name'],
      [12, 'CodeDiff', 'panel-scroll'],
      [13, 'SplitView', 'responsive-layout'],
      [13, 'SplitView', 'panel-keyboard'],
      [13, 'SplitView', 'embedded-queue'],
    ],
  )
})

test('通用预检不推断业务选择、权限、审批与回执的正确性', () => {
  const result = inspect(`import { Dialog as D } from '@douglas-agent/kijun'
    const item = useMemo(() => rows.find(match) ?? rows[0], [rows])
    const a = <CustomDialog request={item} />
    const b = createElement(D, {title: rows.find(match) || rows[0], onClose: close})`)
  assert.deepEqual(
    result.browser.map((i) => i.target),
    ['dialog-focus', 'dialog-dismiss'],
  )
  assert.deepEqual(result.issues, [])
})

const markup = (snippet) => `import { Field, Switch, SelectField, TextArea, Dialog, Drawer, Link,
 Icon as Glyph, IconButton as IB, Button as B, Theme, DataTable, Tabs, InputNumber, DatePicker, Slider, Collapse, Tree, Pagination, Carousel, ResizeHandle } from '@douglas-agent/kijun'
 import {createElement as h} from 'react'
 const view = ${snippet}`

test('使用同版组件 API 检查名称、可达性、表单和关闭路径，支持别名与元素工厂', () => {
  for (const [example, expected] of [
    ['<IB label="  "><Glyph name="Moon"/></IB>', 'accessible-name'],
    ['h(IB, {label:""})', 'accessible-name'],
    ['<B><Glyph name="Sun"/></B>', 'accessible-name'],
    ['<Link href="#theme"> </Link>', 'accessible-name'],
    ['<Field placeholder="名称"/>', 'accessible-name'],
    ['<InputNumber label={null}/>', 'accessible-name'],
    ['<DataTable caption=" "/>', 'accessible-name'],
    ['<Dialog title="" onClose={close}/>', 'accessible-name'],
    ['<Dialog title="编辑" open/>', 'interaction-handler'],
    ['<Dialog title="编辑" open onClose={()=>{}}/>', 'interaction-handler'],
    ['<Drawer title="预览" open onChange={()=>undefined}/>', 'interaction-handler'],
    ['<Field label="搜索" value={text} onChange={()=>null}/>', 'controlled-input'],
    ['<B aria-label="任务">任务 2</B>', 'label-in-name'],
    ['h(B, {"aria-label":"确定"}, "取消")', 'label-in-name'],
    ['<Link href="/" aria-label="项目">返回</Link>', 'label-in-name'],
    ['<Drawer title="预览" open/>', 'interaction-handler'],
    ['<Tabs label="分组" value={value}/>', 'interaction-handler'],
    ['<Field label="名称" value={value}/>', 'controlled-input'],
    ['<DatePicker label="日期" value="2026-12-24" />', 'controlled-input'],
    ['<Slider label="高度" value={5} />', 'controlled-input'],
    ['<Tree label="目录" value={choice} />', 'controlled-input'],
    ['<Collapse title="更多" open />', 'controlled-input'],
    ['<Pagination page={2} defaultPage={1} onChange={set} />', 'controlled-input'],
    ['<Carousel label="图片" index={2} />', 'controlled-input'],
    ['<InputNumber label="数量" value={null} />', 'controlled-input'],
    ['<Switch label="开关" checked={false} defaultChecked={false} onChange={set}/>', 'controlled-input'],
    ['<TextArea label="摘要" value={value} defaultValue="" onChange={edit}/>', 'controlled-input'],
    ['<B onClick={()=>{}}>确定</B>', 'interaction-handler'],
    ['<B>确定<IB label="关闭"/></B>', 'nested-control'],
    ['<Link href="/">详情<B>取消</B></Link>', 'nested-control'],
    ['<B tabIndex={2}>确定</B>', 'tab-order'],
    ['h(B, {"aria-hidden":true}, "确定")', 'hidden-control'],
    ['<Link href="">帮助</Link>', 'link-target'],
    ['<Theme mode="auto"/>', 'theme'],
    ['<IB label="搜索" style={{width:16}}/>', 'target-size'],
    ['<B style={{height:"var(--ah-icon-sm)"}}>关闭</B>', 'target-size'],
  ])
    assert.deepEqual(rules(markup(example)), [expected], example)
  const ok = inspect(
    markup(`<>
    <B tabIndex={-1} aria-hidden={false}>{action}</B>
    <B type="submit">提交</B><B aria-disabled onClick={()=>{}}>暂不可用</B>
    <B><Glyph name="Sun"/>切换主题</B>
    <B aria-label="编辑第 2 条">编辑</B><B aria-label="保存">{action}</B>
    <B aria-label="查看 ID ABC">查看 id {'abc'}</B>
    <Link aria-label="项目" aria-labelledby="label" href="/">返回</Link>
    <B aria-label="主题"><Glyph name="Sun"/></B><B><Glyph label="主题"/></B>
    <B style={{outline: 'none', boxShadow:'0 0 0 2px var(--ah-focus-ring)'}}>确认</B>
    <B style={{width:24}}>关闭</B><B style={{width:'var(--ah-target-min)'}}>关闭</B>
    <InputNumber label="数量" value={null} onRawChange={save}/>
    <ResizeHandle label="调整宽度" value={width} defaultValue={320} onChange={resize}/>
    <Tree label="目录" value={choice} disabled/>
    <TextArea label="原文" value={value} onInput={edit}/>
    <IB {...dynamic}/><Field {...fieldProps}/><Field label="搜索" value={text} onChange={update}/>
    <Field label="只读" value={text} readOnly/><SelectField label="项目" value={value} disabled/>
    <Drawer title="预览"/><Drawer title="预览" open={open} onChange={set}/>
    <Link href={path}>帮助</Link>{h(B,null,"取消")}
  </>`),
  )
  assert.deepEqual(ok.issues, [])
  for (const target of ['keyboard-access', 'accessible-name', 'focus-indicator'])
    assert.ok(
      ok.browser.some((x) => x.target === target),
      target,
    )
})

test('跟踪本地样式常量、展开属性和局部遮蔽，不执行 getter 或循环引用', () => {
  const prefix = `import { Button as B } from '@douglas-agent/kijun'
    const font = 15
    const style = {fontSize:font} as const
    const attrs = {style:{...style, gap:12}, tabIndex: 3}
    const common = {...attrs} satisfies Props
  `
  assert.deepEqual(rules(prefix + 'const x=<B {...common}>查看</B>'), ['typography', 'spacing', 'tab-order'])
  assert.deepEqual(rules(prefix + "const x=createElement(B,common,'查看')"), [
    'typography',
    'spacing',
    'tab-order',
  ])
  assert.deepEqual(rules(prefix + 'const Card=({style})=><B style={style}>查看</B>'), [])
  assert.deepEqual(rules(prefix + 'function Card(style){return <B style={style}>查看</B>}'), [])
  assert.deepEqual(
    rules(prefix + 'const bad={...bad,get x(){throw Error()}}; const x=<B {...bad}>查看</B>'),
    [],
  )
  assert.deepEqual(rules(prefix + 'const more={style:{...more}}; const x=<B {...more}>查看</B>'), [])
})

test('允许有名称的只读滚动区和仅处理子控件 Escape 的容器，拦截自制操作', () => {
  assert.deepEqual(rules(markup(`<section tabIndex={0} aria-label="详情"><B>查看</B></section>`)), [])
  assert.deepEqual(rules(markup(`<div role="region" tabIndex={0} aria-labelledby="name" />`)), [])
  for (const attrs of [
    'tabIndex={0}',
    'aria-label="" tabIndex={0}',
    'aria-label="详情" tabIndex={0} onClick={click}',
  ])
    assert.ok(rules(markup('<section ' + attrs + '/>')).includes('native-action'))
  const wrap = (key) => markup(`<div onKeyDown={e=>{if (e.key === '${key}') close()}}><B>取消</B></div>`)
  assert.deepEqual(rules(wrap('Escape')), [])
  assert.deepEqual(rules(wrap('Enter')), ['native-action'])
  assert.deepEqual(rules(readFileSync('examples/Compositions.tsx', 'utf8')), [])
})

test('间距属性按安装包 API 检查，兼容别名、展开顺序和局部重名', () => {
  const source = (jsx) => 'import {Flex as Stack, Grid, Space, Masonry} from "@douglas-agent/kijun"\n' + jsx
  for (const expr of [
    '<Stack gap={6}/>',
    '<Grid gap={-4}/>',
    '<Space gap="8"/>',
    '<Masonry gap/>',
    'const step = 28; <Stack gap={step}/>',
    'const style={gap:7}; <Grid {...style}/>',
    '<Stack {...other} gap={6}/>',
    'createElement(Stack, {gap:6})',
  ]) {
    const issues = inspect(source(expr), 'src/page.jsx').issues
    assert.deepEqual(
      issues.map((x) => [x.line, x.rule]),
      [[2, 'spacing']],
      expr,
    )
    assert.match(issues[0].message, /0、4、8、12、16、20、24、32/)
  }
  for (const expr of [
    ...[0, 4, 8, 12, 16, 20, 24, 32].map((n) => '<Stack gap={' + n + '}/>'),
    '<Stack gap={dynamic}/>',
    '<Grid gap={6} {...other}/>',
    '<Masonry {...{gap:6}} gap={16}/>',
    'const n=6; function Demo(n){return <Stack gap={n}/>}',
    'function Wrapper(Stack){return <Stack gap={6}/>}',
    'function Wrapper(Stack){return createElement(Stack,{gap:6})}',
    '<Other gap={6}/>',
  ])
    assert.deepEqual(rules(source(expr)), [], expr)
})

test('CSS 和 JSX 核对令牌用途、视觉规格及焦点，避免误伤动态布局和表面配方', () => {
  const css = 'src/page.css'
  for (const [decl, rule] of [
    ['font-size: 14px', 'typography'],
    ['font-family: "Arial",sans-serif', 'typography'],
    ['font-weight:600', 'typography'],
    ['line-height:1.45', 'typography'],
    ['font: 600 14px/1.4 system-ui', 'typography'],
    ['border-radius:6px', 'radius'],
    ['padding: var(--ah-space-16) 13px', 'spacing'],
    ['margin-inline:7px', 'spacing'],
    ['gap:12px', 'spacing'],
    ['transition-duration:120ms', 'motion'],
    ['transition:opacity 150ms ease-in', 'motion'],
    ['animation:fade .2s ease-out', 'motion'],
    ['box-shadow:0 1px 4px', 'shadow'],
    ['color:var(--ah-space-4)', 'token-role'],
    ['padding:var(--ah-text-primary)', 'token-role'],
    ['gap:var(--ah-type-body)', 'token-role'],
    ['font-size:var(--ah-space-14)', 'token-role'],
    ['border-radius:var(--ah-space-4)', 'token-role'],
    ['z-index:var(--ah-line-body)', 'token-role'],
    ['background-color:var(--ah-floating)', 'token-role'],
    ['outline:none', 'focus-visible'],
  ]) {
    assert.deepEqual(rules('.x:focus-visible{' + decl + '}', css), [rule], decl)
    const colon = decl.indexOf(':')
    const prop = decl.slice(0, colon).replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    assert.deepEqual(
      rules(markup(`<B style={{${prop}:${JSON.stringify(decl.slice(colon + 1))}}}>保存</B>`)),
      [rule],
      decl,
    )
  }
  assert.deepEqual(rules('.action:focus {outline:0}', css), ['focus-visible'])
  assert.deepEqual(
    rules('.action:focus {outline:0} .action:focus-visible {box-shadow:0 0 0 2px var(--ah-focus-ring)}', css),
    [],
  )
  assert.deepEqual(
    rules('.action:focus {outline:0} .other:focus-visible {outline:2px solid var(--ah-focus-ring)}', css),
    ['focus-visible'],
  )
  assert.deepEqual(rules(markup('<B style={{padding:12,fontSize:on ? 14 : 16}}>保存</B>')), [
    'spacing',
    'typography',
    'typography',
  ])
  assert.deepEqual(
    rules(
      `.card { background:var(--ah-avatar-1); font:inherit; gap:0;
    font-weight:var(--ah-weight-medium); line-height:var(--ah-line-body); z-index:var(--ah-layer-sticky);
    padding: calc(100% - 16px); margin: 0 auto; width:304px; height:var(--ah-h);
    border-radius:50%; transition-duration: var(--ah-motion-fast); box-shadow:var(--ah-panel-shadow) }
    .x:focus-visible{outline:0;box-shadow:0 0 0 2px var(--ah-focus-ring)}
    .x:focus:not(:focus-visible){outline:none} .s{fill:currentColor}`,
      css,
    ),
    [],
  )
})

test('前景与背景同组且可解析时分别计算双主题对比度，字号未知时提示浏览器复核', () => {
  const pair = 'color:var(--ah-text-faint);background:var(--ah-bg-surface)'
  const css = 'src/page.css'
  const report = inspect('.detail{\n' + pair + ';font-size:var(--ah-type-body)}', css)
  assert.equal(report.issues[0].rule, 'contrast')
  assert.equal(report.issues[0].line, 2)
  assert.match(report.issues[0].message, /light 3\.36/)
  assert.doesNotMatch(report.issues[0].message, /dark/)
  assert.deepEqual(
    rules('.detail{' + pair + ';font-size:var(--ah-type-list);font-weight:var(--ah-weight-regular)}', css),
    ['contrast'],
  )
  assert.deepEqual(
    rules('.detail{' + pair + ';font-size:var(--ah-type-title);font-weight:var(--ah-weight-regular)}', css),
    [],
  )
  const ambiguous = inspect('.detail{' + pair + '}', css)
  assert.deepEqual(ambiguous.issues, [])
  assert.deepEqual(
    ambiguous.browser.map((x) => [x.target, x.themes]),
    [['text-contrast', ['light']]],
  )
  const styles = '{color:"var(--ah-button-fg)",backgroundColor:"var(--ah-bg-canvas)"}'
  assert.deepEqual(rules(markup('<p style={' + styles + '} />')), ['contrast'])
  assert.deepEqual(
    rules(
      `.a {color:var(--ah-button-fg)} .b {background:var(--ah-bg-canvas)}
    .c {color:var(--ah-button-fg);background:var(--ah-button-bg)}
    .d {color:var(--ah-text-primary);background:var(--ah-bg-surface)}`,
      css,
    ),
    [],
  )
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
  assert.equal(help.scope, 'ui')
  assert.ok(!('approvalCases' in help))
  const plan = cli(0, 'preflight', 'ui', '--layout', 'shell')
  assert.equal(plan.mode, 'plan')
  assert.equal(plan.executed, false)
  assert.equal(plan.version, pkg.version)
  assert.equal(plan.scope, 'ui')
  for (const ref of plan.references) assert.equal(cli(0, 'show', ref).version, pkg.version)
  assert.match(cli(2, 'preflight', 'ui', '--layout', 'other').error, /layout/)
  assert.match(cli(2, 'preflight', 'ui', '--layout', 'shell', '--layout', 'queue').error, /layout/)
  assert.match(cli(2, 'preflight', 'ui', '--layout', 'shell', '--project', '--project').error, /project/)
  const beforeBuild = ['preflight', 'ui', '--layout', 'standalone', '--config']
  // Neither project code nor imported dependencies may run in a static check.
  const base = [
    "import {writeFileSync} from 'node:fs'",
    "import 'nonexistent-module'",
    "writeFileSync('executed.txt','unexpected')",
    "const base = {profile:'page',ready:'main',stories:['test--default'],play:['test--default']}",
  ].join('\n')
  const valid =
    base +
    `
    function toggle({check,page}){ check(page.url().includes('localhost')) }
    export default { ...base, scenarios: {toggle} }`
  write(app, 'staged.mjs', valid)
  const early = cli(0, ...beforeBuild, 'staged.mjs')
  assert.equal(early.ok, true)
  assert.equal(early.mode, 'static')
  assert.equal(early.executed, false)
  assert.equal(early.project, undefined)
  write(app, 'old.mjs', valid.replace("'page'", "'approval'"))
  const legacy = cli(0, 'preflight', 'approval', '--layout', 'standalone', '--config', 'old.mjs')
  assert.match(legacy.warnings.join(), /通用 UI/)
  assert.ok(!('requiredScenarios' in legacy))
  write(
    app,
    'partial.mjs',
    base +
      '\nexport default {...base, play:["missing--play"],scenarios: { async toggle({page}) { await page.title() } }}',
  )
  const incomplete = cli(1, ...beforeBuild, 'partial.mjs')
  assert.equal(incomplete.ok, false)
  assert.deepEqual(incomplete.issues.map((i) => i.path).sort(), ['play', 'scenarios.toggle'])
  write(app, 'dynamic.mjs', base + '\nexport default generateConfig()')
  assert.match(cli(2, ...beforeBuild, 'dynamic.mjs').error, /无法静态确认/)
  symlinkSync(join(app, 'staged.mjs'), join(app, 'link.mjs'))
  for (const path of ['link.mjs', '../staged.mjs', 'absent.mjs', 'package.json'])
    assert.ok(cli(2, ...beforeBuild, path).error)
  assert.equal(existsSync(join(app, 'executed.txt')), false)
  for (const path of [
    dir + 'references/preflight.md',
    'node_modules/@douglas-agent/kijun/docs/10-agent-implementation.md',
    'context7/workflows.md',
  ]) {
    const guide = path.startsWith('context7/') ? readFileSync(path, 'utf8') : read(app, path)
    assert.ok(guide.includes('kijun preflight ui --layout'), path)
    assert.ok(guide.includes('--project'), path)
    assert.doesNotMatch(guide, /expiryFilteredApprove|selfApproval|retryConfirmation/)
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
  const runUI = ['preflight', 'ui', '--layout', 'queue', '--config', 'kijun.browser.mjs', '--project']
  assert.deepEqual(cli(0, ...runUI).project, result)
  write(
    app,
    'src/QuickFix.jsx',
    'import {Flex as Stack} from "@douglas-agent/kijun"\nexport const Header = <Stack gap={6}>说明</Stack>',
  )
  const spacing = cli(1, ...runUI)
  assert.deepEqual(
    spacing.issues.map((i) => [i.file, i.line, i.rule]),
    [['src/QuickFix.jsx', 2, 'spacing']],
  )
  write(app, 'src/QuickFix.jsx', markup('<IB label="" tabIndex={2} style={{fontSize:12}}/>'))
  const blocked = cli(1, ...beforeBuild, 'partial.mjs', '--project')
  assert.equal(blocked.ok, false)
  assert.deepEqual(blocked.issues.map((i) => i.rule ?? i.path).sort(), [
    'accessible-name',
    'play',
    'scenarios.toggle',
    'tab-order',
    'typography',
  ])
  assert.equal(existsSync(join(app, 'executed.txt')), false)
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

test('Hooks 检查在起步模板、接入手册和英文资料里用同一份配置', () => {
  const { devDependencies } = JSON.parse(readFileSync('starters/react/package.json', 'utf8'))
  const expected = JSON.parse(readFileSync('starters/react/.oxlintrc.json', 'utf8'))
  for (const path of ['docs/08-adoption-and-governance.md', 'context7/workflows.md']) {
    const guide = readFileSync(path, 'utf8')
    const samples = [...guide.matchAll(/```json\n([^]*?)```/g)].map(([, text]) => JSON.parse(text))
    assert.deepEqual(
      samples.filter((sample) => sample.rules),
      [expected],
      path,
    )
    assert.ok(guide.includes('oxlint@' + devDependencies.oxlint + '\n'), path)
  }
})
