// Build pasteable TSX from the CSF that actually runs, before bundling its Docs.
// The supported subset is intentionally small. An unsupported CSF construct
// fails this build or the standalone TypeScript check instead of leaking test helpers.
import { pathToFileURL } from 'node:url'
import { parseSync, Visitor } from 'oxc-parser'
import { format } from 'prettier'
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { publication } from './publication.mjs'
import { exampleCode } from '../stories/snippet.ts'
import assert from 'node:assert/strict'

const out = '.storybook/generated'
const dest = out + '/examples'
const gallery = out + '/playground'
async function updateFile(name, content) {
  const old = await readFile(name, 'utf8').catch((err) => {
    if (err.code === 'ENOENT') return ''
    throw err
  })
  if (old !== content) await writeFile(name, content)
}
const members = (obj) =>
  Object.fromEntries(
    (obj?.properties ?? []).map((p) => {
      assert.equal(p.type, 'Property', 'Use explicit CSF properties in public examples')
      return [p.key.name ?? p.key.value, p.value]
    }),
  )
async function source(path) {
  const text = await readFile(path, 'utf8')
  const { program, errors } = parseSync(path, text)
  assert.deepEqual(errors, [], path)
  const slice = (node) => text.slice(node.start, node.end)
  const exports = program.body
    .filter((s) => s.type === 'ExportNamedDeclaration')
    .map((s) => s.declaration)
    .filter(Boolean)
  return { body: program.body, slice, exports }
}
const has = (text, key) => new RegExp('\\b' + key + '\\b').test(text)
const idOf = (decl) => (decl.type === 'VariableDeclaration' ? decl.declarations[0].id.name : decl.id?.name)
const propId = (key) => (/^[a-zA-Z_]\w*$/.test(key) ? key : JSON.stringify(key))
function scope(name, args, render, text) {
  const values = {}
  function value(key, node) {
    if (node.type === 'Literal' && ['string', 'boolean', 'number'].includes(typeof node.value)) {
      values[key] = node.value
      return 'KIJUN_ARG_' + key
    }
    const raw = text(node)
    if (raw === 'fn()') return key === 'onClick' ? "()=>console.info('点击按钮')" : '()=>{}'
    return raw
  }
  if (!render) {
    const attrs = Object.entries(args)
      .filter(([key, node]) => key !== 'children' && text(node) !== 'fn()')
      .map(([key, node]) => key + '={' + value(key, node) + '}')
      .join(' ')
    const children = args.children
    if (!children) return { body: 'return <' + name + ' ' + attrs + ' />', values }
    const inner =
      children.type === 'Literal' ? '{ ' + value('children', children) + ' }' : '{' + text(children) + '}'
    return { body: 'return <' + name + ' ' + attrs + '>' + inner + '</' + name + '>', values }
  }
  assert.equal(render.type, 'ArrowFunctionExpression', name)
  let body =
    render.body.type === 'BlockStatement'
      ? text(render.body).slice(1, -1)
      : 'return (' + text(render.body) + ')'
  if (render.params.length) {
    assert.equal(render.params[0].name, 'args')
    // Inline direct JSX bindings in custom renderers too. Match syntax nodes,
    // never user text or strings that happen to contain an argument name.
    if (!body.includes('...args')) {
      const edits = []
      const { program } = parseSync('example.tsx', 'function Example() {' + body + '}')
      new Visitor({
        JSXExpressionContainer({ expression: e }) {
          if (e.type !== 'MemberExpression' || e.computed || e.object.name !== 'args') return
          const key = e.property.name
          if (args[key]?.type === 'Literal') edits.push([e, value(key, args[key])])
        },
      }).visit(program)
      const offset = program.body[0].body.start + 1
      for (const [node, replacement] of edits.reverse())
        body = body.slice(0, node.start - offset) + replacement + body.slice(node.end - offset)
      if (!has(body, 'args')) return { body, values }
    }
    const keys = Object.keys(args).filter((k) => body.includes('...args') || body.includes('args.' + k))
    const decl = keys.map((k) => propId(k) + ':' + value(k, args[k])).join(',\n')
    const type =
      name === 'DataTable' || name === 'QueryTable'
        ? name + 'Props<Route>'
        : !body.includes('...args')
          ? 'Pick<' + name + 'Props,' + keys.map((k) => JSON.stringify(k)).join('|') + '>'
          : name + 'Props'
    body = 'const args: ' + type + ' = {' + decl + '}\n' + body
  }
  return { body, values }
}

// Composite examples are application code, never named imports from the UI kit.
// Extract each function together with the local mock data and named imports it uses.
async function compositions(components, standalone) {
  const file = 'examples/Compositions.tsx'
  const { body, slice, exports } = await source(file)
  const examples = {}
  const imports = body.filter((n) => n.type === 'ImportDeclaration')
  const fixtures = body.filter((n) => n.type === 'VariableDeclaration')
  for (const { name, storyId } of components.filter((item) => item.category === '高级组合')) {
    const fn = exports.find((node) => node.type === 'FunctionDeclaration' && node.id.name === name)
    assert.ok(fn && storyId, 'Missing composition ' + name)
    const data = fixtures.filter((node) => has(slice(fn), idOf(node))).map(slice)
    const code = [...data, 'export default ' + slice(fn)].join('\n\n')
    const deps = imports.flatMap((node) => {
      const names = node.specifiers.filter((part) => has(code, part.local.name)).map(slice)
      return names.length ? ['import {' + names.join(',') + "} from '" + node.source.value + "'"] : []
    })
    const snippet = await format(
      ["'use client'", ...deps, "import '@douglas-agent/kijun/kijun.css'", '', code].join('\n'),
      {
        parser: 'typescript',
        singleQuote: true,
        semi: false,
        printWidth: 92,
      },
    )
    if (standalone) await writeFile(dest + '/' + storyId + '.tsx', snippet)
    examples[storyId] = snippet
  }
  await updateFile(out + '/compositions.json', JSON.stringify(examples, null, 2) + '\n')
  const input = await readFile(file, 'utf8')
  await updateFile(
    gallery + '/compositions.tsx',
    input.replace("from '@douglas-agent/kijun'", "from '../../../src/system'"),
  )
}

// Development builds share the compiled examples with Storybook and the offline guide.
// Leave the generated tsconfig alone so Vite can update the open preview.
export async function examples(components, { standalone = true } = {}) {
  const fixtures = await source('stories/fixtures.ts')
  const domain = await source('src/workbench/product/domain.ts')
  const shared = [
    ...fixtures.exports.map((n) => [idOf(n), fixtures.slice(n)]),
    ...domain.exports.filter((d) => idOf(d) === 'validRouteName').map((n) => [idOf(n), domain.slice(n)]),
  ]
  if (standalone) await rm(dest, { force: true, recursive: true })
  await mkdir(dest, { recursive: true })
  await mkdir(gallery, { recursive: true })
  await compositions(components, standalone)
  const examples = {}
  const stories = []
  for (const { name } of components.filter((c) => c.kind === 'react')) {
    const { body, slice, exports } = await source('stories/components/' + name + '.stories.tsx')
    const meta = members(
      body.find((n) => n.type === 'VariableDeclaration' && idOf(n) === 'meta').declarations[0].init
        .expression,
    )
    const imports = new Map()
    for (const n of [...fixtures.body, ...body].filter((n) => n.type === 'ImportDeclaration')) {
      const mod = n.source.value
      if (!['react', '../../src/system', '../src/system'].includes(mod)) continue
      for (const spec of n.specifiers)
        imports.set(spec.local.name, [
          mod.startsWith('.') ? '@douglas-agent/kijun' : mod,
          n.importKind === 'type' || spec.importKind === 'type',
        ])
    }
    imports.set(name + 'Props', ['@douglas-agent/kijun', true])
    for (const decl of exports) {
      const { id, init } = decl.declarations[0]
      const item = members(init)
      const storyId = meta.id.value + '--' + id.name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
      const args = { ...members(meta.args), ...members(item.args) }
      stories.push({
        id: storyId,
        component: name,
        label: item.name?.value ?? id.name,
        fields: Object.keys({ ...args, ...members(meta.argTypes), ...members(item.argTypes) }),
      })
      const { body: rendered, values } = scope(name, args, item.render || meta.render, slice)
      let code = 'export default function Example(){\n' + rendered + '\n}'
      for (const fn of body.filter((n) => n.type === 'FunctionDeclaration' && has(code, n.id.name)))
        code = slice(fn) + '\n\n' + code
      // Bring along only the fixtures actually used, including their type definitions.
      const needed = new Set()
      for (let before = -1; before !== needed.size;) {
        before = needed.size
        for (const [key, value] of shared)
          if (has(code, key) && !needed.has(key)) {
            code = value + '\n\n' + code
            needed.add(key)
          }
      }
      code = code.replace(/\b(ConfirmRun|Sample)\b/g, name + 'Example')
      const groups = new Map()
      for (const [key, [mod, type]] of imports)
        if (has(code, key)) {
          if (!groups.has(mod)) groups.set(mod, [])
          groups.get(mod).push((type ? 'type ' : '') + key)
        }
      const deps = [...groups].map(([path, keys]) => 'import { ' + keys.join(', ') + " } from '" + path + "'")
      deps.push("import '@douglas-agent/kijun/kijun.css'")
      const template = await format("'use client'\n\n" + deps.join('\n') + '\n\n' + code, {
        parser: 'typescript',
        singleQuote: true,
        semi: false,
        printWidth: 92,
        trailingComma: 'all',
      })
      const recipe = { values, template }
      const result = exampleCode(recipe)
      assert.doesNotMatch(result, /kijun-sample|storybook\/test|KIJUN_ARG_|\bfn\(\)|\.\.\/src/, storyId)
      examples[storyId] = recipe
      // The offline guide executes the same TSX as the consumer, without eval or a second example registry.
      // These are already part of a client-only preview. Keep the directive on consumer snippets.
      const local = result
        .replace(/^'use client'\s*/, '')
        .replace("from '@douglas-agent/kijun'", "from '../../../src/system'")
        .replace("import '@douglas-agent/kijun/kijun.css'", '')
      await updateFile(gallery + '/' + storyId + '.tsx', local)
      if (standalone) await writeFile(dest + '/' + storyId + '.tsx', result)
    }
  }
  // Do not retrigger HMR when a change only affects a play function.
  const generated = JSON.stringify(examples, null, 2) + '\n'
  await updateFile(out + '/examples.json', generated)
  const data = stories.map(
    ({ id, component, label }, i) =>
      '{ id:' +
      JSON.stringify(id) +
      ', component:' +
      JSON.stringify(component) +
      ', label:' +
      JSON.stringify(label) +
      ', View:Demo' +
      i +
      ' }',
  )
  await updateFile(
    gallery + '/index.ts',
    [
      ...stories.map(({ id }, i) => 'import Demo' + i + " from './" + id + "'"),
      'export const demos = [',
      data.join(',\n'),
      ']',
    ].join('\n') + '\n',
  )
  if (standalone)
    await writeFile(
      dest + '/tsconfig.json',
      JSON.stringify({
        extends: '../../../tsconfig.json',
        include: ['*.tsx', '../../../examples/styles.d.ts'],
        compilerOptions: { paths: { '@douglas-agent/kijun': ['../../../dist/index.d.ts'] } },
      }),
    )
  console.log('Kijun · ' + Object.keys(examples).length + ' standalone React examples')
  const { routes, search, extra, chapters } = await publication(stories)
  for (const [name, data] of Object.entries({ routes, search, extra, handbook: chapters })) {
    await updateFile(out + '/' + name + '.json', JSON.stringify(data) + '\n')
  }
  return stories
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { components } = JSON.parse(await readFile('component-manifest.json', 'utf8'))
  await examples(components, { standalone: false })
}
