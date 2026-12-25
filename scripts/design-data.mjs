// Shared local data source for the CLI and the stdio MCP server.
// All input comes from the same installed package. No user-provided paths.
import { readFile } from 'node:fs/promises'
const lower = (value) => String(value).toLocaleLowerCase('en-US')
const read = async (name) =>
  JSON.parse(await readFile(new URL('../dist/' + name + '.json', import.meta.url), 'utf8'))
const usage = [
  'kijun preflight ui --layout standalone|queue|shell [--project] [--config kijun.browser.mjs] [--json]    规划或静态预检视觉、基础交互及验收配置',
  'kijun browser [--init] [--engine chromium|firefox|webkit|all] [--record] [--json]    本地构建的双主题、交互与 Storybook 验收',
  'kijun skill [--dry-run]    安装当前包的项目级 Kijun Design Skill，保留已有修改',
  'kijun feedback <Story ID 或规范路径>    输出反馈 JSON 草稿到标准输出',
  'kijun feedback --check <反馈文件>    仅在本地核对格式、引用和版本',
  'kijun init [src …] [--dry-run] [--json]    为当前应用合并 AGENTS.md 并创建 kijun.json',
  'kijun check [src …] [--json]    核对范围、版本、控件、主题和令牌，违规退出 1，配置错误退出 2',
  'kijun find <关键词> [--json]     页面、组件、模式、故事和文档',
  'kijun show <名称、Story ID 或规范链接> [--json]    使用约束、API、令牌、故事与设计规范',
  'kijun token <用途或变量名> [--json]      浅深映射与 CSS',
  'kijun list [--json]     当前版本的页面与组件',
]
export async function loadIndex() {
  const [db, catalog] = await Promise.all([read('agent-index'), read('catalog')])
  if (db.version !== catalog.version)
    throw new Error('索引与令牌版本不一致，请重新构建或安装同一版本的组件包。')
  return { db, catalog }
}
export function lookupDesign({ db, catalog }, command, query = '') {
  let key = lower(query)

  const lookup = new Map(db.entries.map((row) => [row.id, row]))
  const guide = new Map(db.design.map((topic) => [topic.docsId, topic]))
  const tokenMap = new Map(catalog.tokens.map((t) => [t.name, t]))
  const summary = {
    packageName: db.name,
    version: db.version,
    storybook: db.storybook,
    stylesheet: db.stylesheet,
  }
  const list = db.items.map(({ name, title, kind, purpose, storyIds, docsId }) => ({
    kind,
    name,
    title,
    purpose,
    id: storyIds[0] || docsId,
  }))
  if (command === 'list') return { ...summary, pages: db.pages, items: list }
  if (!command || command === '--help' || command === 'help' || command === '-h') return { ...summary, usage }
  if (!query) throw Error('请输入查询条件。使用 kijun --help 查看示例。')
  if (command === 'token') {
    const exact = tokenMap.get(key) || tokenMap.get('--ah-' + key)
    const tokens = (
      exact
        ? [exact]
        : catalog.tokens.filter((t) => [t.name, t.id, t.description].some((v) => lower(v).includes(key)))
    ).map((t) => ({ ...t, css: 'var(' + t.name + ')' }))
    if (!tokens.length) throw Error('没有匹配的设计令牌。请查用途或名称，例如 queue-selected。')
    return { ...summary, tokens }
  }
  const utilities = db.coverage.rows.find((row) => row.status === 'types')
  const typeEntry = db.entries.find((e) => e.id.startsWith('手册-11-'))
  const typeNames = utilities?.kijun.split(' / ') ?? []
  const typeSummary = {
    kind: 'types',
    name: 'Util',
    title: '类型工具',
    purpose: typeNames.join('、') + ' 仅使用 import type。',
    id: typeEntry?.id,
  }
  if (command === 'find') {
    const choices = [
      ...list,
      typeSummary,
      ...db.pages.map((p) => ({
        kind: 'page',
        name: p.name,
        id: p.id,
        title: p.workspace,
        purpose: p.purpose,
      })),
      ...db.entries
        .filter((e) => !db.pages.some((p) => p.id === e.id))
        .map((e) => {
          const topic = guide.get(e.id)
          return topic
            ? { kind: 'docs', name: topic.path, title: e.title, id: e.id, purpose: topic.lead }
            : { kind: e.type, name: e.name, title: e.title, id: e.id }
        }),
    ]
    const chunks = key.split(/\s+/)
    const matches = choices.filter((item) => {
      const rule = db.items.find((c) => c.name === item.name)
      const words = [
        item.name,
        item.title,
        item.id,
        item.purpose,
        ...(guide
          .get(item.id)
          ?.sections.flatMap((section) => [section.title, section.body, section.table, section.compare]) ??
          []),
        ...(rule?.states ?? []),
        ...(rule?.aliases ?? []),
        ...(rule?.api ?? []).flatMap((prop) => [prop.name, prop.help]),
        ...(rule?.tokens ?? []),
      ]
      return chunks.every((word) => lower(words.join(' ')).includes(word))
    })
    if (!matches.length)
      throw Error('没有匹配的界面或组件。可用空格拆开关键词，如 任务 队列，也可按导出名或 Story ID 查询。')
    return { ...summary, matches }
  }
  if (command !== 'show') throw Error('不支持该命令。请使用 find、show、token 或 list。')
  if (['util', '类型工具', ...typeNames].some((n) => lower(n) === key)) {
    return {
      ...summary,
      entry: typeEntry,
      purpose: typeSummary.purpose,
      typeOnly: true,
      typeImport: 'import type { ' + typeNames.join(', ') + " } from '@douglas-agent/kijun'",
      names: typeNames,
    }
  }
  // Resolve copied manager and reader URLs solely against the installed index.
  // Keep arbitrary query parameters, control values and drafts out of the result.
  let input
  try {
    input = new URL(query, 'https://kijun.invalid/')
  } catch {
    throw Error('无法识别该链接，请用规范路径或 Story ID 查询。')
  }
  // v2 bookmarks and bare Story IDs map to the installed Kijun index only.
  const canonical = (value) =>
    value
      .replace(/^patterns\/(appshell|querytable)$/i, 'patterns/$1example')
      .replace(/(^|\/)dsh--/gi, '$1kijun--')
      .replace(/(^|\/)focus-(?=[a-z0-9]+--)/gi, '$1kijun-')
      .replace(/(^|\/)kijun-dshmark--/gi, '$1kijun-kijunmark--')
      .replace(/(^|\/)dshmark(?=\/|$)/gi, '$1kijunmark')
  key = canonical(key)
  const path = input.hash.startsWith('#/') ? canonical(lower(input.hash.slice(2))) : key
  const target = input.searchParams.get('path')?.match(/^\/(?:docs|story)\/([^/]+)$/)
  if (target) key = canonical(lower(target[1]))
  const section = canonical(input.searchParams.get('kijunPart') ?? input.searchParams.get('focusPart') ?? '')
  const references = db.references ?? []
  // Bare component names (Layout, Typography) can differ from foundation paths only by case.
  const named = db.items.some((c) => c.name === query || c.ant === query)
  const exact = references.find((row) => (!named && lower(row.route) === path) || row.id === key)
  const reference =
    exact ??
    references.find(
      (row) =>
        path.startsWith(lower(row.route) + '/') &&
        row.parts?.some((part) => lower(row.route + '/' + part) === path),
    )
  const part = reference?.parts?.find(
    (part) => lower(reference.route + '/' + part) === path || (target && reference.prefix + part === section),
  )
  if (reference) key = part && reference.route.startsWith('components/') ? part : reference.id
  const entry = lookup.get(key)
  const addresses = (row, selection) => ({
    docsHref:
      lookup.get(row.id).href + (selection ? '&kijunPart=' + encodeURIComponent(row.prefix + selection) : ''),
    offline: row.offline + (selection ? '/' + selection : ''),
  })
  const links = reference ? addresses(reference, part) : {}
  const item = db.items.find(
    (c) =>
      [c.id, c.name, c.title, ...(c.ant ? [c.ant] : [])].some((s) => lower(s) === key) ||
      c.storyIds.includes(key) ||
      c.docsId === (reference?.id ?? key),
  )
  const page = db.pages.find(
    (p) => lower(p.name) === key || p.id === key || p.docsId === (reference?.id ?? key),
  )
  if (item) {
    const { tokens, storyIds, ...rule } = item
    const story = entry?.type === 'story' ? entry : null
    return {
      ...summary,
      ...rule,
      availability: db.definition[item.kind],
      docsHref: lookup.get(item.docsId).href,
      ...(story && item.kind === 'react' ? { offline: item.offline + '/' + story.id } : {}),
      stories: storyIds.map((id) => {
        const { name, href } = lookup.get(id)
        return { id, name, href }
      }),
      tokens: tokens.map((name) => {
        const { light, dark } = tokenMap.get(name)
        return { css: 'var(' + name + ')', light, dark }
      }),
      ...(story
        ? {
            selected:
              item.kind === 'react'
                ? {
                    ...story,
                    ...addresses(
                      references.find((r) => r.id === item.docsId),
                      story.id,
                    ),
                  }
                : story,
          }
        : {}),
      ...(item.kind === 'react'
        ? {
            exampleBoundary:
              '通过具体 Story ID 查 selected.storyExample。示例只使用公开组件和模拟数据。图标通过 Icon 使用。完整签名以安装包的类型声明为准。',
          }
        : {}),
    }
  }
  if (page)
    return {
      ...summary,
      ...page,
      entry: lookup.get(page.id),
      related: page.related.map((id) => list.find((r) => r.name === id)),
    }
  const topic = guide.get(reference?.id ?? key) ?? db.design.find((t) => t.path === key)
  if (topic) return { ...summary, ...links, entry: lookup.get(topic.docsId), design: topic }
  if (entry) return { ...summary, ...links, entry }
  throw Error('找不到该名称或 Story ID。请先用 find 检索。')
}
