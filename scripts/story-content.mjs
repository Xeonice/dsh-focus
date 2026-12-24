// Compile the same Chinese Markdown into native Storybook MDX and the offline handbook.
import { mkdir, readFile, writeFile, readdir, unlink, cp, rm } from 'node:fs/promises'
import { basename, dirname, join, relative } from 'node:path'
import { examples } from './examples.mjs'
import { skillFiles } from './skill-files.mjs'
import { syntaxParts } from '../src/guide/syntax.ts'
const target = '.storybook/generated'
const files = target + '/files'
await rm(files, { recursive: true, force: true })
await mkdir(files, { recursive: true })
await cp('src/guide/navigation.css', join(files, 'navigation.css'))
for (const item of await readdir(target)) if (item.endsWith('.mdx')) await unlink(join(target, item))
const read = (path) => readFile(path, 'utf8')
const json = async (path) => JSON.parse(await read(path))
const { components } = await json('component-manifest.json')
await examples(components)
const routes = await json(join(target, 'routes.json'))
const pages = await json(join(target, 'handbook.json'))
const design = await json('src/guide/design/book.json')
const refs = new Map(routes.map((r) => [r.route, r]))
const slug = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
const path = (kind, id) => '?path=/' + kind + '/' + id
const story = (id) => path('story', id)
const recipeDocs = (name) => refs.get('patterns/' + name).id

// Native Docs and portable HTML mount the same views. Keep the historical
// Story IDs for live interaction, and expose a dedicated Docs ID for the guide.
for (const { route, mdx, id } of routes.filter((r) => r.mdx)) {
  const key = id.split('--')[0]
  const source = [
    "import { Meta } from '@storybook/addon-docs/blocks'",
    "import { Reading } from '../Reading'",
    '',
    '<Meta title="' + mdx + '" id="' + key + '" />',
    '',
    '<Reading route="' + route + '" />',
    '',
  ].join('\n')
  await writeFile(join(target, route.replace('/', '-') + '.mdx'), source)
}
const designLinks = Object.fromEntries(
  routes.map(({ route, id, canvas }) => {
    const live = route.startsWith('pages/')
    return [route, live ? story(canvas) : path(id.endsWith('--使用规范') ? 'docs' : 'story', id)]
  }),
)
// A guide example links to the exact CSF variant that renders it.
for (const { route, id, parts = [] } of routes) {
  if (!route.startsWith('components/')) continue
  for (const part of parts)
    designLinks[route + '/' + part] = path('docs', id) + '&kijunPart=' + encodeURIComponent(part)
}
await writeFile(join(target, 'design-links.json'), JSON.stringify(designLinks, null, 2) + '\n')

// Export the already rendered, fixed-clock snapshots with one shared stylesheet.
// Never embed a live workspace with its own persistent state inside a read-only guide.
const { workbench } = JSON.parse(
  (await read('preview/spec.html')).match(
    /<script type="application\/json" id="catalog">([\s\S]*?)<\/script>/,
  )[1],
)
await writeFile(join(target, 'page-usage.json'), JSON.stringify(workbench.rendered, null, 2) + '\n')
const screenDir = join(files, 'design-screens')
await mkdir(screenDir, { recursive: true })
await writeFile(join(screenDir, 'screen.css'), workbench.css)
for (const [key, html] of Object.entries(workbench.screens)) {
  const mode = key.endsWith('-dark') ? 'dark' : 'light'
  await writeFile(
    join(screenDir, key + '.html'),
    '<!doctype html><html lang="zh-CN" data-kijun data-theme="' +
      mode +
      '"><head><meta charset="utf-8"><title>Kijun · ' +
      key +
      '</title><link rel="stylesheet" href="./screen.css"></head><body><div id="root">' +
      html +
      '</div></body></html>',
  )
}
async function mdx(id, title, source) {
  const content =
    "import { Meta } from '@storybook/addon-docs/blocks'\n\n<Meta title=\"" +
    title +
    '" />\n\n' +
    source
      .trim()
      .replace(
        /`((?:kijun|admin|integration|flow|compose|kijun-[a-z]+|foundation|review)--[a-z0-9-]+)`/g,
        (_, id) => '[`' + id + '`](' + story(id) + ')',
      ) +
    '\n'
  await writeFile(join(target, id + '.mdx'), content)
}
for (const [kind, title, intro] of [
  ['pattern', '操作指南', '每个模式由多个组件与实际业务规则组成。点击故事检查处理范围、证据及下一步。'],
  [
    'contract',
    '扩展约定',
    '以下四项是扩展规则。消费项目需要按自身接口和权限实现与测试，当前包未导出同名组件。',
  ],
]) {
  const alternatives = {
    'flow--own-change': '申请人尝试发布',
    'flow--stale-change': '基线已过期',
    'flow--read-only': '观察者身份',
    'flow--refuse-request': '拒绝请求与回执',
  }
  const sections = components
    .filter((c) => c.kind === kind)
    .map((item) => {
      const words = [
        '## ' + item.title + ' · ' + item.name,
        item.purpose,
        '**结构**　' + item.anatomy.join('、'),
        '**状态**　' + item.states.join('、'),
        '**用法**　' + item.guidance,
        '**避免**　' + item.avoid,
        '**键盘与读屏**　' + item.keyboard,
        '**可组合组件**　' +
          item.composeWith
            .map(
              (name) => '[' + name + '](' + path('docs', 'kijun-' + name.toLowerCase() + '--使用规范') + ')',
            )
            .join(' · '),
      ]
      if (item.category === '高级组合')
        words.push('[交互示例与完整 TSX](' + path('docs', recipeDocs(item.name)) + ')')
      if (kind === 'pattern')
        words.push('[查看' + item.title + '故事](' + story(item.storyId ?? 'flow--' + slug(item.name)) + ')')
      if (item.additionalStories)
        words.push(
          '**边界验证**　' +
            item.additionalStories
              .map((id) => '[' + (alternatives[id] || id) + '](' + story(id) + ')')
              .join(' · '),
        )
      return words.join('\n\n')
    })
  await mdx(kind, '业务模式/' + title, ['# ' + title, intro, ...sections].join('\n\n'))
}
for (const entry of [
  'preview',
  'dist',
  'tokens',
  'examples',
  'docs',
  'src/system/status.ts',
  ...skillFiles.map((file) => 'skills/kijun-design/' + file),
  'component-manifest.json',
  'AGENTS.md',
  'README.md',
  'CHANGELOG.md',
  'REVIEW_CHECKLIST.md',
  'DESIGN.md',
]) {
  await cp(entry, join(files, entry), { recursive: true, force: true })
}
console.log(
  'Storybook · compiled ' +
    design.length +
    ' design topics, ' +
    pages.length +
    ' chapters and two pattern guides',
)

// Static file hosts disagree on the MIME/charset of .md, .tsx and declarations.
// Offer readable UTF-8 pages without changing the original files or download paths.
const readable = new Set(['dist/index.d.ts', 'dist/mark.d.ts'])
for (const page of pages) {
  for (const [, path] of page.html.matchAll(/href="\.\.\/([^"#]+\.(?:md|tsx?|css))"/g)) readable.add(path)
}
const chapters = (await readdir(target)).filter((p) => p.endsWith('.mdx')).map((p) => join(target, p))
const authored = (await readdir('stories/docs'))
  .filter((p) => p.endsWith('.mdx'))
  .map((p) => join('stories/docs', p))
for (const file of [...chapters, ...authored]) {
  for (const [, path] of (await read(file)).matchAll(/\]\(\.\/bundle\/([^\s#)]+\.(?:md|tsx?|css))\)/g)) {
    readable.add(path)
  }
}
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const syntaxCSS = await read('src/guide/syntax.css')
function sourceHTML(source, language, declarations) {
  // Keep each line independently addressable even inside a multiline string or comment.
  const lines = ['']
  for (const { text, tone } of syntaxParts(source, language)) {
    text.split('\n').forEach((part, i) => {
      if (i) lines.push('')
      if (part)
        lines[lines.length - 1] += tone ? `<span data-syntax="${tone}">${escape(part)}</span>` : escape(part)
    })
  }
  if (declarations)
    source.split('\n').forEach((line, i) => {
      const anchor = /^export type (\w+Props)\b/.exec(line)?.[1]
      if (anchor) lines[i] = `<span id="${anchor}">${lines[i]}</span>`
    })
  return lines.join('\n')
}
for (const path of readable) {
  const filename = join(files, path)
  const sheet = relative(dirname(filename), join(files, 'dist', 'kijun.css'))
  // The package entry is a barrel. Follow its public module exports for one searchable type reference.
  const raw = await read(filename)
  const declarations =
    path === 'dist/index.d.ts'
      ? await Promise.all(
          [...raw.matchAll(/from ['"]\.\/([\w-]+)\.js['"]/g)].map(
            async ([, name]) =>
              '\n// ' + name + '.d.ts\n' + (await read(join(dirname(filename), name + '.d.ts'))),
          ),
        )
      : []
  const language = path.split('.').at(-1)
  const code = sourceHTML([raw, ...declarations].join('\n'), language, path.endsWith('.d.ts'))
  const markup = `<!doctype html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(path)} · Kijun</title>
<link rel="stylesheet" href="${escape(sheet)}">
<script>if(new URLSearchParams(location.search).get("theme")==="dark")document.documentElement.dataset.theme="dark"</script>
<style>
*{box-sizing:border-box}
body{margin:0;background:var(--ah-bg-canvas);color:var(--ah-text-primary);font:var(--ah-type-body)/var(--ah-line-body) var(--ah-font-sans)}
main{max-width:1040px;margin:auto;padding:clamp(14px,4vw,52px)}
header{display:flex;align-items:center;justify-content:space-between;gap:var(--ah-space-12);flex-wrap:wrap;margin-bottom:var(--ah-space-24)}
p{margin:0;color:var(--ah-text-secondary)}
h1{font-size:var(--ah-type-section);overflow-wrap:anywhere;margin:0}
a{color:var(--ah-accent-fg);padding-block:var(--ah-space-8);text-underline-offset:3px}
a:focus-visible{outline:2px solid var(--ah-focus-ring);outline-offset:2px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;tab-size:2;padding:clamp(16px,3vw,36px);background:var(--ah-panel-bg);box-shadow:var(--ah-panel-shadow);border-radius:var(--ah-panel-radius);font:var(--ah-type-body)/1.8 var(--ah-font-mono)}
${syntaxCSS}
pre span:target{background:var(--ah-bg-tint);color:var(--ah-accent-fg);outline:2px solid var(--ah-bg-tint);scroll-margin-top:32px}
</style>
</head>
<body><main><header><div><p>Kijun</p><h1>${escape(path)}</h1></div><a href="./${escape(basename(path))}" download>下载原文件</a></header>
<pre><code class="g-syntax" data-language="${escape(language)}">${code}</code></pre></main></body></html>`
  await writeFile(filename + '.html', markup)
  // The same declaration page can be opened from disk or from the static site.
  if (path.endsWith('.d.ts')) await writeFile(path + '.html', markup)
}

// Both search surfaces consume the same ordered records and aliases.
const search = await json(join(target, 'search.json'))
const extra = await json(join(target, 'extra.json'))
await cp('.storybook/bookmarks.js', join(files, 'bookmarks.js'))
await writeFile(join(files, 'kijun-search.json'), JSON.stringify([...search, ...extra]))
