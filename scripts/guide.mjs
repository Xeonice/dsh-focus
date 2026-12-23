import { readFile, readdir } from 'node:fs/promises'
import { basename, dirname, join, normalize, posix } from 'node:path'
import { site } from './release-version.mjs'
import { marked } from 'marked'
const read = (file) => readFile(file, 'utf8')
const data = async (file) => JSON.parse(await read(file))
export const routes = {
  'README.md': 'intro',
  'DESIGN.md': 'rules',
  'REVIEW_CHECKLIST.md': 'checklist',
  'CHANGELOG.md': 'history',
}
import labels from '../src/guide/chapters.json' with { type: 'json' }
// GitHub does not contain generated assets. Keep those links public in the
// source Markdown, but resolve them within the same release in both readers.
export function localGuideLinks(file, markdown) {
  const root = posix.relative(posix.dirname(file), '.')
  return markdown.replaceAll('](' + site + '/bundle/', '](' + (root ? root + '/' : ''))
}

export async function handbook() {
  const paths = (await readdir('docs'))
    .filter((f) => /^\d\d-.*\.md$/.test(f))
    .sort()
    .map((f) => 'docs/' + f)
  const files = ['README.md', 'DESIGN.md', ...paths, 'REVIEW_CHECKLIST.md', 'CHANGELOG.md']
  const ids = new Map(files.map((p) => [p, routes[p] || basename(p).slice(0, 2)]))
  const docs = []
  for (const file of files) {
    const id = ids.get(file),
      source = localGuideLinks(file, await read(file))
    const contents = []
    let html = await marked.parse(source, { gfm: true })
    html = html
      .replace(/<h1>(.*?)<\/h1>/, '')
      .replace(/<h2>([\s\S]*?)<\/h2>/g, (_, heading) => {
        const key = 's' + (contents.length + 1)
        contents.push({ key, label: heading.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&') })
        return `<h2 id="${key}">${heading}</h2>`
      })
      .replace(
        /<table>/g,
        '<div class="doc-table" role="region" aria-label="规范对照表" tabindex="0"><table>',
      )
      .replace(/<\/table>/g, '</table></div>')
      .replace(/<a href="([^"]+)"/g, (_, link) => {
        if (link.startsWith('https://')) return `<a href="${link}" target="_blank" rel="noopener noreferrer"`
        const local = normalize(join(dirname(file), link))
        const [path, anchor] = local.split('#')
        let to = '../' + local
        if (ids.has(path)) to = '#/docs/' + ids.get(path)
        else if (path === 'preview/spec.html') to = anchor ? '#' + anchor : '#/design/introduce'
        else if (path === 'preview/index.html') to = 'index.html' + (anchor ? '#' + anchor : '')
        return `<a href="${to}"` + (to.startsWith('#') ? '' : ' target="_blank" rel="noopener"')
      })
    docs.push({ id, file, title: labels[id] || basename(file), html, contents })
  }
  return docs
}
export async function compileGuide({ pkg, css }) {
  const [scenes, docs, book] = await Promise.all([
    data('src/workbench/product/scenes.json'),
    handbook(),
    data('src/guide/design/book.json'),
  ])
  const { screens, rendered } = await renderScenes(scenes)
  // A browser may navigate to sibling file: URLs even on a download link.
  // Include the original bytes so the standalone guide can save its assets offline.
  const downloads = {}
  for (const section of book.flatMap((topic) => topic.sections)) {
    for (const { file } of section.downloads ?? []) {
      if (basename(file) !== file || !/\.(?:json|svg)$/.test(file))
        throw Error('Invalid design asset ' + file)
      downloads[file] = await read(join('dist', file))
    }
  }
  return { version: pkg.version, docs, downloads, workbench: { css, screens, rendered } }
}

import { build } from 'esbuild'
import { mkdtemp, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

// Static reference panes have no scripts, storage access or boot race.
// Render from the same React components with a stable, explicitly illustrative clock.
export async function componentProbe(entry = './src/system/index.tsx') {
  // Only wrap the page's public imports in this disposable snapshot build. The
  // shipped app and library contain neither instrumentation nor a tracking store.
  // Nested primitives internal to a component are deliberately not counted.
  const manifest = await data('component-manifest.json')
  const names = manifest.components.filter(({ kind }) => kind === 'react').map(({ name }) => name)
  const usage = `
      import {createElement} from 'react'
      import * as core from ${JSON.stringify(entry)}
      export * from ${JSON.stringify(entry)}
      export const seen = new Set()
      ${names
        .map(
          (name) => `export const ${name}=props=>{
        seen.add('${name}')
        return createElement(core.${name},props)
      }`,
        )
        .join('\n')}
    `

  return {
    name: 'kijun-page-components',
    setup(ctx) {
      ctx.onResolve({ filter: /^@douglas-agent\/kijun$/ }, () => ({ path: 'kijun', namespace: 'usage' }))
      ctx.onLoad({ filter: /.*/, namespace: 'usage' }, () => ({ contents: usage, resolveDir: process.cwd() }))
    },
  }
}

export async function renderScenes(scenes) {
  const temp = await mkdtemp('node_modules/.kijun-')
  const entry = join(temp, 'snapshot.mjs')
  try {
    await build({
      stdin: {
        contents: `
        import {createElement} from 'react'
        import {renderToStaticMarkup} from 'react-dom/server'
        import {App} from './src/workbench/product/App'
        import {seen} from '@douglas-agent/kijun'
        export function render(hash,mode) {
          const anchor=new Date(2026,11,23,10,42).getTime()
          seen.clear()
          const html=renderToStaticMarkup(createElement(App,{snapshot:{hash,mode,anchor}}))
          return {html, components: [...seen].sort()}
        }
      `,
        resolveDir: process.cwd(),
      },
      plugins: [await componentProbe()],
      bundle: true,
      packages: 'external',
      platform: 'node',
      format: 'esm',
      outfile: entry,
      jsx: 'automatic',
    })
    const { render } = await import(pathToFileURL(entry))
    const screens = {},
      rendered = {}
    for (const scene of [...scenes, { id: 'command', path: 'tasks?palette=1' }])
      for (const mode of ['light', 'dark']) {
        const key = scene.id + '-' + mode
        const { html: str, components } = render('#/' + scene.path, mode)
        if (!components.length || (rendered[scene.id] && rendered[scene.id].join() !== components.join()))
          throw Error('Check component usage in ' + key)
        rendered[scene.id] = components
        if (!str.includes('<main') || str.includes('<script')) throw Error('Bad snapshot ' + key)
        screens[key] = str
      }
    return { screens, rendered }
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}
