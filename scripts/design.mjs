#!/usr/bin/env node
// Queries use the local index. Only explicit project commands load the adoption tooling.
import { loadIndex, lookupDesign } from './design-data.mjs'

const args = process.argv.slice(2)
const json = args.includes('--json')
const [command, ...words] = args.filter((arg) => arg !== '--json')
const query = words.join(' ').trim()
function print(result) {
  const { name, version, kind, title, purpose } = result
  console.log(result.packageName + ' ' + version + ' · Storybook ' + result.storybook)
  for (const line of result.usage ?? []) console.log(line)
  const row = (item) =>
    console.log([item.kind, item.name, item.title, item.id, item.purpose].filter(Boolean).join('  '))
  for (const item of result.pages ?? []) row({ ...item, kind: item.workspace })
  for (const item of result.matches ?? result.items ?? []) row(item)
  if (result.docsHref) console.log('Storybook  ' + (result.selected?.docsHref ?? result.docsHref))
  if (result.offline) console.log('阅读版  ' + result.offline)
  if (kind) {
    console.log('\n' + title + ' · ' + name + ' · ' + kind + '\n' + result.availability)
    if (result.publicImport) console.log(result.publicImport + "\nimport '@douglas-agent/kijun/kijun.css'")
    console.log(purpose + '\n' + result.guidance + '\n' + result.avoid)
    console.log(
      '结构  ' +
        result.anatomy.join('、') +
        '\n状态  ' +
        result.states.join('、') +
        '\n键盘  ' +
        result.keyboard,
    )
    if (result.composeWith) console.log('组合  ' + result.composeWith.join(', '))
    if (result.props)
      for (const [key, type, detail] of result.props) console.log('  ' + key + ' · ' + type + '  ' + detail)
    if (result.exampleBoundary) console.log(result.exampleBoundary)
    if (result.example && !result.selected?.storyExample) console.log('\n' + result.example)
    for (const p of result.api ?? [])
      console.log(
        '  ' +
          p.name +
          (p.required ? '' : '?') +
          '  ' +
          p.type +
          (p.default ? '  默认 ' + p.default : '') +
          (p.help ? '  ' + p.help : ''),
      )
    console.log('\n页面  ' + result.examplePage + '  ·  规范  ' + result.docsId)
    for (const story of result.stories) console.log('  ' + story.id + '  ' + story.name)
  }
  if (result.entry) {
    console.log(result.entry.title + ' · ' + result.entry.name + '  ' + result.entry.href)
    if (purpose) console.log(purpose)
    if (result.typeImport) console.log(result.typeImport)
    if (result.rendered) console.log('初始页面直接使用的 Kijun 组件  ' + result.rendered.join(' · '))
    for (const r of result.related ?? []) row(r)
  }
  if (result.design) {
    const topic = result.design
    console.log(topic.lead)
    for (const part of topic.sections) {
      console.log('\n' + part.title + '\n' + part.body)
      if (part.figure?.startsWith('kijun-')) console.log('  交互示例  ' + part.figure)
      for (const row of part.table ?? []) console.log('  ' + row.join(' · '))
      if (part.compare) console.log('  推荐  ' + part.compare[0] + '\n  避免  ' + part.compare[1])
      for (const file of part.downloads ?? []) console.log('  ' + file.label + '  dist/' + file.file)
    }
    for (const [key, href] of Object.entries(topic.destinations)) console.log('  ' + key + '  ' + href)
  }
  for (const token of result.tokens ?? [])
    console.log(
      '  ' +
        token.css +
        '  ' +
        token.light +
        (token.dark === token.light ? '' : ' / ' + token.dark) +
        '  ' +
        (token.description || ''),
    )
  if (result.selected)
    console.log(
      '\n' + result.selected.href + '\n' + (result.selected.storyExample ? result.selected.storyExample : ''),
    )
}
try {
  if (command === 'preflight') {
    const { runPreflight } = await import('../dist/project.mjs')
    runPreflight(words, json)
  } else if (command === 'browser') {
    // Never load a consuming application's configuration from check, show, init or MCP.
    const { runBrowser } = await import('./browser/index.mjs')
    await runBrowser(words, json)
  } else if (command === 'skill' || command === 'feedback') {
    const { localCommand } = await import('../dist/integration.mjs')
    const { db } = await loadIndex()
    console.log(JSON.stringify(localCommand(db, command, words), null, 2))
  } else if (command === 'init' || command === 'check') {
    const { runProject } = await import('../dist/project.mjs')
    runProject(command, json ? [...words, '--json'] : words)
  } else {
    const result = lookupDesign(await loadIndex(), command, query)
    if (json) console.log(JSON.stringify(result, null, 2))
    else print(result)
  }
} catch (error) {
  const reason = ['init', 'check', 'browser', 'preflight'].includes(command)
    ? error.message
    : error.code === 'ENOENT'
      ? '索引未生成。请在设计系统仓库运行 npm run build:storybook，或安装包含 dist 的正式包。'
      : error.message
  console.error(json ? JSON.stringify({ error: reason }) : reason)
  process.exitCode = ['init', 'check', 'browser', 'preflight'].includes(command) ? 2 : 1
}
