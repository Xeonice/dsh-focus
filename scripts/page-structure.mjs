// Record only things we can demonstrate from the source tree. Unknown imports,
// conditional route composition and computed styles are left for the browser.
import { posix } from 'node:path'
import { literal, properties, visit } from './ui-source.mjs'
import { contracts, resolvePage } from './browser/contracts.mjs'

const layouts = new Set([
  'AppShell',
  'AccountMenu',
  'SplitView',
  ...Object.values(contracts.contents).filter(Boolean),
])
const split = new Set(['QueuePage', 'RecordBrowser', 'SplitView'])
const hiddenValue = (v) => v === null || [true, 'true', 'hidden'].includes(literal(v))
export function inspectPlacement(program, components, flag, review) {
  const parents = new WeakMap(),
    modules = [],
    sites = [],
    siblings = new Set()
  const grid = new Set()
  let dynamic = false
  visit(program, (node, parent) => {
    if (parent) parents.set(node, parent)
    if (
      ['ImportDeclaration', 'ImportExpression', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(
        node.type,
      ) &&
      node.source
    ) {
      if (node.importKind === 'type' || node.exportKind === 'type') return
      const path = literal(node.source)
      if (typeof path === 'string' && path.startsWith('.')) modules.push(path)
      else if (node.type === 'ImportExpression' || path?.startsWith('@/')) dynamic = true
    }
    if (
      node.type === 'CallExpression' &&
      node.callee?.name === 'require' &&
      typeof literal(node.arguments[0]) === 'string' &&
      literal(node.arguments[0]).startsWith('.')
    )
      modules.push(literal(node.arguments[0]))
  })
  const tag = (node) => components.get(node?.type === 'JSXElement' ? node.openingElement : node)
  function looksHidden({ values, meta }) {
    let result = hiddenValue(values.get('hidden')) || hiddenValue(values.get('aria-hidden'))
    properties(
      values.get('style'),
      (key, value) => {
        if (
          (key === 'display' && literal(value) === 'none') ||
          (key === 'visibility' && literal(value) === 'hidden')
        )
          result = true
      },
      undefined,
      meta.resolve,
    )
    return result
  }
  for (const [node, item] of components) {
    const { key, values, meta, props } = item
    if (!layouts.has(key)) continue
    let child = node.type === 'JSXOpeningElement' ? parents.get(node) : node
    let parent = parents.get(child)
    let hidden = looksHidden(item)
    const owner = parent
    while (parent) {
      if (/Function/.test(parent.type)) break
      if (
        parent.type === 'LogicalExpression' &&
        parent.right === child &&
        parent.operator === '&&' &&
        literal(meta.resolve(parent.left)) === false
      )
        hidden = true
      if (parent.type === 'ConditionalExpression') {
        const value = literal(meta.resolve(parent.test))
        if (typeof value === 'boolean' && child !== (value ? parent.consequent : parent.alternate))
          hidden = true
      }
      const wrapper = tag(parent)
      // Expressions may produce additional columns. Only block a single proven child.
      const onlyChild =
        parent.children?.filter?.((n) =>
          n.type === 'JSXText'
            ? !!n.value.trim()
            : n.type !== 'JSXExpressionContainer' || n.expression.type !== 'JSXEmptyExpression',
        ).length === 1
      if (wrapper) {
        if (looksHidden(wrapper)) hidden = true
        if (key === 'AppShell' && wrapper.key === 'AppShell')
          flag(node, 'app-frame', '嵌套了多个 AppShell。请让页面复用应用根的外框。')
        if (split.has(key) && split.has(wrapper.key)) {
          if (
            key === 'QueuePage' ||
            wrapper.key === 'QueuePage' ||
            (key === 'RecordBrowser' && wrapper.key === 'RecordBrowser')
          )
            flag(
              node,
              'nested-split',
              '请勿把完整分栏再套在另一组分栏内。需要摘要时使用 RecordBrowser，首页使用 QueuePage。',
            )
          else review(node, 'nested-split', { component: key })
        }
        if (
          split.has(key) &&
          wrapper.key === 'Grid' &&
          Number(literal(wrapper.values.get('columns'))) > 1 &&
          onlyChild
        )
          flag(node, 'nested-grid', '外层多列 Grid 只有一个分栏子项，移除重复列或在单独区域中嵌入。')
        if (split.has(key) && wrapper.native && onlyChild) {
          const className = literal(wrapper.values.get('className'))
          if (typeof className === 'string')
            for (const part of className.split(/\s+/)) if (part) grid.add(part)
          properties(
            wrapper.values.get('style'),
            (prop, value) => {
              if (prop === 'gridTemplateColumns' && /var\(--ah-queue-width\)/.test(literal(value)))
                flag(node, 'nested-grid', '完整分栏自带队列列宽，请移除外层重复的 gridTemplateColumns。')
            },
            undefined,
            meta.resolve,
          )
        }
      }
      child = parent
      parent = parents.get(parent)
    }
    if (key === 'AppShell' && ['JSXFragment', 'JSXElement'].includes(owner?.type)) {
      if (siblings.has(owner)) flag(node, 'app-frame', '同一个区域只能挂载一个 AppShell。')
      siblings.add(owner)
    }
    if (hidden) flag(node, 'hidden-layout', key + ' 位于隐藏或永远不会渲染的分支。请使用真实的页面入口。')
    const present = (name) =>
      props.has(name) &&
      ![false, null].includes(literal(values.get(name))) &&
      values.get(name)?.name !== 'undefined'
    if (key === 'AppShell' && props.has('account') && literal(values.get('account')) === false)
      flag(node, 'account-menu', '请使用 account 对象。匿名入口省略 account 并声明能力。')
    sites.push({
      component: key,
      line: node.loc.start.line,
      hidden,
      spread: meta.spread,
      capabilities: Object.fromEntries(
        Object.entries(contracts.capabilities).map(([k, prop]) => [
          k,
          present(k === 'account' ? 'account' : prop),
        ]),
      ),
    })
  }
  return { sites, modules, dynamic, grid: [...grid] }
}

function relativeModule(file, request, files) {
  const key = posix.normalize(posix.join(posix.dirname(file), request.split('?')[0]))
  if (files.has(key)) return key
  const base = key.replace(/\.[cm]?jsx?$/, '')
  for (const ext of ['.tsx', '.ts', '.jsx', '.js', '.mts', '.mjs', '.cts', '.cjs'])
    for (const candidate of [base + ext, base + '/index' + ext]) if (files.has(candidate)) return candidate
}

// A module graph validates where a route can obtain its components. It does
// not prove that the modules rendered, which the public region probes check.
export function pageStructure(sources, pages) {
  const files = new Map(sources.map((row) => [row.file, row]))
  const issues = [],
    targets = []
  const fail = (file, line, rule, message) => issues.push({ file, line: line ?? 1, column: 1, rule, message })
  const css = new Set(sources.flatMap((row) => row.placement?.duplicateGrid ?? []))
  for (const row of sources)
    for (const name of row.placement?.grid ?? [])
      if (css.has(name)) fail(row.file, 1, 'nested-grid', '类名 ' + name + ' 在分栏外重复声明了队列列宽。')
  const graph = (start) => {
    const seen = new Set()
    function follow(key) {
      const row = files.get(key)
      if (!row || seen.has(key)) return
      seen.add(key)
      for (const request of row.placement?.modules ?? []) follow(relativeModule(row.file, request, files))
    }
    if (start) follow(start)
    else for (const key of files.keys()) seen.add(key)
    return Array.from(seen, (key) => files.get(key))
  }
  for (const [id, description] of Object.entries(pages ?? {})) {
    const page = resolvePage(description)
    const place = page.entry ?? 'kijun.json'
    const roots = new Set([page.entry, page.root].filter(Boolean))
    const missing = [...roots].filter((key) => !files.has(key) || files.get(key).kind !== 'source')
    if (missing.length) {
      for (const file of missing)
        fail(file, 1, 'page-entry', '入口必须在受检范围内，不能使用故事或测试文件。')
      continue
    }
    const shellGraph = graph(page.root)
    const contentGraph = graph(page.entry)
    const sites = (group) =>
      group.flatMap((row) =>
        (row.placement?.sites ?? []).filter((x) => !x.hidden).map((x) => ({ ...x, file: row.file })),
      )
    const app = sites(shellGraph).filter((x) => x.component === 'AppShell')
    const audit = (component, group) => {
      if (sites(group).some((s) => s.component === component)) return
      if (group.some((row) => row.placement?.dynamic)) {
        targets.push({ page: id, file: place, line: 1, component, target: 'resolve-layout' })
        return
      }
      fail(
        place,
        1,
        'page-component',
        id +
          ' 的受检入口未使用 ' +
          component +
          '。请查询 kijun show ' +
          component +
          '，跨文件的外框在 root 指定。',
      )
    }
    for (const name of page.required) audit(name, name === 'AppShell' ? shellGraph : contentGraph)
    if (page.frame === 'app') {
      for (const [key, enabled] of Object.entries(page.capabilities)) {
        if (enabled && app.length && !app.some((s) => s.spread || s.capabilities[key])) {
          fail(
            app[0].file,
            app[0].line,
            'page-capability',
            id + ' 声明了 ' + key + '，请通过 AppShell 传入对应数据与操作。',
          )
        }
      }
    } else if (page.capabilities.account) audit('AccountMenu', contentGraph)
    for (const [target, rule] of Object.entries(page.rules))
      targets.push({ page: id, file: place, line: 1, component: rule.component, target })
  }
  return { issues, targets }
}
