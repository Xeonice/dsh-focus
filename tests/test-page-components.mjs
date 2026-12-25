import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inspectPage, inspectPages } from '../scripts/check-page-components.mjs'
import { renderScenes } from '../scripts/guide.mjs'
import scenes from '../src/workbench/product/scenes.json' with { type: 'json' }
import manifest from '../component-manifest.json' with { type: 'json' }
import { loadIndex, lookupDesign } from '../scripts/design-data.mjs'

test('页面、示例和阅读版共用组件库，扫描未打开的条件分支', () => {
  const { files, issues, components } = inspectPages()
  assert.ok(files.includes('stories/pages/Workspace.tsx'))
  assert.ok(components.includes('Dialog') && components.includes('AppShell'))
  const frame=manifest.components.find(c=>c.name==='AppShell')
  for (const name of ['Menu','ResizeHandle','KijunMark','Drawer','AccountMenu'])assert.ok(frame.composeWith.includes(name),name)
  assert.deepEqual(issues, [])
})

test('识别直接写的控件、模拟角色和私有导入，保留业务布局及文本样本', () => {
  const inspect = (source) => inspectPage('src/workbench/Example.tsx', source)
  for (const sample of [
    'const el = open && <dialog/>',
    'const input = () => <textarea/>',
    'const content = <button onClick={send}>提交</button>',
    'const toggle = <span role="switch"/>',
    'const item = <span role={"button"}/>',
    'const card = <article onClick={open}/>',
    'React.createElement("input", options)',
    'createElement("select")',
    'import {Button} from "../system"',
    'import {Router} from "@douglas-agent/kijun"',
    'import {Search} from "lucide-react"',
    'import {Select} from "antd"',
  ])
    assert.ok(inspect(sample).length, sample)
  assert.deepEqual(
    inspect(`
    import {Button as Save, Link} from '@douglas-agent/kijun'
    const card=<section><h2>任务</h2><pre>{'<button>示例</button>'}</pre>
      <svg><path d="M0 0"/></svg><Save onClick={submit}>提交</Save>
      <Link href="#tasks">任务</Link>
    </section>
  `),
    [],
  )
})

test('页面说明、离线阅读快照和 Agent 按实际生成的公开组件对齐', async () => {
  const index = await loadIndex()
  const { rendered } = await renderScenes(scenes)
  const generated = JSON.parse(readFileSync('.storybook/generated/page-usage.json', 'utf8'))
  assert.deepEqual(rendered, generated)
  const html = readFileSync('preview/spec.html', 'utf8')
  const catalog = JSON.parse(
    html.match(/<script type="application\/json" id="catalog">([\s\S]*?)<\/script>/)[1],
  )
  assert.deepEqual(rendered, catalog.workbench.rendered)
  const names = new Set(manifest.components.filter((c) => c.kind === 'react').map((c) => c.name))
  for (const { id, admin } of scenes) {
    const story = (admin ? 'admin' : 'kijun') + '--' + id
    const page = lookupDesign(index, 'show', story)
    assert.deepEqual(page.rendered, rendered[id], story)
    assert.deepEqual(page.rendered, [...new Set(page.rendered)].sort())
    assert.ok(page.rendered.every((name) => names.has(name)))
    assert.ok(
      page.rendered.includes('Icon') && page.rendered.includes('AppShell') && page.rendered.includes(['home','admin'].includes(id)?'QueuePage':'PageHeader'),
      story,
    )
    for (const ref of page.related.filter((r) => r.kind === 'react'))
      assert.ok(page.rendered.includes(ref.name), ref.name)
  }
  for (const [id, components] of Object.entries({
    home: ['QueuePage'],
    admin: ['QueuePage'],
    new: ['DetailLayout','FormPreviewLayout', 'Radio', 'TextArea'],
    run: ['DetailLayout','EvidenceBlock', 'Tabs', 'Timeline'],
    route: ['DetailLayout','DataTable','Descriptions'],
    event: ['DetailLayout','EvidenceBlock'],
    tasks:['RecordBrowser'],
    routes:['RecordBrowser'],
    approvals:['ReviewLayout','EvidenceBlock'],
    changes:['ReviewLayout','ChangeSummary'],
    add:['DetailLayout','FormPreviewLayout','InputNumber'],
    usage: ['DataTable', 'ChartCursor', 'Statistic'],
    edit: ['DetailLayout','FormPreviewLayout', 'InputNumber', 'Slider', 'ChangeSummary'],
    audit: ['RecordBrowser', 'Pagination'],
    agents: ['Card', 'Tag'],
    command: ['Dialog', 'CommandSearch'],
  }))
    for (const name of components) assert.ok(rendered[id].includes(name), id + ' · ' + name)
  assert.ok(!rendered.tasks.includes('Dialog'))
  assert.ok(!rendered.agents.includes('Queue'))
})
