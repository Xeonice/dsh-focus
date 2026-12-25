// Verify that the repository, the static Storybook and the package describe the same release.
import { globSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { transform } from 'esbuild'
import { marked } from 'marked'
import { handbook, localGuideLinks } from './guide.mjs'
import { skillFiles } from './skill-files.mjs'

const read = (file) => readFileSync(file, 'utf8')
const json = (file) => JSON.parse(read(file))
const isFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile()
const pkg = json('package.json')
const catalog = json('dist/catalog.json')
const index = json('dist/agent-index.json')
const registry = json('storybook-static/index.json').entries
const chapters = await handbook()
const book = json('src/guide/design/book.json')
const designLinks = json('.storybook/generated/design-links.json')
const pages = json('src/workbench/product/scenes.json')
const tokens = new Map(catalog.tokens.map((t) => [t.name, t]))
const modes = ['light', 'dark']
const intro = read('preview/index.html')
const spec = read('preview/spec.html')
const embedded = JSON.parse(
  spec.match(/<script type="application\/json" id="catalog">([\s\S]*?)<\/script>/)?.[1] ?? 'null',
)
assert.equal(index.version, pkg.version)
assert.equal(embedded?.version, pkg.version)
assert.deepEqual(embedded.docs, chapters, 'Rebuild the handbook after editing Markdown')
assert.equal(
  embedded.workbench.css,
  intro.match(/<style>([\s\S]+?)<\/style>/)?.[1],
  'Product CSS was not synchronized',
)
for (const html of [intro, spec]) {
  assert.doesNotMatch(html, /<(?:script|img|link)\b[^>]*\b(?:src|href)=["'](?:https?:|\/\/)/i)
  assert.ok(html.includes('<html lang="zh-CN"'))
}
const { screens } = embedded.workbench
const views = [...pages.map((s) => s.id), 'command'].flatMap((id) => modes.map((mode) => id + '-' + mode))
assert.deepEqual(Object.keys(screens).sort(), views.sort())
for (const view of views) {
  assert.match(screens[view], /<main\b/, view)
  assert.doesNotMatch(screens[view], /<script\b/i, view)
}

// Parse each independent example as TSX, including generated CSF snippets and public replacements.
const snippets = [
  ...index.items.filter((item) => item.kind === 'react').map((item) => [item.name, item.example]),
  ...index.entries.filter((entry) => entry.storyExample).map((entry) => [entry.id, entry.storyExample]),
]
for (const [id, code] of snippets) {
  assert.ok(code, id)
  await transform(code, { sourcefile: id + '.tsx', loader: 'tsx', jsx: 'automatic', logLevel: 'silent' })
}
console.log('Kijun · ' + snippets.length + ' TSX examples parsed')
for (const file of ['index', 'mark']) {
  const path = 'dist/' + file + '.d.ts.html'
  const source = read(path)
  assert.equal(read('storybook-static/bundle/' + path), source, path)
  for (const component of index.items.filter(
    (c) => c.kind === 'react' && (c.name === 'KijunMark') === (file === 'mark'),
  )) {
    assert.ok(
      source.includes('id="' + component.name + 'Props"'),
      'Missing type declaration anchor for ' + component.name,
    )
  }
}
const required = new Set([
  'package.json',
  'scripts/design-data.mjs',
  'dist/kijun.css',
  'dist/project.mjs',
  'dist/integration.mjs',
  'dist/tokens.css',
  'dist/catalog.json',
  'dist/agent-index.json',
  'dist/index.mjs',
  'dist/index.d.ts',
  'dist/index.d.ts.html',
  'dist/mark.d.ts.html',
  'dist/status.d.ts',
  'dist/mark.d.ts',
  'dist/NOTICE.txt',
  'dist/kijun-mark-dark.svg',
  'dist/kijun-mark-light.svg',
  'dist/kijun-icon.svg',
  'dist/kijun-wordmark-light.svg',
  'dist/kijun-wordmark-dark.svg',
  'dist/kijun-mark-inverse.svg',
  'dist/dark.tokens.json',
  'dist/light.tokens.json',
  ...skillFiles.map((file) => 'skills/kijun-design/' + file),
  ...globSync('scripts/browser/*.mjs'),
  'component-manifest.json',
  'preview/index.html',
  'preview/spec.html',
  'src/system/status.ts',
  ...Object.values(pkg.bin),
  ...globSync(['*.md', 'docs/*.md', 'examples/**/*', 'tokens/*.json']).filter(isFile),
])
const [pack] = JSON.parse(
  execFileSync('npm', ['pack', '--ignore-scripts', '--dry-run', '--json'], { encoding: 'utf8' }),
)
const files = new Set(pack.files.map((f) => f.path))
assert(![...files].some((path) => /dsh|focus\.css/i.test(path)), 'Obsolete package asset')
for (const file of ['component-manifest.json', 'dist/agent-index.json', 'storybook-static/index.json']) {
  assert.doesNotMatch(read(file), /\bdsh\b|dshmark|@dsh\/focus/i, file + ' still exposes a v2 identifier')
}
const mark = json('src/system/brand.json')
for (const asset of ['icon', 'mark-light', 'mark-dark', 'mark-inverse', 'wordmark-light', 'wordmark-dark']) {
  const svg = read('dist/kijun-' + asset + '.svg')
  assert.equal(svg.includes(mark.letters), asset.startsWith('wordmark-'))
  assert(svg.includes('d="' + mark.path + '"'), 'Inconsistent Kijun logo in ' + asset)
}
// A package may work in this checkout only because its devDependencies are hoisted.
// The distributed declarations must resolve with only declared consumer dependencies.
const declared = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.peerDependencies ?? {})])
for (const file of files) {
  if (!file.endsWith('.d.ts')) continue
  for (const [, name] of read(file).matchAll(/(?:from\s+|import\(\s*)['"]([^'"]+)['"]/g)) {
    if (name.startsWith('.')) continue
    const dependency = name
      .split('/')
      .slice(0, name.startsWith('@') ? 2 : 1)
      .join('/')
    assert.ok(declared.has(dependency), file + ' exposes undeclared package ' + name)
  }
}
for (const path of required) {
  assert.ok(isFile(path) && files.has(path), 'Missing consumer file ' + path)
  if (path === 'package.json' || path.startsWith('scripts/')) continue
  const asset = 'storybook-static/bundle/' + path
  assert.ok(isFile(asset) && read(asset) === read(path), 'Stale or missing static asset ' + path)
}
assert.ok(
  !pack.files.some((f) => /^(?:node_modules|storybook-static|\.storybook|src\/workbench)\//.test(f.path)),
)
assert.deepEqual(Object.keys(registry).sort(), index.entries.map((e) => e.id).sort())
for (const e of index.entries) {
  assert.equal(e.type, registry[e.id].type)
  if (e.file) assert.ok(isFile(e.file), 'Missing CSF source ' + e.file)
  if (e.id.startsWith('flow--') || e.id.startsWith('compose--'))
    assert.ok(
      index.items.some((item) => item.kind === 'pattern' && item.storyIds.includes(e.id)),
      'Map the pattern story ' + e.id,
    )
}
for (const id of ['kijun--home', 'admin--admin', 'integration--task-inbox-example', 'review--review']) {
  assert.ok(registry[id], id)
}

let links = 0
function route(target, fragment) {
  if (!fragment) return
  assert.ok(fragment.startsWith('/'), 'Malformed deep link ' + fragment)
  if (target === 'preview/index.html') {
    assert.ok(
      pages.some((p) => p.path === fragment.slice(1)),
      'Unrecognized product route ' + fragment,
    )
    return
  }
  assert.equal(target, 'preview/spec.html')
  const [, group, id, part] = fragment.split('/')
  if (group === 'design') {
    const topic = book.find((d) => d.id === id)
    assert.ok(topic && (!part || topic.sections.some((s) => s.id === part)), fragment)
  } else if (group === 'docs') {
    const chapter = chapters.find((c) => c.id === id)
    assert.ok(chapter && (!part || chapter.contents.some((s) => s.key === part)), fragment)
  } else if (group === 'pages')
    assert.ok(
      pages.some((s) => s.id === id),
      fragment,
    )
  else if (group === 'components' && (!id || id === 'coverage')) assert.ok(!part, fragment)
  else if (['components', 'patterns'].includes(group))
    assert.ok(
      index.items.some((item) => item.name === id && (item.kind === 'react') === (group === 'components')),
      fragment,
    )
  else assert.ok(!id && ['colors', 'typography', 'layout', 'tokens'].includes(group), fragment)
}
// Check every route reachable from the human guide, in both reading environments.
assert.equal(Object.keys(registry)[0], '设计规范-介绍--使用规范')
assert.equal(new Set(book.map((topic) => topic.id)).size, book.length)
assert.equal(index.design.length, book.length)
for (const [i, topic] of book.entries()) {
  const { docsId, offline, path, destinations, ...source } = index.design[i]
  assert.deepEqual(source, topic, topic.id)
  assert.equal(offline, 'preview/spec.html#/' + path)
  assert.equal(designLinks[path], '?path=/docs/' + docsId)
  assert.equal(registry[docsId]?.type, 'docs')
  assert.ok(topic.lead && topic.sections.length >= 2, topic.id)
  assert.equal(new Set(topic.sections.map((s) => s.id)).size, topic.sections.length)
  for (const [key, href] of Object.entries(destinations)) {
    assert.equal(designLinks[key], href)
    assert.ok(href, key)
  }
  for (const section of topic.sections) {
    assert.ok(section.title && section.body, topic.id + '/' + section.id)
    route('preview/spec.html', '/' + path + '/' + section.id)
    for (const row of section.table ?? []) assert.equal(row.length, section.table[0].length)
    if (section.compare) assert.equal(section.compare.length, 2)
    for (const { file } of section.downloads ?? []) {
      assert.equal(embedded.downloads[file], read('dist/' + file), 'Wrong offline asset ' + file)
      assert.ok(files.has('dist/' + file) && isFile('storybook-static/bundle/dist/' + file), file)
    }
    if (section.figure?.startsWith('screen:')) {
      for (const mode of modes) {
        const key = section.figure.slice(7) + '-' + mode
        const resource = read('storybook-static/bundle/design-screens/' + key + '.html')
        assert.ok(screens[key] && resource.includes(screens[key]), key)
        assert.doesNotMatch(resource, /<script\b/i, key)
      }
    }
  }
}
assert.equal(read('storybook-static/bundle/design-screens/screen.css'), embedded.workbench.css)
for (const [key, href] of Object.entries(designLinks)) {
  route('preview/spec.html', '/' + key)
  const query = new URLSearchParams(href)
  const [, type, id] = query.get('path').split('/')
  assert.equal(registry[id]?.type, type, key + ' points to ' + href)
  const part = query.get('kijunPart')
  if (part) {
    const source = index.items.find((item) => item.docsId === id)
    assert.equal(registry[part]?.type, 'story', key)
    assert.ok(source?.storyIds.includes(part), key)
    assert.equal(key, 'components/' + source.name + '/' + part)
  }
  links++
}
for (const file of [...chapters.map((c) => c.file), 'AGENTS.md', 'examples/AGENTS.md']) {
  const source = read(file)
  assert.doesNotMatch(
    source,
    /\]\((?:\.{1,2}\/)*(?:preview|dist)\//,
    file + ' links to generated files missing on GitHub. Link to the public Storybook bundle instead.',
  )
  const md = localGuideLinks(file, source)
  marked.walkTokens(marked.lexer(md), (t) => {
    if (!['link', 'image'].includes(t.type) || t.href.startsWith('https://')) return
    const [path, fragment] = t.href.split('#')
    const target = normalize(join(dirname(file), path))
    assert.ok(isFile(target) && files.has(target), file + ' links to missing file ' + target)
    route(target, fragment)
    links++
  })
  for (const [id] of md.matchAll(
    /\b(?:kijun-[a-z]+|admin|kijun|foundation|flow|compose|integration|review)--[a-z0-9-]+\b/g,
  )) {
    assert.equal(registry[id]?.type, 'story', file + ' references missing Story ID ' + id)
  }
}
for (const file of globSync(['.storybook/generated/*.mdx', 'stories/docs/*.mdx'])) {
  const text = read(file)
  for (const [, link] of text.matchAll(/\]\(([^\s)]+)\)/g)) {
    if (link.startsWith('https://')) continue
    if (link.startsWith('?path=/')) {
      const [, type, id] = decodeURIComponent(link).split('/')
      assert.equal(registry[id]?.type, type, file + ' references ' + link)
    } else {
      assert.ok(link.startsWith('./bundle/'), file + ' links outside bundle ' + link)
      const [path, fragment] = link.slice('./bundle/'.length).split('#')
      assert.ok(isFile('storybook-static/bundle/' + path), path)
      if (/\.(md|tsx?|css)$/.test(path))
        assert.ok(isFile('storybook-static/bundle/' + path + '.html'), 'Missing source view ' + path)
      route(path, fragment)
    }
    links++
  }
}

let swatches = 0
for (const path of globSync([
  'src/**/*.{css,ts,tsx}',
  'stories/**/*.{ts,tsx}',
  'examples/**/*.{css,ts,tsx}',
  '.storybook/*.{css,ts,tsx}',
  '*.md',
  'docs/*.md',
  'dist/kijun.css',
])) {
  const source = read(path)
  for (const [name] of source.matchAll(/--ah-[a-z0-9-]+/g)) {
    // The visual catalog groups entries by prefixes such as --ah-space-.
    if (name.endsWith('-') && path === 'src/guide/Foundations.tsx') continue
    assert.ok(tokens.has(name), path + ' references an unknown token ' + name)
  }
  if (!path.endsWith('.md')) continue
  for (const [, name, light, dark] of source.matchAll(
    /`(--ah-[a-z0-9-]+)`\s*\|\s*(#[a-f0-9]{6})\s*\|\s*(#[a-f0-9]{6})/gi,
  )) {
    const t = tokens.get(name)
    assert.deepEqual(
      [light.toLowerCase(), dark.toLowerCase()],
      [t.light, t.dark],
      path + ' incorrect color pair for ' + name,
    )
    swatches++
  }
}
assert.ok(swatches >= 20, 'Check color tables in the foundations guide')
for (const { fg, bg, light, dark, min } of catalog.contrast) {
  assert.ok(tokens.has(fg) && tokens.has(bg) && light >= min && dark >= min, fg + ' on ' + bg)
}
console.log(
  `Kijun · ${files.size} packaged files · ${links} local links · ${views.length} rendered references · ${swatches} color pairs in documentation · ${index.entries.length} Storybook entries`,
)
