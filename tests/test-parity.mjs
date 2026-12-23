import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadIndex, lookupDesign } from '../scripts/design-data.mjs'
import manifest from '../component-manifest.json' with { type: 'json' }
import topics from '../src/guide/design/book.json' with { type: 'json' }
import scenes from '../src/workbench/product/scenes.json' with { type: 'json' }
import recipes from '../tokens/recipes.json' with { type: 'json' }

const index = await loadIndex()
const read = (name) => JSON.parse(readFileSync('.storybook/generated/' + name + '.json', 'utf8'))
const refs = read('routes')
const show = (query) => lookupDesign(index, 'show', query)
const paired = (info) => ({ docsHref: info.selected?.docsHref ?? info.docsHref, offline: info.offline })

test('设计、组件、页面、手册和基础演示均可从两个入口定位', () => {
  const expected = [
    ...topics.map((t) => 'design/' + t.id),
    'components',
    'components/coverage',
    ...manifest.components.map((t) => (t.kind === 'react' ? 'components/' : 'patterns/') + t.name),
    ...scenes.map((t) => 'pages/' + t.id),
    ...read('handbook').map((t) => 'docs/' + t.id),
    'colors',
    'typography',
    'layout',
    'tokens',
  ]
  assert.deepEqual(refs.map((r) => r.route).sort(), expected.sort())
  assert.deepEqual(index.db.references.map((r) => r.route).sort(), expected)
  const entries = new Map(index.db.entries.map((row) => [row.id, row]))
  for (const { route, id, canvas, parts } of refs) {
    const native = entries.get(id)
    assert.ok(native, route)
    const links = { offline: 'preview/spec.html#/' + route, docsHref: native.href }
    for (const key of [route, id, links.offline, links.docsHref]) {
      assert.deepEqual(paired(show(key)), links, key)
    }
    if (canvas) assert.equal(entries.get(canvas).type, 'story', route)
    if (route.startsWith('components/') && parts) {
      const { stories } = show(route)
      assert.deepEqual(
        stories.map((s) => s.id),
        parts,
      )
    }
  }
})

test('示例、小节和令牌使用可逆的链接，只交换已登记的定位信息', () => {
  const search = read('search')
  const byPath = new Map(search.map((row) => [row.route, row]))
  assert.equal(byPath.size, search.length)
  for (const { route, id, parts = [], prefix } of refs) {
    assert.equal(byPath.get(route)?.id, id, route)
    for (const part of parts) {
      const isVariant = route.startsWith('components/')
      const deep = route + '/' + part
      assert.equal(byPath.get(deep)?.id, isVariant ? part : id, deep)
      const ref = show(deep)
      const links = paired(ref)
      assert.equal(links.offline, 'preview/spec.html#/' + deep)
      assert.equal(
        new URL(links.docsHref, 'https://kijun.invalid').searchParams.get('kijunPart'),
        prefix + part,
      )
      const copy = show(
        'https://kijun.invalid/library/' + links.docsHref + '&globals=theme:dark&args=label:private',
      )
      assert.deepEqual(paired(copy), links)
      if (isVariant) {
        assert.equal(copy.selected.id, part)
        assert.equal(copy.selected.storyExample, ref.selected.storyExample)
      }
    }
  }
  assert.throws(() => show('components/Button/kijun-queue--keyboard'), /找不到/)
  assert.equal(
    show('?path=/docs/kijun-button--使用规范&kijunPart=kijun-queue--keyboard').offline,
    'preview/spec.html#/components/Button',
  )
})

test('嵌入分栏和首页使用同样的比例与边界', () => {
  for (const name of ['queue-width', 'panel-px', 'panel-py']) {
    for (const theme of ['light', 'dark']) {
      assert.equal(recipes['split-' + name][theme], recipes[name][theme].replace('vw', 'cqi'))
    }
  }
})

test('旧组件书签和故事编号返回同一份 Kijun 用法，主题和示例输入不会进入索引', () => {
  assert.deepEqual(paired(show('dsh--home')), paired(show('kijun--home')))
  assert.deepEqual(paired(show('focus-dshmark--default')), paired(show('kijun-kijunmark--default')))
  assert.deepEqual(paired(show('components/DshMark')), paired(show('KijunMark')))
  const expected = paired(show('kijun-button--loading'))
  for (const link of [
    'focus-button--loading',
    'components/Button/focus-button--loading',
    '?path=/story/focus-button--loading&args=private',
    '?path=/docs/focus-button--使用规范&focusPart=focus-button--loading&globals=theme:dark',
    'spec.html#/components/Button/focus-button--loading',
  ])
    assert.deepEqual(paired(show(link)), expected)
})
