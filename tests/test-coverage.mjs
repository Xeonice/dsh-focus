import { test } from 'node:test'
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import * as library from '../dist/index.mjs'
import manifest from '../component-manifest.json' with { type: 'json' }
import { loadIndex, lookupDesign } from '../scripts/design-data.mjs'

const index = await loadIndex()
const show = (name) => lookupDesign(index, 'show', name)
const coverageDoc = readFileSync('docs/11-component-coverage.md', 'utf8')
// Pin the reviewed list independently of the generator. Updating it requires reviewing
// https://ant.design/components/overview-cn/ and the corresponding Kijun implementation.
const inventory = {
  通用: 'Button FloatButton Icon Typography',
  布局: 'Divider Flex Grid Layout Masonry Space Splitter',
  导航: 'Anchor Breadcrumb Dropdown Menu Pagination Steps Tabs',
  数据录入:
    'AutoComplete Cascader Checkbox ColorPicker DatePicker Form Input InputNumber Mentions Radio Rate Select Slider Switch TimePicker Transfer TreeSelect Upload',
  数据展示:
    'Avatar Badge Calendar Card Carousel Collapse Descriptions Empty Image List Listy Popover QRCode Segmented Statistic Table Tag Timeline Tooltip Tour Tree',
  反馈: 'Alert Drawer Message Modal Notification Popconfirm Progress Result Skeleton Spin Watermark',
  其他: 'Affix App BorderBeam ConfigProvider Util',
}

test('Ant Design 6.7.4 的七组用途与 Kijun 清单、Agent 索引、手册一致', () => {
  const { coverage } = manifest
  assert.deepEqual(index.db.coverage, coverage)
  assert.equal(coverage.edition, '6.7.4')
  assert.equal(coverage.source, 'https://ant.design/components/overview-cn/')
  const groups = Object.groupBy(coverage.rows, (row) => row.category)
  assert.deepEqual(Object.keys(groups), Object.keys(inventory))
  for (const [key, names] of Object.entries(inventory)) {
    assert.equal(groups[key].map((r) => r.ant).join(' '), names, key)
  }
  const status = Object.groupBy(coverage.rows, (row) => row.status)
  assert.deepEqual(Object.fromEntries(Object.entries(status).map(([k, v]) => [k, v.length])), {
    existing: 12,
    new: 59,
    migration: 1,
    types: 1,
  })
  assert.equal(status.migration[0].ant, 'List')
  assert.equal(status.types[0].ant, 'Util')
  const previews = readFileSync('src/guide/library/Specimen.tsx', 'utf8')
  for (const item of index.db.items.filter((row) => row.kind === 'react' || row.category === '高级组合')) {
    assert.ok(previews.includes("case '" + item.name + "'"), item.name + ' 需要组件预览')
  }
  const mappings = coverage.rows.filter((row) => row.status !== 'types')
  assert.equal(new Set(mappings.map((row) => row.kijun)).size, mappings.length)
  for (const { ant, kijun } of mappings) {
    const item = show(ant)
    assert.equal(item.kind, 'react', ant)
    assert.equal(item.name, kijun, ant)
    assert.ok(Object.hasOwn(library, kijun), kijun)
    assert.equal(item.publicImport, `import { ${kijun} } from '@douglas-agent/kijun'`)
    assert.ok(item.stories.length && item.example && item.docsHref, kijun)
    assert.ok(coverageDoc.includes(`#/components/${kijun})`), kijun)
    assert.ok(
      lookupDesign(index, 'find', ant).matches.some((r) => r.name === kijun),
      ant,
    )
    for (const { id } of item.stories) {
      assert.match(show(id).selected.storyExample, /from ['"]@douglas-agent\/kijun['"]/, id)
    }
  }
  const extras = index.db.items.filter(
    (c) => c.kind === 'react' && !mappings.some((row) => row.kijun === c.name),
  )
  assert.deepEqual(extras.map((c) => c.name).sort(), [
    'AccountMenu',
    'AppShell',
    'ChangeSummary',
    'ChartCursor',
    'CodeDiff',
    'CommandSearch',
    'DetailLayout',
    'EvidenceBlock',
    'FormPreviewLayout',
    'IconButton',
    'KijunMark',
    'Link',
    'PageHeader',
    'QueryTable',
    'Queue',
    'QueuePage',
    'RecordBrowser',
    'ResizeHandle',
    'ReviewLayout',
    'SplitView',
    'Status',
    'TextArea',
    'Theme',
  ])
})

test('类型工具只生成类型导入，六个高级组合只给出示例和实际依赖', () => {
  for (const query of ['Util', 'GetProps', 'GetProp', 'GetRef']) {
    const info = show(query)
    assert.equal(info.typeOnly, true)
    assert.equal(info.typeImport, "import type { GetProps, GetProp, GetRef } from '@douglas-agent/kijun'")
    assert.ok(info.entry.href.includes('/docs/'))
    assert.equal(Object.hasOwn(library, query), false)
    assert.ok(lookupDesign(index, 'find', query).matches.some((r) => r.kind === 'types'))
  }
  for (const composite of [
    'ProLayout',
    'ProForm',
    'ProTable',
    'ProDescriptions',
    'ProList',
    'EditableProTable',
  ]) {
    const info = show(composite)
    assert.equal(info.kind, 'pattern', composite)
    assert.equal(info.publicImport, undefined)
    assert.equal(Object.hasOwn(library, info.name), false)
    assert.match(info.stories[0].id, /^compose--/)
    assert.match(info.docsId, /^recipe-/)
    assert.match(info.example, /from '@douglas-agent\/kijun'/)
    assert.equal(show(info.stories[0].id).selected.storyExample, info.example)
    assert.equal(show(info.docsId).name, info.name)
    assert.ok(info.composeWith.length > 1)
    for (const part of info.composeWith) assert.ok(Object.hasOwn(library, part), part)
    assert.ok(coverageDoc.includes(`#/patterns/${info.name})`))
  }
})

test('规范正文、组件索引和 Storybook 外壳不另写交互控件', () => {
  const files = globSync([
    'src/guide/**/*.tsx',
    '.storybook/{Reading,DocParts,ComponentReference,ReferenceTools}.tsx',
  ])
  assert.ok(files.includes('src/guide/entry.tsx') && files.includes('.storybook/ReferenceTools.tsx'))
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    assert.doesNotMatch(source, /createElement\(['"](?:button|input|select|table|progress|dialog)['"]/, file)
    assert.doesNotMatch(source, /<(?:button|input|select|table|progress|dialog|details|summary)\b/, file)
  }
})
