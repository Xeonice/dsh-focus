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
  'kijun browser [--init | --config kijun.browser.mjs] [--engine chromium|firefox|webkit|all] [--record] [--json]'
export const approvalCases = [
  'keyboard',
  'scope',
  'readOnly',
  'selfApproval',
  'draft',
  'retry',
  'expiryOpen',
  'expiryRetry',
  'expiryPending',
  'rejectExpiry',
  'receiptReopen',
  'retryConfirmation',
  'rejectReceipt',
  'focus',
]
export const approvalByLayout = {
  queue: ['expiryFilteredApprove', 'expiryFilteredReject'],
  shell: ['darkDrawerAndMenu'],
}
export function requiredApprovalCases({ queue, shell }) {
  // The full shell includes a queue, even if statuses appear only in group headings.
  return [
    ...approvalCases,
    ...(queue || shell ? approvalByLayout.queue : []),
    ...(shell ? approvalByLayout.shell : []),
  ]
}
const safeId = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/
const validString = (v) => typeof v === 'string' && v.trim().length > 0
function valid(value, message) {
  if (!value) throw Error('浏览器验收配置错误。' + message)
}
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
    else if (arg === '--config' || arg === '--engine') {
      const word = args[++i]
      if (!word || word.startsWith('-')) throw Error(usage)
      opts[arg.slice(2)] = word
    } else throw Error(usage)
  }
  if (![...engines, 'all'].includes(opts.engine)) throw Error(usage)
  return opts
}

export function validate(config) {
  valid(config && typeof config === 'object', '请提供默认导出的配置对象')
  for (const name of Object.keys(config))
    valid(
      [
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
      ].includes(name),
      '未知字段 ' + name,
    )
  valid(validString(config.ready), 'ready 需指定应用就绪时可见的 CSS 选择器')
  valid(['page', 'approval'].includes(config.profile), 'profile 请选 page 或 approval')
  for (const key of ['setTheme', 'checkStory'])
    if (key in config) valid(typeof config[key] === 'function', key + ' 必须是函数')
  if ('clock' in config)
    valid(
      validString(config.clock) &&
        Number.isFinite(Date.parse(config.clock)) &&
        /(Z|[+-]\d\d:\d\d)$/.test(config.clock),
      'clock 必须为带时区的 ISO 时间',
    )
  if ('themeRoot' in config) valid(validString(config.themeRoot), '需要主题容器选择器')
  if ('queue' in config) {
    const q = config.queue
    valid(
      validString(q?.rows) && Array.isArray(q.statuses) && q.statuses.length && q.statuses.every(validString),
      'queue 需要 rows 和非空的 statuses 数组',
    )
    if ('count' in q) valid(Number.isSafeInteger(q.count) && q.count > 0, 'queue.count 必须为正整数')
  }
  if ('shell' in config)
    for (const key of shellSelectors) {
      valid(validString(config.shell?.[key]), '完整首页缺少 shell.' + key)
    }
  for (const key of ['stories', 'play']) {
    const ids = config[key]
    valid(
      Array.isArray(ids) &&
        ids.length &&
        ids.every((id) => validString(id) && safeId.test(id) && id.includes('--')) &&
        new Set(ids).size === ids.length,
      key + ' 需要不重复的完整 Story ID',
    )
  }
  valid(
    config.play.every((id) => config.stories.includes(id)),
    'play 只能引用 stories 内的故事',
  )
  const cases = Object.entries(config.scenarios ?? {})
  valid(
    cases.length && cases.every(([id, fn]) => safeId.test(id) && typeof fn === 'function'),
    '请声明带英文标识的 scenarios 函数',
  )
  if (config.profile === 'approval') {
    const missing = requiredApprovalCases(config).filter((key) => !Object.hasOwn(config.scenarios, key))
    if (!config.checkStory) missing.push('checkStory')
    valid(!missing.length, '审批验收缺少 ' + missing.join(', '))
  }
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
