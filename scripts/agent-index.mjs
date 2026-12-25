// Present a stable, compact interface to agents. Raw Storybook manifests are version-specific.
import { readFile, writeFile, copyFile, rename } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import * as api from '../dist/index.mjs'
import { buildSource } from './context7.mjs'
import { buildStarter } from './starter.mjs'

const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
const root = resolve('storybook-static')
const [pkg, manifest, catalog, index, native, manual, scenes, links] = await Promise.all(
  [
    'package.json',
    'component-manifest.json',
    'dist/catalog.json',
    'storybook-static/index.json',
    'storybook-static/manifests/components.json',
    'storybook-static/manifests/docs.json',
    'src/workbench/product/scenes.json',
    'src/workbench/product/scene-links.json',
  ].map(read),
)

assert.equal(pkg.name, manifest.name)
assert.equal(pkg.version, manifest.version)
assert.equal(pkg.version, catalog.version)
assert.ok(native.v === 1 && index.entries, 'Recheck the installed Storybook manifest schema')
const entries = Object.values(index.entries)
const stories = entries.filter((e) => e.type === 'story')
const docs = entries.filter((e) => e.type === 'docs')
const library = manifest.components.filter((item) => item.kind === 'react').map((item) => item.name)
assert.deepEqual(
  library.slice().sort(),
  Object.keys(api)
    .filter((k) => k !== 'statusText')
    .sort(),
  'Unexpected public export',
)
assert.deepEqual(
  Object.keys(native.components).sort(),
  library.map((name) => 'kijun-' + name.toLowerCase()).sort(),
  'Only public React components belong in the native manifest',
)
const names = new Set(manifest.components.map((c) => c.name))
assert.equal(names.size, manifest.components.length)
const tokens = new Set(catalog.tokens.map((t) => t.name))

// Resolve local JSON pointers only inside our own static build.
async function referenced(ref) {
  if (!ref?.$ref) return ref
  const [path, pointer] = ref.$ref.split('#')
  const file = resolve(root, 'manifests', path)
  assert.ok(file.startsWith(root + sep) && file.endsWith('.json'), 'Expected a local Storybook reference')
  const data = await read(file)
  return pointer
    .slice(1)
    .split('/')
    .reduce((value, key) => value[key.replaceAll('~1', '/').replaceAll('~0', '~')], data)
}
function get(id, kind = 'story') {
  const entry = index.entries[id]
  assert.equal(entry?.type, kind, 'Missing or mismatched Storybook ' + kind + ' ' + id)
  return entry
}
const slug = (s) => s.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
const rendered = await read('.storybook/generated/page-usage.json')
const pages = scenes.map((scene) => {
  const id = (scene.admin ? 'admin' : 'kijun') + '--' + scene.id
  const { name } = get(id)
  const related = links[scene.id]
  const components = rendered[scene.id]
  assert.ok(
    components?.length && components.every((c) => library.includes(c)),
    'Check rendered components in ' + id,
  )
  assert.ok(related?.length && related.every((r) => names.has(r)), 'Check page links for ' + id)
  for (const name of related.filter((name) => library.includes(name))) {
    assert.ok(components.includes(name), id + ' references ' + name + ' but its example did not render it')
  }
  return {
    id,
    name,
    rendered: components,
    workspace: scene.admin ? 'admin' : 'kijun',
    path: scene.path,
    purpose: scene.help,
    related,
  }
})

const references = await read('.storybook/generated/routes.json')
const routes = new Map(references.map((r) => [r.route, r]))
for (const r of references) {
  const type = r.id.endsWith('--使用规范') ? 'docs' : 'story'
  const doc = get(r.id, type)
  if (r.mdx) assert.equal(doc.title, r.mdx, 'Reference heading drift: ' + r.route)
  if (r.canvas) get(r.canvas)
  if (r.route.startsWith('components/') && r.canvas) {
    assert.equal(doc.title, r.section + '/' + r.title, 'Component group or name drift: ' + r.route)
    assert.deepEqual(
      r.parts,
      stories.filter((s) => s.id.startsWith(r.canvas.split('--')[0] + '--')).map((s) => s.id),
      r.route,
    )
  }
}
const items = []
const snippets = {}
const composites = await read('.storybook/generated/compositions.json')
const search = await read('storybook-static/bundle/kijun-search.json')
for (const entry of search) assert.ok(index.entries[entry.id], 'Search links to missing entry ' + entry.id)
for (const item of manifest.components) {
  const { name, scene, kind, composeWith = [] } = item
  assert.ok(
    item.tokens.length > 0 && item.tokens.every((t) => tokens.has(t)),
    'Unknown semantic token for ' + name,
  )
  assert.ok(
    composeWith.every((n) => library.includes(n)),
    'Unknown component used by ' + name,
  )
  const page = pages.find((p) => p.id.endsWith('--' + scene))
  assert.ok(page, 'Unknown example page for ' + name)
  const route = (kind === 'react' ? 'components/' : 'patterns/') + name
  const reference = routes.get(route)
  assert.ok(reference, route)
  const checks=Object.fromEntries(Object.entries(manifest.pageContracts.rules).filter(([,rule])=>rule.component===name))
  const data = { ...item, ...(Object.keys(checks).length?{checks}:{}), examplePage: page.id, offline: 'preview/spec.html#/' + route }
  if (kind === 'react') {
    const id = 'kijun-' + name.toLowerCase()
    const nativeComponent = native.components[id]
    assert.equal(nativeComponent?.name, name, 'Component missing from Storybook ' + name)
    const docgen = await referenced(nativeComponent.docgen)
    const meta = docgen?.reactComponentMeta
    assert.equal(meta?.exportName, name, 'Docgen unavailable for ' + name)
    const usage = await referenced(nativeComponent.stories)
    assert.ok(usage.import.includes("'@douglas-agent/kijun'"), 'Check Storybook import path for ' + name)
    const props = Object.entries(meta.props).map(([key, p]) => ({
      name: key,
      type: p.type.raw ?? p.type.name,
      required: p.required,
      ...(p.defaultValue ? { default: p.defaultValue.value } : {}),
      ...(p.description ? { help: p.description } : {}),
    }))
    for (const prop of props)
      assert.ok(prop.help?.trim(), 'Add a JSDoc description for ' + name + '.' + prop.name)
    const declaration = name === 'KijunMark' ? 'mark' : 'index'
    const source = await readFile('storybook-static/bundle/dist/' + declaration + '.d.ts.html', 'utf8')
    assert.ok(source.includes('id="' + name + 'Props"'), 'Missing type anchor for ' + name)
    const propsSet = new Set(props.map((p) => p.name))
    for (const [group] of item.props)
      for (const key of group.split(' / ')) {
        assert.ok(propsSet.has(key), 'Unknown prop in manifest ' + name + '.' + key)
      }
    const ids = stories.filter((s) => s.id.startsWith(id + '--')).map((s) => s.id)
    get(id + '--default')
    assert.ok(ids.length >= 2, 'Include an edge case for ' + name)
    const docsId = docs.find((e) => e.id.startsWith(id + '--'))?.id
    get(docsId, 'docs')
    for (const story of ids) {
      const demo = usage.stories[story]
      assert.ok(demo && !demo.error && demo.snippet, 'Missing valid story metadata ' + story)
      snippets[story] = await readFile('.storybook/generated/examples/' + story + '.tsx', 'utf8')
    }
    Object.assign(data, {
      id,
      storyIds: ids,
      docsId,
      example: item.example || snippets[id + '--default'],
      publicImport: 'import { ' + name + " } from '@douglas-agent/kijun'",
      api: props,
      source: meta.filePath,
    })
  } else if (kind === 'pattern') {
    const ref = get(item.storyId ?? 'flow--' + slug(name))
    const isAdvanced = item.category === '高级组合'
    const docsId = get(reference.id, 'docs').id
    if (isAdvanced) {
      get(ref.id)
      assert.equal(
        await readFile('.storybook/generated/examples/' + ref.id + '.tsx', 'utf8'),
        composites[ref.id],
        name,
      )
      data.example = composites[ref.id]
    }
    Object.assign(data, {
      id: name,
      storyIds: [ref.id, ...(item.additionalStories || []).map((s) => get(s).id)],
      docsId,
    })
  } else {
    assert.equal(kind, 'contract')
    const docsId = get(reference.id, 'docs').id
    Object.assign(data, { id: name, storyIds: [], docsId })
  }
  assert.equal(data.docsId, reference.id, route)
  items.push(data)
}
assert.deepEqual(
  Object.keys(snippets).sort(),
  Object.keys(await read('.storybook/generated/examples.json')).sort(),
  'Portable examples must cover every public story',
)
const cards = entries.map(({ id, name, title, type, importPath, tags }) => ({
  id,
  name,
  title,
  type,
  href: '?path=/' + type + '/' + id,
  ...(!importPath.includes('/generated/') ? { file: importPath } : {}),
  ...(tags?.includes('play-fn') ? { interactive: true } : {}),
  ...(snippets[id] || composites[id] ? { storyExample: snippets[id] ?? composites[id] } : {}),
}))
for (const id of Object.keys(manual.docs)) get(id, 'docs')
const topics = await read('src/guide/design/book.json')
const destinations = await read('.storybook/generated/design-links.json')
const design = topics.map((topic) => {
  const path = 'design/' + topic.id
  const doc = get(destinations[path].split('/').at(-1), 'docs')
  const examples = topic.sections.flatMap((part) =>
    part.figure?.startsWith('screen:') ? ['pages/' + part.figure.slice(7)] : [],
  )
  const links = new Set([
    ...examples,
    ...topic.related.map((item) => item.to),
    ...topic.sections.flatMap((part) => (part.links ?? []).map((a) => a.to)),
  ])
  return {
    ...topic,
    path,
    docsId: doc.id,
    offline: 'preview/spec.html#/' + path,
    destinations: Object.fromEntries(Array.from(links, (target) => [target, destinations[target]])),
  }
})
for(const [id,rule] of Object.entries(manifest.pageContracts.rules)){
 assert.ok(library.includes(rule.component),id)
 for(const story of rule.stories)assert.ok(snippets[story]&&story.startsWith('kijun-'+rule.component.toLowerCase()+'--'),id+' '+story)
}
const result = {
  pageContracts:manifest.pageContracts,
  coverage: manifest.coverage,
  schema: 1,
  name: pkg.name,
  version: pkg.version,
  storybook: pkg.devDependencies.storybook,
  stylesheet: manifest.stylesheet,
  definition: manifest.definition,
  guidance:
    '仅 kind=react 对应公开组件。API 为常用属性，完整签名以随包类型为准。示例使用局部数据，交互细节以故事源码为准。',
  design,
  chapters: docs.filter((d) => d.title.startsWith('手册/')).map((d) => d.id),
  references: references.map(({ route, id, canvas, parts, prefix }) => ({
    route,
    id,
    canvas,
    parts,
    prefix,
    offline: 'preview/spec.html#/' + route,
  })),
  pages: pages.map((p) => {
    const route = 'pages/' + p.id.split('--')[1]
    const docsId = routes.get(route).id
    return { ...p, docsId, docsHref: '?path=/docs/' + docsId, offline: 'preview/spec.html#/' + route }
  }),
  items,
  entries: cards,
}
const output = 'dist/agent-index.json'
await writeFile(output, JSON.stringify(result, null, 2) + '\n')
await Promise.all(
  ['.storybook/generated/files', 'storybook-static/bundle'].map((dir) =>
    copyFile(output, dir + '/' + output),
  ),
)
// Only package after the same build's story IDs and example sources have been indexed.
// storybook-static is excluded by the npm files allowlist.
const bundle = resolve(root, 'bundle')
await buildSource(bundle)
const [packed] = JSON.parse(
  execFileSync('npm', ['pack', '--silent', '--json', '--ignore-scripts', '--pack-destination', bundle], {
    encoding: 'utf8',
  }),
)
// The registry derives its filename from the scope. Public downloads use one short name.
assert.equal(packed.name, pkg.name)
const filename = 'kijun-' + pkg.version + '.tgz'
await rename(resolve(bundle, packed.filename), resolve(bundle, filename))
await buildStarter(bundle, pkg, { ...packed, filename }, catalog)
console.log(
  'Kijun · ' +
    library.length +
    ' React components · ' +
    pages.length +
    ' pages · ' +
    stories.length +
    ' stories · ' +
    docs.length +
    ' docs · ' +
    Object.keys(snippets).length +
    ' CSF examples',
)
