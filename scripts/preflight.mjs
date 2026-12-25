import {
  aliases,
  contracts,
  isExplicit,
  migration,
  registeredPage,
  resolvePage,
  selectorsFor,
  queueRows,
  withPage,
} from './browser/contracts.mjs'
import { readFileSync } from 'node:fs'
import { configIssues, legacyNotice, local, migrationWarnings, shellSelectors } from './browser/config.mjs'
import { emptyHandler, literal, staticConfig, visit } from './ui-source.mjs'

const usage =
  'kijun preflight ui (--layout standalone|queue|shell 或 --frame app|hosted|standalone --content ' +
  Object.keys(contracts.contents).join('|') +
  ' 或 --page id) [--project] [--config kijun.browser.mjs] [--json]'
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const layouts = ['standalone', 'queue', 'shell']

export function uiPlan(layout) {
  const legacy = typeof layout === 'string'
  if (legacy && !layouts.includes(layout)) throw Error(usage)
  const page = resolvePage(layout)
  const shell = page.frame === 'app',
    queue = page.content === 'queue'
  const args = legacy
    ? '--layout ' + layout
    : page.id
      ? '--page ' + page.id
      : '--frame ' + page.frame + ' --content ' + page.content
  const starters = [...new Set(Object.values(page.rules).flatMap((rule) => rule.stories))]
  return {
    version,
    profile: 'page',
    scope: 'ui',
    layout: legacy ? layout : page.frame + '/' + page.content,
    page,
    sizes: contracts.sizes,
    examples: starters.map((id) => ({
      id,
      query: 'npx --no-install kijun show ' + id + ' --json',
      source: 'selected.storyExample',
    })),
    ...(shell ? { shell: selectorsFor(page), ...(queue ? { queue: { rows: queueRows } } : {}) } : {}),
    executed: false,
    references: [
      ...starters,
      'design/colors',
      'design/layout',
      'kijun-theme--pair',
      'kijun-button--hierarchy',
      'kijun-iconbutton--toggle',
      'kijun-field--invalid',
      'kijun-dialog--busy',
      ...(queue ? ['kijun-queue--keyboard', 'kijun-splitview--read-only'] : []),
      ...(shell ? ['kijun-drawer--navigation'] : []),
    ],
    selectors: [
      'ready',
      ...(queue && !shell ? ['queue.rows'] : []),
      ...(legacy && shell ? shellSelectors.map((key) => 'shell.' + key) : []),
    ],
    visual: [
      '同一内容在浅色和深色下检查画布、正文、边界、选中和焦点。使用同版令牌控制字号、间距、圆角、阴影和层级。',
      '在 320、390、1024、1440px 检查长文本、缩放、横向溢出、对比度和点击目标。',
      ...(queue
        ? [
            '在 950 / 951px 检查分栏切换、长名称与短标签排版。Tab 进入详情后用 PageDown 读到日志末行，返回队列仍能看到焦点和搜索。',
          ]
        : []),
      ...(shell ? ['核对导航轨、顶栏与工具区。窄屏抽屉使用不透明表面。'] : []),
      ...Object.values(page.rules).map((rule) => rule.expect),
    ],
    interaction: [
      '按 Tab 与 Shift+Tab 核对顺序和可见焦点。检查图标按钮的名称、表单标签以及错误提示关联。',
      '用键盘验证启用、禁用和加载态。弹层打开时焦点进入。聚焦控件失效时回到标题，按配置检查 Esc、蒙层和关闭后的焦点。',
      ...(queue ? ['用方向键切换队列行，分别确认悬停、选中与键盘焦点。'] : []),
      ...(shell ? ['展开导航与菜单，核对可访问名称。在窄屏打开抽屉，检查焦点返回与跨断点关闭。'] : []),
    ],
    next: [
      'kijun preflight ui ' + args + ' --project' + (page.id ? '' : ' --config kijun.browser.mjs'),
      'kijun browser' + (page.id ? ' --page ' + page.id : '') + ' --engine all --record',
    ],
  }
}

const isFunction = (node) =>
  ['FunctionExpression', 'ArrowFunctionExpression', 'FunctionDeclaration'].includes(node?.type)

// Read only local declaration syntax. Never import dependencies or evaluate a call,
// including the Object.keys shorthand used to declare Storybook fixtures.
export function checkUIConfig(source, layout, registered) {
  const { config, fields, resolve } = staticConfig(source)
  const locations = new Map(config)
  const declarations = Object.create(null)
  const issues = []
  const flag = (path, message, node = locations.get(path)) =>
    issues.push({ path, line: node?.loc?.start.line, message })
  function data(node, path, parents = new Set()) {
    const value = resolve(node)
    const unknown = () => {
      throw Error('无法静态确认 ' + path + '。请使用文件内常量，或在审查后运行 kijun browser。')
    }
    if (value?.type === 'ArrayExpression') {
      if (parents.has(value)) unknown()
      const next = new Set(parents).add(value)
      return value.elements.flatMap((item) => {
        if (item?.type !== 'SpreadElement') return [data(item, path, next)]
        const spread = data(item.argument, path, next)
        if (!Array.isArray(spread)) unknown()
        return spread
      })
    }
    if (
      value?.type === 'CallExpression' &&
      value.callee.type === 'MemberExpression' &&
      value.callee.object.name === 'Object' &&
      !value.callee.computed &&
      value.callee.property.name === 'keys' &&
      value.arguments.length === 1
    )
      return [...fields(value.arguments[0], path).keys()]
    const text = literal(value)
    if (text !== undefined || !value || (value.type === 'Identifier' && value.name === 'undefined'))
      return text
    unknown()
  }
  function callback(node, path) {
    if (!isFunction(node)) return undefined
    const param = node.params[0]
    if (emptyHandler(node)) flag(path, '不能使用空函数', node)
    else if (path !== 'setTheme' && param?.type === 'ObjectPattern') {
      const check = param.properties.find(
        (p) => p.type !== 'RestElement' && !p.computed && (p.key.name ?? literal(p.key)) === 'check',
      )
      if (!check && !param.properties.some((p) => p.computed || p.type === 'RestElement'))
        flag(path, '解构参数缺少 check，运行时每个场景和已配置的 checkStory 都需执行断言', node)
      if (check?.value.type === 'Identifier') {
        // Allow forwarding check to another helper. Only reject unused
        // destructuring and direct literal assertions that cannot observe UI.
        let used = false
        visit(node.body, (part, parent) => {
          if (part.type !== 'Identifier' || part.name !== check.value.name) return
          if (
            parent?.type === 'CallExpression' &&
            parent.callee === part &&
            (!parent.arguments.length || literal(parent.arguments[0]) !== undefined)
          )
            return
          used = true
        })
        if (!used) flag(path, '请用 check 断言实际界面结果，不能省略或只传常量', node)
      }
    }
    return node
  }
  for (const [key, node] of config) {
    if (['queue', 'shell', 'scenarios', 'capabilities'].includes(key)) {
      const obj = (declarations[key] = Object.create(null))
      for (const [id, item] of fields(node, key)) {
        const path = key + '.' + id
        locations.set(path, item)
        obj[id] = key === 'scenarios' ? callback(item, path) : data(item, path)
      }
    } else if (['checkStory', 'setTheme'].includes(key)) declarations[key] = callback(node, key)
    else declarations[key] = data(node, key)
  }
  let settings = declarations
  if (registered)
    try {
      settings = withPage(declarations, registered)
    } catch (error) {
      flag('page', error.message)
    }
  const explicit = isExplicit(settings)
  if (explicit) {
    const expected = typeof layout === 'string' ? aliases[layout] : layout
    // Legacy standalone described only the outer frame. A more specific
    // single-page registration should strengthen, never replace, its checks.
    if (expected)
      for (const name of layout === 'standalone' ? ['frame'] : ['frame', 'content'])
        if (settings[name] !== expected[name]) flag(name, '声明与预检参数不一致')
  } else {
    if (layout && typeof layout !== 'string')
      flag('frame', '请在 kijun.json 的 pages 或浏览器配置中声明 frame 和 content')
    if (layout === 'shell' && !config.has('shell')) flag('shell', '完整首页需声明 shell 选择器')
    if (layout !== 'shell' && config.has('shell')) flag('shell', '完整首页请用 --layout shell')
    if (layout === 'queue' && !config.has('queue')) flag('queue.rows', '队列布局需声明行选择器')
    if (layout === 'standalone' && config.has('queue')) flag('queue', '队列请用 --layout queue 或 shell')
  }
  for (const { path, message } of configIssues(settings, isFunction)) flag(path, message)
  return {
    issues,
    warnings: migrationWarnings(settings),
    ...(explicit && !issues.length ? { page: resolvePage(registered ?? settings) } : {}),
  }
}

export function preflight(args, json, checkProject) {
  const print = (obj, message) => console.log(json ? JSON.stringify(obj, null, 2) : message)
  if (args.length === 1 && args[0] === '--help')
    return print(
      { version, usage },
      usage + '\n默认只生成计划。--project 检查项目源码，--config 静态核对声明，两者都不执行项目代码。',
    )
  const [profile, ...words] = args
  if (!['ui', 'approval'].includes(profile)) throw Error(usage)
  const opts = new Map()
  for (let i = 0; i < words.length; i++) {
    const key = words[i]
    if (
      !['--layout', '--project', '--config', '--frame', '--content', '--page'].includes(key) ||
      opts.has(key)
    )
      throw Error(usage)
    if (key === '--project') opts.set(key, true)
    else {
      const value = words[++i]
      if (!value || value.startsWith('-')) throw Error(usage)
      opts.set(key, value)
    }
  }
  const explicit = opts.has('--frame') || opts.has('--content')
  if (Number(explicit) + Number(opts.has('--layout')) + Number(opts.has('--page')) > 1) throw Error(usage)
  const registered =
    opts.has('--page') || opts.has('--project') || opts.has('--config')
      ? registeredPage(opts.get('--page'), opts.get('--config'))
      : undefined
  const requested = explicit
    ? { frame: opts.get('--frame'), content: opts.get('--content') }
    : opts.get('--layout')
  if (requested && registered) {
    const prior = resolvePage(requested)
    if (
      prior.frame !== registered.frame ||
      (requested !== 'standalone' && prior.content !== registered.content)
    )
      throw Error('预检参数与已登记的 pages.' + registered.id + ' 不一致')
  }
  const layout = registered ?? requested
  if (!layout) throw Error(usage)
  const file = opts.get('--config') ?? (opts.has('--project') ? registered?.config : undefined)
  let plan = uiPlan(layout)
  const title = 'Kijun ' + version + ' · 通用 UI · ' + plan.layout
  const notice = '未执行项目代码或浏览器。构建后请运行 kijun browser。'
  const warnings = profile === 'approval' ? [legacyNotice] : []
  if (!file && !opts.has('--project'))
    return print(
      { ...plan, mode: 'plan', warnings },
      [
        title,
        ...warnings,
        ...plan.visual,
        ...plan.interaction,
        ...plan.references,
        ...plan.next,
        notice,
      ].join('\n'),
    )
  if (file && !file.endsWith('.mjs')) throw Error('预检只接受项目内的 .mjs 配置文件')
  const issues = []
  let strict = typeof layout !== 'string'
  if (file) {
    const config = checkUIConfig(readFileSync(local(file), 'utf8'), layout, registered)
    if (config.page) {
      strict = true
      plan = uiPlan(config.page)
    }
    for (const warning of config.warnings) if (!warnings.includes(warning)) warnings.push(warning)
    for (const issue of config.issues) issues.push({ file, ...issue })
  }
  const project = opts.has('--project')
    ? checkProject(strict && !registered ? plan.page : undefined)
    : undefined
  if (!strict && layout === 'shell' && !project?.components.includes('AppShell')) warnings.push(migration)
  if (project) issues.push(...project.issues)
  const results = issues.map(
    (i) => i.file + (i.line ? ':' + i.line : '') + '  ' + (i.rule ?? i.path) + '  ' + i.message,
  )
  const checked = project ? project.checked + ' 个源码文件' : ''
  print(
    { ...plan, mode: 'static', file, project, warnings, issues, ok: issues.length === 0 },
    [
      title,
      ...warnings,
      '已检查 ' + [checked, file].filter(Boolean).join('、') + '，发现 ' + issues.length + ' 项问题',
      ...results,
      notice,
    ].join('\n'),
  )
  if (issues.length) process.exitCode = 1
}
