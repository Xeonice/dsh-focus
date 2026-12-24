import test from 'node:test'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { transform } from 'esbuild'
import { parseSync } from 'oxc-parser'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { exampleCode } from '../stories/snippet.ts'
import { loadIndex, lookupDesign } from '../scripts/design-data.mjs'
import examples from '../.storybook/generated/examples.json' with { type: 'json' }
import pkg from '../package.json' with { type: 'json' }
import metadata from '../component-manifest.json' with { type: 'json' }

const index = await loadIndex()
const publicItems = index.db.items.filter((item) => item.kind === 'react')

test('the offline design articles, Storybook URLs and machine-readable guidance agree', () => {
  const expected = index.db.entries.filter((item) => item.title.startsWith('设计规范/'))
  assert.deepEqual(
    index.db.design.map((t) => t.docsId),
    expected.map((e) => e.id),
  )
  const { matches } = lookupDesign(index, 'find', '设计规范 生产审批')
  const guide = matches.find((item) => item.name === 'design/approvals')
  assert.ok(guide)
  const byId = lookupDesign(index, 'show', guide.id)
  const byPath = lookupDesign(index, 'show', guide.name)
  assert.deepEqual(byPath, byId)
  assert.equal(byPath.design.offline, 'preview/spec.html#/design/approvals')
  assert.equal(byPath.design.destinations['pages/approvals'], '?path=/story/kijun--approvals')
  assert.match(byPath.design.sections.find((s) => s.id === 'authorize').body, /待执行/)
  assert.equal(byPath.publicImport, undefined)
  assert.throws(() => lookupDesign(index, 'show', 'design/unknown'), /找不到/)
})

test('guide links for approval, recovery and navigation select the illustrated variant', () => {
  for (const [topic, id] of [
    ['approvals', 'kijun-splitview--filtered-approval'],
    ['result', 'kijun-dialog--receipt-recovery'],
    ['navigation', 'kijun-drawer--navigation'],
  ]) {
    const { design } = lookupDesign(index, 'show', 'design/' + topic)
    const { selected } = lookupDesign(index, 'show', id)
    const route = selected.offline.split('#/')[1]
    const section = design.sections.find((s) => s.figure === id)
    assert.ok(section.links.some((link) => link.to === route), route)
    assert.equal(design.destinations[route], selected.docsHref)
    assert.equal(lookupDesign(index, 'show', selected.docsHref).selected.id, id)
  }
})

test('every component has a reference page and real, portable examples with typed props', () => {
  assert.equal(index.db.version, pkg.version)
  assert.equal(index.db.version, metadata.version)
  assert.equal(index.db.entries[0].id, '设计规范-介绍--使用规范')
  assert.ok(index.db.entries.some((entry) => entry.id === '快速开始--使用规范'))
  for (const item of publicItems) {
    const docs = index.db.entries.find((e) => e.id === item.docsId)
    assert.equal(docs.type, 'docs')
    assert.equal(docs.title.split('/').length, 2)
    assert.ok(
      item.api.every((p) => p.type && p.help),
      item.name,
    )
    for (const id of item.storyIds) {
      const e = lookupDesign(index, 'show', id)
      assert.equal(e.docsHref, docs.href)
      assert.equal(e.selected.storyExample, exampleCode(examples[id]), id)
      assert.match(e.selected.storyExample, /export default function Example\(/)
      assert.doesNotMatch(e.selected.storyExample, /\bfn\(\)|kijun-sample-|\.\.\/src|from ['"]storybook\//)
      assert.ok(e.selected.storyExample.includes("from '@douglas-agent/kijun'"))
    }
  }
  assert.equal(publicItems.flatMap((c) => c.storyIds).length, Object.keys(examples).length)
})

test('changed arguments stay literal text in snippets, including TSX metacharacters', async () => {
  const example = examples['kijun-button--default']
  const changed = exampleCode(example, {
    children: '  <span>{test}</span> & "输入"\n ',
    variant: 'danger',
    type: 'submit',
    loading: true,
  })
  assert.match(changed, /loading=\{true\}/)
  assert.match(changed, /type="submit"/)
  assert.match(changed, /variant="danger"/)
  assert.doesNotMatch(changed, /<span>/)
  const { errors } = parseSync('example.tsx', changed)
  assert.deepEqual(errors, [])
  await transform(changed, { loader: 'tsx', jsx: 'automatic', logLevel: 'silent' })
})

test('stdio client reads the same version, references, token values and boundaries as the CLI', async () => {
  const client = new Client({ name: 'kijun-contract-test', version: '1' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve('dist/mcp.mjs')],
    cwd: resolve('tests'),
  })
  try {
    await client.connect(transport)
    assert.equal(client.getServerVersion().version, pkg.version)
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      'find_design',
      'get_reference',
      'get_token',
      'list_components',
    ])
    for (const t of tools) assert.equal(t.annotations.readOnlyHint, true)
    for (const [name, command, query] of [
      ['list_components', 'list', ''],
      ['find_design', 'find', '待审批任务'],
      ['find_design', 'find', 'Field placeholder'],
      ['get_reference', 'show', 'Modal'],
      ['get_reference', 'show', 'ProTable'],
      ['get_reference', 'show', 'compose--query-table'],
      ['get_reference', 'show', 'GetProps'],
      ['get_reference', 'show', 'kijun-slider--default'],
      ['get_reference', 'show', 'kijun-queue--keyboard'],
      ['get_reference', 'show', 'kijun-button--default'],
      ['get_reference', 'show', 'PermissionMatrix'],
      ['get_reference', 'show', 'design/approvals'],
      ['find_design', 'find', '图形化'],
      ['get_reference', 'show', 'admin--admin'],
      ['get_token', 'token', 'queue-selected'],
    ]) {
      const args = command === 'list' ? {} : command === 'show' ? { name: query } : { query }
      const result = await client.callTool({ name, arguments: args })
      assert.ok(!result.isError, name)
      assert.deepEqual(result.structuredContent, lookupDesign(index, command, query))
      assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
    }
    const missing = await client.callTool({
      name: 'get_reference',
      arguments: { name: 'NotAPublicComponent' },
    })
    assert.ok(missing.isError)
    assert.match(missing.content[0].text, /找不到/)
  } finally {
    await client.close()
  }
})
