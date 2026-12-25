import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import * as components from '@douglas-agent/kijun'
import catalog from '@douglas-agent/kijun/catalog' with { type: 'json' }
import manifest from '@douglas-agent/kijun/manifest' with { type: 'json' }
import light from '@douglas-agent/kijun/tokens/light' with { type: 'json' }
import dark from '@douglas-agent/kijun/tokens/dark' with { type: 'json' }
import { compile, toCSS, flatten, contrast } from '../scripts/tokens.mjs'
import { inspect, scan } from '../scripts/check-style.mjs'

const { Button, Dialog, Field, CodeDiff, Tabs, Theme } = components
const records = new Map(catalog.tokens.map((r) => [r.name, r]))
const number = (value) => ({ $type: 'number', $value: value, $description: 'test' })

test('public React exports and manifest agree exactly', () => {
  const published = manifest.components.filter((c) => c.kind === 'react').map((c) => c.name)
  assert.deepEqual(
    published.sort(),
    Object.keys(components)
      .filter((k) => k !== 'statusText')
      .sort(),
  )
  for (const c of manifest.components) {
    assert.equal(typeof components[c.name] === 'function', c.kind === 'react', c.name)
    for (const key of c.tokens) assert.ok(records.has(key), key)
  }
  assert.equal(Object.keys(components.statusText).length, 10)
})
test('both exchange files resolve without importing primitives from the other theme', () => {
  const one = compile(light, {}, 'light'),
    two = compile(dark, {}, 'dark')
  assert.deepEqual(Object.keys(one).sort(), Object.keys(two).sort())
  for (const [name, r] of records)
    if (r.type !== 'css') {
      assert.equal(one[name].value, r.light, name)
      assert.equal(two[name].value, r.dark, name)
    }
})
test('product surfaces and actions use gray values and keep selection distinct from primary actions', () => {
  for (const mode of ['light', 'dark']) {
    const value = (key) => records.get('--ah-' + key)[mode]
    for (const key of [
      'bg-canvas', 'bg-surface', 'bg-rail', 'bg-tint', 'text-primary', 'border-default',
      'button-bg', 'button-fg', 'queue-selected-bg', 'queue-selected-fg', 'detail-fill',
      'accent-fg', 'accent-mark', 'focus-ring', 'chart', 'glow',
    ]) {
      assert.match(value(key), /^#([a-f\d]{2})\1\1$/i, key + ' / ' + mode)
    }
    assert.ok(contrast(value('button-bg'), value('queue-selected-bg')) >= 7)
    assert.notEqual(value('bg-hover'), value('queue-selected-bg'))
  }
})
test('reject missing references, duplicate CSS names, cycles, and invalid aliases', () => {
  assert.throws(() => flatten({ 'sp ace': number(12) }), /Invalid token/)
  assert.throws(
    () => compile({ semantic: { x: number('{semantic.missing}') } }, {}, 'light'),
    /Invalid alias/,
  )
  assert.throws(
    () => compile({ semantic: { x: number('{semantic.y}'), y: number('{semantic.x}') } }, {}, 'light'),
    /Unsafe token path/,
  )
  assert.throws(
    () => compile({ semantic: { x: number(1) }, component: { x: number(2) } }, {}, 'light'),
    /duplicate/,
  )
  assert.throws(
    () =>
      compile(
        {
          semantic: {
            x: number('{semantic.y}'),
            y: { $type: 'dimension', $value: { value: 2, unit: 'px' } },
          },
        },
        {},
        'light',
      ),
    /Invalid alias/,
  )
})
test('verify supported dimensions and matching sRGB components', () => {
  assert.equal(toCSS('dimension', { value: 36, unit: 'px' }), '36px')
  assert.equal(toCSS('duration', { value: 160, unit: 'ms' }), '160ms')
  assert.throws(() => toCSS('duration', { value: 160, unit: 'px' }))
  assert.throws(() => toCSS('fontFamily', ['body; color:red']))
  assert.throws(() => toCSS('color', { colorSpace: 'srgb', components: [1, 0, 0], hex: '#ff0001' }))
})
test('reject invalid recipes, including mixed case identifiers', () => {
  for (const light of [
    'VaR( --ah-unknown )',
    'var(--ah-other, red)',
    'var(--AH-TEXT)',
    'var( --ah-test )',
    'url(other)',
    'x;display:block',
  ]) {
    assert.throws(() => compile({}, { test: { light, description: 'test' } }, 'light'), /Invalid/, light)
  }
  const out = compile(
    { semantic: { a: number(2) } },
    { test: { light: 'VaR( --ah-a )', description: 'test' } },
    'light',
  )
  assert.equal(out['--ah-a'].value, '2')
})
test('contrast calculations use full precision', () => {
  assert.equal(contrast('#ffffff', '#000000'), 21)
  assert.equal(contrast('#010101', '#010101'), 1)
  assert.ok(contrast('#777777', '#ffffff') < 4.5)
  assert.ok(contrast('#767676', '#ffffff') > 4.5)
  assert.throws(() => contrast('#ffffff50', '#000000'))
  for (const pair of catalog.contrast)
    for (const mode of ['light', 'dark']) {
      const value = contrast(records.get(pair.fg)[mode], records.get(pair.bg)[mode])
      assert.ok(value >= pair.min, pair.fg + ' on ' + pair.bg + ' in ' + mode)
      assert.equal(Number(value.toFixed(2)), pair[mode])
    }
})
test('query columns keep explicit sizes and distinguish automatic row headers from values', () => {
  const output = html(
    h(components.QueryTable, {
      caption: '部署',
      searchLabel: '搜索部署',
      columns: [
        { key: 'id', label: '编号', rowHeader: true, cell: (row) => row.id },
        { key: 'region', label: '区域', width: 'auto', cell: () => '东区' },
        { key: 'priority', label: '级别', width: 64, cell: () => '1' },
      ],
      rows: [{ id: 'DEP-7700' }],
      rowKey: (row) => row.id,
    }),
  )
  const columns = output.match(/<th scope="col"[^>]*>/g)
  assert.equal(columns.length, 3)
  assert.match(columns[0], /data-auto-column="key"/)
  assert.match(columns[1], /data-auto-column="value"/)
  assert.match(columns[2], /width:64px/)
  assert.doesNotMatch(columns[2], /data-auto-column/)
})

test('loading preserves the button name, type and focusability', () => {
  const markup = html(
    h(Theme, { mode: 'dark' }, h(Button, { variant: 'primary', loading: true }, '提交审核')),
  )
  assert.match(markup, /data-theme="dark"/)
  assert.match(markup, /type="button"/)
  assert.match(markup, /aria-disabled="true"/)
  assert.match(markup, /aria-busy="true"/)
  assert.match(markup, />提交审核</)
  assert.doesNotMatch(markup, / disabled=/)
})
test('labels and hints remain associated, and a closed dialog cannot block a form', () => {
  const field = html(
    h(Field, {
      id: 'route',
      label: '路由',
      hint: '小写字母',
      error: '名称已用',
      required: true,
      'aria-describedby': 'rules',
    }),
  )
  assert.match(field, /for="route"/)
  assert.match(field, /aria-invalid="true"/)
  assert.match(field, /aria-describedby="rules route-hint route-error"/)
  assert.equal(
    html(
      h(
        Dialog,
        { open: false, title: '不应挂载', onClose() {} },
        h(Field, { required: true, label: '确认' }),
      ),
    ),
    '',
  )
})
test('tabs choose the first enabled fallback and keep all panels linked', () => {
  const tabs = html(
    h(Tabs, {
      label: '证据',
      value: 'bad',
      onChange() {},
      items: [
        { label: '缺失', value: 'bad', content: '不可用', disabled: true },
        { label: '日志', value: 'log', content: '已连接' },
      ],
    }),
  )
  assert.equal(tabs.match(/aria-selected="true"/g).length, 1)
  assert.match(tabs, /aria-selected="true"[^>]+>日志/)
  for (const [, id] of tabs.matchAll(/aria-controls="([^"]+)"/g)) assert.ok(tabs.includes('id="' + id + '"'))
})
test('diff text cannot render active HTML and has non-color annotations', () => {
  const code = html(
    h(CodeDiff, {
      label: 'review',
      lines: [
        { kind: 'remove', text: '<strong>before</strong>' },
        { kind: 'add', text: '<strong>after</strong>' },
      ],
    }),
  )
  assert.ok(!code.includes('<strong>'))
  assert.match(code, /&lt;strong&gt;/)
  assert.match(code, /新增/)
  assert.match(code, /删除/)
})
test('consumer lint reports line numbers and skips ordinary text, comments and URL fragments', async () => {
  const source = [
    '.sample {',
    ' color:var(--ah-text-primary);',
    '/* color:#bad; */',
    ' background:url("#fff");',
    ' content:"color:#bad;";',
    ' --ah-panel-bg: inherit;',
    ' border:1px solid #def;',
    ' z-index:10;',
    ' background: var(--ah-missing);',
    ' color:rgb(2,3,4);',
    '}',
  ].join('\n')
  assert.deepEqual(
    inspect(source)
      .map((x) => x.line)
      .sort((a, b) => a - b),
    [6, 7, 8, 9, 10],
  )
  assert.equal((await scan(['examples'])).failures.length, 0)
  assert.equal(inspect(await readFile('examples/task-inbox.css', 'utf8')).length, 0)
})
function design(...args) {
  const run = spawnSync(process.execPath, ['scripts/design.mjs', ...args, '--json'], { encoding: 'utf8' })
  if (run.status !== 0) throw Error(run.stderr)
  return JSON.parse(run.stdout)
}
test('agent can find a flow, inspect its contract and retrieve exact CSF examples', () => {
  assert.ok(design('find', '审批').matches.some((m) => m.id === 'kijun--approvals'))
  const app = design('show', 'ApprovalReview')
  assert.equal(app.kind, 'pattern')
  assert.equal(app.publicImport, undefined)
  assert.ok(app.composeWith.includes('Dialog'))
  const button = design('show', 'kijun-button--loading')
  assert.ok(button.api.some((p) => p.name === 'loading'))
  assert.match(button.selected.storyExample, /loading/)
  assert.ok(button.publicImport.includes('@douglas-agent/kijun'))
  const permission = design('show', 'PermissionMatrix')
  assert.equal(permission.kind, 'contract')
  assert.equal(permission.publicImport, undefined)
  assert.equal(permission.stories.length, 0)
})
test('page and token lookups fail closed on unknown names', () => {
  assert.ok(design('show', 'admin--admin').related.some((r) => r.name === 'QueuePage'))
  const selected = design('token', '--ah-queue-selected-bg').tokens[0]
  assert.notEqual(selected.light, selected.dark)
  assert.throws(() => design('show', 'NoSuchPublicButton'), /找不到/)
  assert.throws(() => design('token', '--ah-not-available'), /没有匹配/)
})
test('task terms resolve to public controls and approval rules, never invented imports', () => {
  const found = design('find', '待审批任务')
  assert.equal(found.packageName, '@douglas-agent/kijun')
  for (const name of ['Queue', 'SplitView', 'ApprovalReview'])
    assert.ok(found.matches.some((m) => m.name === name))
  const queue = design('show', 'Queue')
  assert.match(queue.props.find((row) => row[0] === 'items')[2], /subtitle、status 必填/)
  assert.match(design('show', 'Status').guidance, /不能同时传 status 和 tone/)
  assert.ok(design('show', 'SelectField').api.some((p) => p.name === 'defaultValue'))
  const review = design('show', 'flow--stale-change')
  assert.equal(review.name, 'ChangeReview')
  assert.equal(review.publicImport, undefined)
  assert.equal(review.selected.interactive, true)
  assert.equal(
    design('show', 'integration--task-inbox-example').entry.file,
    './stories/Integration.stories.tsx',
  )
})
test('agent guidance references the real code diff surface and public APIs', () => {
  const diff = design('show', 'CodeDiff')
  assert.ok(diff.tokens.some((t) => t.css === 'var(--ah-text-primary)'))
  assert.ok(diff.tokens.some((t) => t.css === 'var(--ah-bg-surface)'))
  assert.ok(!diff.tokens.some((t) => t.css === 'var(--ah-code-text)'))
  for (const id of ['kijun-dialog--typed', 'kijun-theme--pair']) {
    const example = design('show', id).selected.storyExample
    assert.ok(example)
    assert.doesNotMatch(example, /<(?:Sample|ConfirmRun)\b/)
  }
})

test('avatar labels contrast with every gradient stop in both modes', () => {
  for (const n of [1, 2, 3])
    for (const mode of ['light', 'dark']) {
      const key = '--ah-avatar-' + n
      const ink = records.get(key + '-ink')[mode]
      const stops = records.get(key)[mode].match(/#[a-f0-9]{6}\b/gi)
      assert.ok(stops.length >= 2)
      for (const stop of stops) assert.ok(contrast(ink, stop) >= 4.5, key + ' ' + stop)
    }
})
