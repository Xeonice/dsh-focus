import { contractFields, contractErrors, isExplicit, routeOK } from './contracts.mjs'
import { createServer } from 'node:http'
import { readFileSync, realpathSync, statSync, lstatSync } from 'node:fs'
import { resolve, relative, isAbsolute, extname, sep } from 'node:path'

export const engines = ['chromium', 'firefox', 'webkit']
export const shellSelectors = [
  'rail',
  'header',
  'queue',
  'panel',
  'mark',
  'expand',
  'wordmark',
  'openNav',
  'drawer',
]
export const usage =
  'kijun browser [--init | --config kijun.browser.mjs] [--page id] [--engine chromium|firefox|webkit|all] [--record] [--json]'
export const legacyNotice =
  '兼容旧 approval 配置，当前仅检查通用 UI。请改用 preflight ui 和 profile: page，项目继续负责自己的场景与断言。'
export function migrationWarnings(config) {
  const warnings = []
  if (config.profile === 'approval') warnings.push(legacyNotice)
  if (config.queue && Object.hasOwn(config.queue, 'count'))
    warnings.push('queue.count 已停用。需要核对数据条数时，请改用项目自己的测试。')
  return warnings
}
const safeId = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/
const validString = (v) => typeof v === 'string' && v.trim().length > 0
export function options(args) {
  const opts = {
    config: 'kijun.browser.mjs',
    engine: process.env.KIJUN_BROWSER_ENGINES ?? 'chromium',
    record: false,
  }
  if (args.length === 1 && ['--help', '--init'].includes(args[0])) return { ...opts, action: args[0] }
  const used = new Set()
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (used.has(arg)) throw Error('重复参数 ' + arg)
    used.add(arg)
    if (arg === '--record') opts.record = true
    else if (arg === '--config' || arg === '--engine' || arg === '--page') {
      const word = args[++i]
      if (!word || word.startsWith('-')) throw Error(usage)
      opts[arg.slice(2)] = word
    } else throw Error(usage)
  }
  if (![...engines, 'all'].includes(opts.engine)) throw Error(usage)
  return opts
}

const fields = new Set([
  ...contractFields,
  'appDir',
  'storyDir',
  'ready',
  'themeRoot',
  'setTheme',
  'clock',
  'queue',
  'shell',
  'scenarios',
  'stories',
  'play',
  'profile',
  'checkStory',
])
const record = (obj) => obj != null && typeof obj === 'object' && !Array.isArray(obj)
// Both the declaration checker and the live runner validate the same shape.
// The former passes syntax nodes for callbacks and never evaluates a module.
export function configIssues(config, isFunction = (value) => typeof value === 'function') {
  const issues = []
  const flag = (path, message) => issues.push({ path, message })
  if (!record(config)) return [{ path: 'export default', message: '请提供默认导出的配置对象' }]
  for (const name of Object.keys(config)) if (!fields.has(name)) flag(name, '未知字段')
  if (isExplicit(config)) {
    issues.push(...contractErrors(config))
    if ('shell' in config && config.frame !== 'app') flag('shell', '宿主和独立单页无需声明应用外框')
    if ('queue' in config && config.content !== 'queue') flag('queue', '仅供队列页面使用')
    if (config.content === 'queue' && config.frame !== 'app' && !config.queue)
      flag('queue.rows', '嵌入队列需声明行选择器')
  } else if ('route' in config && !routeOK(config.route)) flag('route', '请使用本地路径')
  if (!validString(config.ready)) flag('ready', '请指定应用就绪时可见的 CSS 选择器')
  if (!['page', 'approval'].includes(config.profile)) flag('profile', '请使用 page')
  for (const key of ['appDir', 'storyDir', 'themeRoot'])
    if (key in config && !validString(config[key])) flag(key, '请提供非空字符串')
  for (const key of ['setTheme', 'checkStory'])
    if (key in config && !isFunction(config[key])) flag(key, '必须是函数')
  if (
    'clock' in config &&
    !(
      validString(config.clock) &&
      Number.isFinite(Date.parse(config.clock)) &&
      /(Z|[+-]\d\d:\d\d)$/.test(config.clock)
    )
  )
    flag('clock', '请使用带时区的 ISO 时间')
  if ('queue' in config) {
    const q = config.queue
    if (!validString(q?.rows)) flag('queue.rows', '请提供队列行选择器')
    if (record(q)) {
      for (const key of Object.keys(q))
        if (!['rows', 'statuses', 'count'].includes(key)) flag('queue.' + key, '未知字段')
      if (
        'statuses' in q &&
        !(Array.isArray(q.statuses) && q.statuses.length && q.statuses.every(validString))
      )
        flag('queue.statuses', '按需提供可见短标签文字数组，如 [“排队中”]。不要传 CSS 选择器')
    }
  }
  if ('shell' in config) {
    for (const key of shellSelectors.filter(
      (k) => !isExplicit(config) || config.content === 'queue' || !['panel', 'queue'].includes(k),
    ))
      if (!validString(config.shell?.[key])) flag('shell.' + key, '请提供完整的布局选择器')
    if (record(config.shell))
      for (const key of Object.keys(config.shell))
        if (!shellSelectors.includes(key)) flag('shell.' + key, '未知字段')
  }
  for (const key of ['stories', 'play']) {
    const ids = config[key]
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      !ids.every((id) => validString(id) && safeId.test(id) && /^.+--.+$/.test(id)) ||
      new Set(ids).size !== ids.length
    )
      flag(key, '需要不重复的完整 Story ID')
  }
  if (
    Array.isArray(config.play) &&
    Array.isArray(config.stories) &&
    !config.play.every((id) => config.stories.includes(id))
  )
    flag('play', '只能引用 stories 内的故事')
  if (!record(config.scenarios) || !Object.keys(config.scenarios).length)
    flag('scenarios', '至少提供一个可执行的界面交互场景')
  else
    for (const [id, fn] of Object.entries(config.scenarios)) {
      if (!safeId.test(id) || !isFunction(fn)) flag('scenarios.' + id, '请使用英文标识并声明函数')
    }
  return issues
}
export function validate(config) {
  const issues = configIssues(config)
  if (issues.length)
    throw Error('浏览器验收配置错误。' + issues.map(({ path, message }) => path + ' ' + message).join('。'))
}

// A browser check runs a trusted local project, never a user-supplied remote URL.
// Restrict both serving and output to this project. The module itself runs as Node.
export function local(path, directory = false) {
  const error = '请输入项目内已存在且不经过链接的' + (directory ? '构建目录' : '文件') + '。' + String(path)
  if (!validString(path) || isAbsolute(path)) throw Error(error)
  const full = resolve(path),
    rel = relative(process.cwd(), full)
  if (
    !rel ||
    rel === '..' ||
    rel.startsWith('..' + sep) ||
    isAbsolute(rel) ||
    rel.split(sep).some((p) => p.startsWith('.') || p === 'node_modules')
  )
    throw Error(error)
  if (
    !lstatSync(full, { throwIfNoEntry: false }) ||
    realpathSync(full) !== full ||
    !(directory ? statSync(full).isDirectory() : statSync(full).isFile())
  )
    throw Error(error)
  return full
}

const mime = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  ico: 'image/x-icon',
  webp: 'image/webp',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  woff: 'font/woff',
  woff2: 'font/woff2',
  wasm: 'application/wasm',
  webm: 'video/webm',
  mp4: 'video/mp4',
  txt: 'text/plain',
}
export async function serve(root) {
  const server = createServer((req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') throw Error()
      const url = decodeURIComponent(req.url.split('?')[0])
      const path = url === '/' ? 'index.html' : url.slice(1)
      if (
        !path ||
        path.includes('\\') ||
        path.split('/').some((s) => !s || s.startsWith('.') || s === 'node_modules')
      )
        throw Error()
      const file = resolve(root, path)
      if (!file.startsWith(root + sep) || realpathSync(file) !== file || !statSync(file).isFile())
        throw Error()
      const content = readFileSync(file)
      res.writeHead(200, {
        'Content-Type': mime[extname(file).slice(1)] ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Content-Length': content.length,
      })
      res.end(req.method === 'HEAD' ? undefined : content)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve)
        server.closeAllConnections()
      }),
  }
}
