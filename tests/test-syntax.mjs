import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSync, Visitor } from 'oxc-parser'
import index from '@douglas-agent/kijun/agent-index' with { type: 'json' }
import catalog from '@douglas-agent/kijun/catalog' with { type: 'json' }
import { syntaxParts } from '../src/guide/syntax.ts'
import { contrast } from '../scripts/tokens.mjs'

test('TSX preserves the copied source, covers JSX and expressions, and ignores markup in strings', () => {
  const example = [
    '// 审批示例',
    "import { Button } from '@douglas-agent/kijun'",
    'export const Action = () => (',
    '\t<Button variant="quiet" disabled={false}>',
    "    {'</code><em>审查 & 复制</em>'}",
    '  </Button>',
    ')',
    '',
  ].join('\r\n')
  const tokens = syntaxParts(example, 'TSX')
  assert.equal(tokens.map((t) => t.text).join(''), example)
  for (const [tone, sample] of Object.entries({
    comment: '// 审批示例',
    keyword: 'import',
    symbol: 'Button',
    attribute: 'variant',
    literal: 'quiet',
    value: 'false',
    punctuation: '<',
  }))
    assert.ok(
      tokens.some((t) => t.tone === tone && t.text.includes(sample)),
      tone,
    )
  assert.ok(tokens.some((t) => t.tone === 'literal' && t.text.includes('</code>')))
  assert.deepEqual(syntaxParts(example, 'React'), tokens)
})

test('deeply nested JSX render functions preserve outer props and inner elements', () => {
  const source = `<DataTable
    rows={rows}
    columns={[{
      cell: (row) => <Status label={row.active ? '已启用' : '待审核'} />
    }]}
  />`
  const parts = syntaxParts(source, 'tsx')
  assert.equal(parts.map((part) => part.text).join(''), source)
  for (const tag of ['DataTable', 'Status'])
    assert.ok(
      parts.some((p) => p.tone === 'symbol' && p.text === tag),
      tag,
    )
  for (const attr of ['rows', 'columns', 'label'])
    assert.ok(
      parts.some((p) => p.tone === 'attribute' && p.text === attr),
      attr,
    )
})

// Compare every published example against an independent parser. A partially
// colored outer JSX tag can pass simple "has colored spans" checks.
test('published code preserves every JSX tag and attribute, including nested render props', () => {
  for (const { id, storyExample: source } of index.entries) {
    if (!source) continue
    const parts = syntaxParts(source, 'tsx')
    assert.equal(parts.map((p) => p.text).join(''), source, id)
    const tones = parts.flatMap((p) => Array(p.text.length).fill(p.tone))
    const check = (name, expected) => {
      if (name.type !== 'JSXIdentifier') return
      assert.ok(
        tones.slice(name.start, name.end).every((tone) => tone === expected),
        id + ' / ' + name.name,
      )
    }
    const parsed = parseSync(id + '.tsx', source)
    assert.deepEqual(parsed.errors, [], id)
    new Visitor({
      JSXOpeningElement: (n) => check(n.name, 'symbol'),
      JSXClosingElement: (n) => check(n.name, 'symbol'),
      JSXAttribute: (n) => check(n.name, 'attribute'),
    }).visit(parsed.program)
  }
})

test('handbook languages and source files highlight locally without changing their text', () => {
  for (const [language, code, tone] of [
    ['sh', 'npm install ./vendor/kijun.tgz', 'symbol'],
    ['json', '{"name": "Kijun", "size": 32}', 'attribute'],
    ['ts', 'export type Props = { label: string }', 'keyword'],
    ['css', '.row { padding: var(--ah-space-8) }', 'attribute'],
    ['MD', '# 设计规范\n\n代码示例', 'symbol'],
    ['SQL', 'CREATE INDEX name ON events (project)', 'keyword'],
  ]) {
    const parts = syntaxParts(code, language)
    assert.equal(parts.map((part) => part.text).join(''), code)
    assert.ok(
      parts.some((p) => p.tone === tone),
      language,
    )
  }
  for (const language of ['', '示例', 'text', 'unknown']) {
    const source = 'const x = "<span>&nbsp;</span>"'
    assert.deepEqual(syntaxParts(source, language), [{ text: source }])
  }
})

test('every syntax token is readable on guide surfaces and the fixed dark SQL surface', () => {
  const tokens = new Map(catalog.tokens.map((t) => [t.name, t]))
  const palette = catalog.tokens.filter((t) => t.name.startsWith('--ah-syntax-'))
  assert.equal(palette.length, 7)
  for (const fg of palette) {
    for (const mode of ['light', 'dark']) {
      for (const bg of ['bg-canvas', 'bg-surface', 'bg-tint', 'bg-hover']) {
        assert.ok(
          contrast(fg[mode], tokens.get('--ah-' + bg)[mode]) >= 4.5,
          fg.name + ' / ' + mode + ' / ' + bg,
        )
      }
    }
    assert.ok(contrast(fg.dark, tokens.get('--ah-code-surface').dark) >= 4.5, fg.name)
  }
})
