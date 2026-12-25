// One public URL for each reference in the Storybook index and in the portable reader.
// Preserve explicit IDs across label changes. Both builds must resolve every registered target.
import { sanitize } from 'storybook/internal/csf'
import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { handbook } from './guide.mjs'

const read = (file) => readFile(file, 'utf8')
const json = async (file) => JSON.parse(await read(file))
const slug = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()
export const docTitle = (p) => '手册/' + (p.id.length === 2 ? p.id + ' ' : '') + p.title
export const designTitle = (p) => '设计规范/' + (p.group === '设计指南' ? '' : p.group + '/') + p.title
const docs = (key) => sanitize(key) + '--使用规范'
const group = (name) => name.split('/').at(-1)

export async function publication(stories) {
  const [{ components, coverage }, scenes, topics, chapters, catalog] = await Promise.all([
    json('component-manifest.json'),
    json('src/workbench/product/scenes.json'),
    json('src/guide/design/book.json'),
    handbook(),
    json('dist/catalog.json'),
  ])
  const routes = []
  const search = []
  const add = (route, id, title, section, text = '', options = {}) => {
    const { canvas, mdx, aliases, parts = [] } = options
    const prefix =
      route.startsWith('design/') || route.startsWith('docs/') ? route.replace('/', '.') + '.' : ''
    routes.push({
      route,
      id,
      title,
      section,
      ...(canvas && { canvas }),
      ...(mdx && { mdx }),
      ...(parts.length && { parts, prefix }),
    })
    search.push({ route, id, title, section, text, ...(aliases?.length && { aliases }) })
  }
  for (const topic of topics) {
    const route = 'design/' + topic.id
    const id = docs(designTitle(topic))
    add(route, id, topic.title, '设计规范 · ' + group(topic.group), topic.lead, {
      mdx: designTitle(topic),
      parts: topic.sections.map((part) => part.id),
    })
    for (const p of topic.sections) {
      search.push({
        id,
        route: route + '/' + p.id,
        title: p.title,
        section: topic.title,
        text: [p.body, ...[p.compare, p.table].flat(2)].join(' '),
      })
    }
  }
  add('components', '组件索引--使用规范', '组件总览', '组件', '组件库 组件索引 目录')
  add('components/coverage', '组件对照--使用规范', 'Ant Design 对照', '组件', '映射 覆盖 迁移 Ant Design', {
    mdx: '组件/Ant Design 对照',
  })
  for (const c of components) {
    const react = c.kind === 'react'
    const recipe = c.category === '高级组合'
    const route = (react ? 'components/' : 'patterns/') + c.name
    const section =
      coverage.rows.find((r) => r.kijun === c.name)?.category ?? (react ? 'Kijun 专用' : c.category)
    const title = c.name + ' ' + c.title
    const variants = stories.filter((s) => s.component === c.name)
    const canvas = react
      ? variants[0]?.id
      : c.kind === 'pattern'
        ? (c.storyId ?? 'flow--' + slug(c.name))
        : undefined
    const key = react ? 'kijun-' + c.name.toLowerCase() : (recipe ? 'recipe-' : 'pattern-') + slug(c.legacyName ?? c.name)
    const mdx = react ? undefined : (recipe ? '高级组合/' : '业务模式/' + section + '/') + title
    add(
      route,
      docs(key),
      title,
      section,
      [
        c.purpose,
        c.guidance,
        c.avoid,
        c.keyboard,
        ...c.states,
        ...c.anatomy,
        ...c.tokens,
        ...(c.props ?? []).flat(),
        ...variants.flatMap((s) => s.fields),
        canvas,
      ].join(' '),
      {
        mdx,
        canvas,
        aliases: [...new Set([c.name, c.title, c.ant, ...(c.aliases ?? [])].filter(Boolean))],
        parts: variants.map((v) => v.id),
      },
    )
    for (const variant of variants) {
      search.push({
        id: variant.id,
        route: route + '/' + variant.id,
        title: c.name + ' / ' + variant.label,
        section: '组件示例',
        text: variant.id.endsWith('--default') ? 'Default' : '',
      })
    }
  }
  for (const scene of scenes) {
    const context = scene.admin ? '管理后台' : '工作台'
    const title = scene.id === 'home' ? '工作台首页' : scene.id === 'admin' ? '后台首页' : scene.label
    const canvas = (scene.admin ? 'admin' : 'kijun') + '--' + scene.id
    add(
      'pages/' + scene.id,
      'page-' + scene.id + '--使用规范',
      title,
      context,
      [scene.help, scene.label, scene.path, canvas].join(' '),
      {
        canvas,
        mdx: '页面/页面说明/' + context + '/' + title,
      },
    )
  }
  for (const chapter of chapters) {
    const title = docTitle(chapter),
      id = docs(title),
      route = 'docs/' + chapter.id
    add(
      route,
      id,
      chapter.title,
      '手册',
      chapter.file + ' ' + chapter.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '),
      {
        mdx: title,
        parts: chapter.contents.map((s) => s.key),
        canvas: chapter.id === 'checklist' ? 'review--review' : undefined,
        aliases: chapter.id === '11' ? ['Util', 'GetProps', 'GetProp', 'GetRef', '类型工具'] : [],
      },
    )
    for (const s of chapter.contents)
      search.push({
        id,
        route: route + '/' + s.key,
        title: s.label,
        section: chapter.title,
        text: chapter.title,
      })
  }
  for (const [route, title] of Object.entries({
    colors: '色彩与主题',
    typography: '排版与图标',
    layout: '布局与动效',
    tokens: '设计令牌',
  })) {
    add(route, 'foundation--' + route, title, '设计基础', route, {
      parts: route === 'tokens' ? catalog.tokens.map((t) => t.name) : [],
    })
  }
  for (const t of catalog.tokens)
    search.push({
      id: 'foundation--tokens',
      route: 'tokens/' + t.name,
      title: t.name,
      section: '设计令牌',
      text: [t.description, t.light, t.dark, t.id].join(' '),
    })
  // Hand-written developer Docs are native-only. Embed their best matching handbook
  // section in the portable index, without making them separate search results offline.
  const supplemental = {
    GettingStarted: 'docs/08',
    Projects: 'pages/home',
    Start: 'docs/intro',
    Agent: 'docs/10',
  }
  const extra = []
  for (const file of await readdir('stories/docs')) {
    if (!file.endsWith('.mdx') || file === 'Components.mdx') continue
    const text = await read('stories/docs/' + file)
    const title = text.match(/<Meta title="([^"]+)"/)?.[1]
    assert.ok(title, file)
    const name = text.match(/<Meta [^>]*?id="([^"]+)"/)?.[1] ?? title
    const route = supplemental[file.slice(0, -4)]
    assert.ok(
      routes.some((r) => r.route === route),
      'Provide a reading target for ' + file,
    )
    extra.push({ id: docs(name), route, title: group(title), section: '研发指南', text })
  }
  for (const key of ['route', 'id'])
    assert.equal(new Set(routes.map((r) => r[key])).size, routes.length, 'Duplicate reference ' + key)
  return { routes, search, extra, chapters }
}
