// The manifest travels with the components, examples and rule identifiers.
// Never import browser configuration to discover a project's reviewed routes.
import manifest from '../../component-manifest.json' with { type: 'json' }
import { readFileSync, existsSync, realpathSync } from 'node:fs'
import { resolve, relative, isAbsolute } from 'node:path'

export const contracts = manifest.pageContracts
export const record = (value) => value != null && typeof value === 'object' && !Array.isArray(value)
const localPath = (value) =>
  typeof value === 'string' &&
  value.trim() === value &&
  value.length > 0 &&
  !isAbsolute(value) &&
  !value.includes('\\') &&
  relative(process.cwd(), resolve(value)) === value &&
  !value.split('/').some((part) => part.startsWith('.') || part === 'node_modules')
export const aliases = {
  shell: { frame: 'app', content: 'queue' },
  queue: { frame: 'hosted', content: 'queue' },
  standalone: { frame: 'standalone', content: 'custom' },
}
export const isExplicit = (obj) =>
  record(obj) && ['frame', 'content', 'capabilities'].some((key) => Object.hasOwn(obj, key))
export const routeOK = (path) => typeof path === 'string' && /^\/(?!\/)/.test(path) && !/[\s\\]/.test(path)
export const contractFields = ['frame', 'content', 'capabilities', 'route']
export function contractErrors(obj, route = false) {
  const errors = []
  const fail = (path, message) => errors.push({ path, message })
  if (!record(obj)) return [{ path: 'page', message: '请声明页面外框和内容' }]
  if (!Object.hasOwn(contracts.frames, obj.frame)) fail('frame', '请选择 app、hosted 或 standalone')
  if (!Object.hasOwn(contracts.contents, obj.content))
    fail('content', '请选择 ' + Object.keys(contracts.contents).join('、'))
  if ('route' in obj && !routeOK(obj.route)) fail('route', '请使用以单个 / 开头的本地路径，例如 /#/records')
  if ('capabilities' in obj) {
    if (!record(obj.capabilities)) fail('capabilities', '需要能力开关对象')
    else
      for (const [key, val] of Object.entries(obj.capabilities)) {
        if (!Object.hasOwn(contracts.capabilities, key) || typeof val !== 'boolean')
          fail('capabilities.' + key, '请使用已知能力和布尔值')
        else if (obj.frame !== 'app' && key !== 'account' && val)
          fail('capabilities.' + key, '仅由完整应用外框提供')
      }
  }
  if (route) {
    for (const key of Object.keys(obj))
      if (![...contractFields, 'config', 'entry', 'root'].includes(key)) fail(key, '未知页面声明字段')
    for (const key of ['entry', ...('root' in obj ? ['root'] : [])])
      if (!localPath(obj[key]) || !/\.[jt]sx?$/.test(obj[key])) fail(key, '请指定受检目录内的页面或布局入口')
    if ('config' in obj && (!localPath(obj.config) || !obj.config.endsWith('.mjs')))
      fail('config', '请指定项目内的验收配置 .mjs 文件')
  }
  return errors
}
export function pageRegistry(pages) {
  if (!record(pages) || !Object.keys(pages).length) throw Error('kijun.json 的 pages 需要至少一条页面声明')
  for (const [name, page] of Object.entries(pages)) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(name))
      throw Error('页面标识只允许英文、数字、下划线和连字符')
    const errors = contractErrors(page, true)
    if (errors.length)
      throw Error(errors.map((e) => 'pages.' + name + '.' + e.path + ' ' + e.message).join('。'))
  }
  return pages
}
export function registeredPage(key, config) {
  const file = 'kijun.json'
  if (!existsSync(file)) {
    if (key) throw Error('请在 kijun.json 的 pages 中登记 ' + key)
    return
  }
  if (realpathSync(file) !== resolve(file)) throw Error('请核实 kijun.json 的来源')
  const input = JSON.parse(readFileSync(file, 'utf8'))
  if (!Object.hasOwn(input, 'pages') && !key) return
  const registry = pageRegistry(input.pages)
  const choices = Object.keys(registry)
  if (!key && config) {
    const matches = choices.filter((id) => (registry[id].config ?? 'kijun.browser.mjs') === config)
    if (matches.length === 1) key = matches[0]
  }
  key = key ?? (choices.length === 1 ? choices[0] : undefined)
  if (!key || !Object.hasOwn(registry, key)) throw Error('使用 --page 指定已登记的入口 ' + choices.join('、'))
  const page = registry[key]
  if (config && config !== (page.config ?? 'kijun.browser.mjs'))
    throw Error('配置与 kijun.json 的 pages.' + key + '.config 不一致')
  return { ...page, id: key, config: page.config ?? 'kijun.browser.mjs' }
}
export function resolvePage(input) {
  const base = typeof input === 'string' ? aliases[input] : input
  const issues = contractErrors(base)
  if (issues.length) throw Error(issues.map((e) => e.path + ' ' + e.message).join('。'))
  const { frame, content } = base
  const capabilities = { account: frame === 'app', ...base.capabilities }
  const required = [
    contracts.frames[frame],
    content === 'queue' && frame !== 'app' ? 'SplitView' : contracts.contents[content],
  ].filter(Boolean)
  const checks = new Set(required)
  if (capabilities.account) checks.add('AccountMenu')
  if (frame === 'app' && content !== 'queue' && content !== 'custom') checks.add('PageHeader')
  const rules = Object.fromEntries(
    Object.entries(contracts.rules).filter(([, rule]) => checks.has(rule.component)),
  )
  return {
    frame,
    content,
    capabilities,
    route: base.route ?? '/',
    required,
    rules,
    ...(base.id ? { id: base.id } : {}),
    ...(base.entry ? { entry: base.entry, root: base.root ?? base.entry } : {}),
  }
}
// A registered entry owns the route. Optional selectors are still checked on
// legacy pages, but cannot replace the component markers in an explicit plan.
export function withPage(config, page) {
  if (!page) return config
  for (const key of ['frame', 'content', 'route']) {
    if (key in config && config[key] !== (page[key] ?? (key === 'route' ? '/' : undefined)))
      throw Error(key + ' 与已登记页面不一致')
  }
  for (const [key, val] of Object.entries(config.capabilities ?? {})) {
    if (resolvePage(page).capabilities[key] !== val)
      throw Error('capabilities.' + key + ' 与已登记页面不一致')
  }
  return {
    ...config,
    frame: page.frame,
    content: page.content,
    capabilities: page.capabilities ?? {},
    route: page.route ?? '/',
  }
}
export function selectorsFor(page) {
  const selectors = { ...contracts.shell }
  if (page.content !== 'queue') {
    delete selectors.queue
    delete selectors.panel
  }
  return selectors
}
export const queueRows = '[data-kijun-region="list"] [role="group"] button[aria-pressed]'
export const migration =
  '旧版完整首页按原选择器测量。请将入口登记为 frame: app、content: queue，迁移到 AppShell 和 QueuePage 后复验新增关键项。'
