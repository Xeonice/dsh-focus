import { pageRegistry } from './browser/contracts.mjs'
import { pageStructure } from './page-structure.mjs'
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { auditFile, canApprove } from './project-rules.mjs'
import { preflight, checkUIConfig } from './preflight.mjs'

const configFile = 'kijun.json'
const instructions = 'AGENTS.md'
const read = (file) => readFileSync(file, 'utf8')
const fromPackage = (path) => new URL('../' + path, import.meta.url)
const parseFile = (path) => JSON.parse(read(path))
const omitted = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'storybook-static',
  'vendor',
  'out',
  'target',
])
const source = /\.(?:css|[cm]?[jt]s|[jt]sx)$/i
// Still audit examples for violations. They can't satisfy application-level requirements.
const sample =
  /(?:^|\/)(?:__tests__|tests?|__mocks__|__fixtures__|stories)\/|\.(?:test|spec|stories|story)\.[^/]+$/i
const skip = (entry) => entry.startsWith('.') || omitted.has(entry)
const begin = '<!-- kijun:begin -->'
const end = '<!-- kijun:end -->'
export const defaultConfig = (version, roots) => ({ version, roots, approvedPackages: [] })
export function projectInstructions() {
  const rules = read(fromPackage('examples/AGENTS.md')).replaceAll('\r\n', '\n').trim()
  return begin + '\n' + rules + '\n' + end
}
function existing(path) {
  const meta = lstatSync(path, { throwIfNoEntry: false })
  if (!meta) return null
  if (!meta.isFile() || meta.isSymbolicLink() || meta.nlink > 1)
    throw Error('请先核实文件，不能改写链接或特殊文件 ' + path)
  return read(path)
}
function localRoot(value) {
  if (typeof value !== 'string' || !value.trim() || isAbsolute(value) || /[\\*?[\]{}]/.test(value))
    throw Error('只接受项目内的相对目录或文件路径，检查 ' + String(value))
  const root = relative(process.cwd(), resolve(value)).split(sep).join('/') || '.'
  if (root !== '.' && root.split('/').some(skip)) throw Error('不能扫描项目外、隐藏目录、依赖或产物 ' + value)
  if (!lstatSync(root, { throwIfNoEntry: false }) || realpathSync(root) !== resolve(root))
    throw Error('路径不存在或经过符号链接 ' + value)
  return root
}
function normalizeRoots(values) {
  if (!Array.isArray(values) || !values.length) throw Error('roots 不能为空')
  return [...new Set(values.map(localRoot))].sort()
}
function sourceFiles(roots) {
  const paths = new Set()
  function add(file) {
    const meta = lstatSync(file)
    if (meta.isSymbolicLink()) throw Error('请将符号链接指向的源文件纳入实际项目检查，检查 ' + file)
    if (meta.isDirectory()) {
      for (const name of readdirSync(file).sort())
        if (!skip(name)) add(file === '.' ? name : file + '/' + name)
    } else if (meta.isFile() && source.test(file) && !file.endsWith('.d.ts')) paths.add(file)
  }
  for (const root of roots) {
    add(root)
    if (![...paths].some((file) => root === '.' || file === root || file.startsWith(root + '/')))
      throw Error('检查路径中没有支持的源码 ' + root)
  }
  return [...paths].sort()
}
function configFrom(text, targets, version) {
  const defaults = () =>
    ['src', 'app', 'pages', 'components', 'styles'].filter((folder) =>
      lstatSync(folder, { throwIfNoEntry: false })?.isDirectory(),
    )
  const config =
    text === null ? defaultConfig(version, targets.length ? targets : defaults()) : JSON.parse(text)
  if (
    !config ||
    typeof config !== 'object' ||
    Object.keys(config).some((key) => !['roots', 'version', 'approvedPackages', 'pages'].includes(key))
  )
    throw Error(configFile + ' 只接受 version、roots、approvedPackages、pages')
  if (config.version !== version)
    throw Error(
      '配置要求 Kijun ' + config.version + '，当前安装 ' + version + '。请核实升级记录、版本与锁文件',
    )
  if (!Array.isArray(config.approvedPackages) || !config.approvedPackages.every(canApprove))
    throw Error('approvedPackages 只接受经核对的非 UI 包名，不能使用通配符或其他 UI 库')
  if ('pages' in config) pageRegistry(config.pages)
  config.roots = normalizeRoots(config.roots)
  if (targets.length && JSON.stringify(normalizeRoots(targets)) !== JSON.stringify(config.roots))
    throw Error('命令指定的检查范围与 ' + configFile + ' 不一致，请核对 roots')
  return config
}

function initialize({ config, oldConfig, agent, block, dryRun }) {
  const changes = []
  if (oldConfig === null) changes.push([configFile, JSON.stringify(config, null, 2) + '\n'])
  if (agent === null || (!agent.includes(begin) && !agent.includes(end))) {
    const newline = agent?.includes('\r\n') ? '\r\n' : '\n'
    const prefix = agent ? (agent.endsWith('\n') ? newline : newline + newline) : ''
    changes.push([instructions, (agent ?? '') + prefix + block.replaceAll('\n', newline) + newline])
  } else if (!hasRules(agent, block)) {
    throw Error('已存在不同或不完整的 Kijun 规则。请对照包内 examples/AGENTS.md 合并，现有内容不会被覆盖')
  }
  if (!dryRun)
    for (const [path, body] of changes)
      writeFileSync(path, body, { flag: path === instructions && agent !== null ? 'w' : 'wx' })
  return { version: config.version, roots: config.roots, dryRun, changes: changes.map(([path]) => path) }
}
function hasRules(text, block) {
  const file = text?.replaceAll('\r\n', '\n') ?? ''
  return file.includes(block) && file.split(begin).length === 2 && file.split(end).length === 2
}
function checkDependency(app, pkg) {
  const dependency = (info) => info?.dependencies?.[pkg.name] ?? info?.devDependencies?.[pkg.name]
  const spec = dependency(app)
  if (typeof spec !== 'string' || (spec !== pkg.version && !/^file:.+\.tgz$/.test(spec)))
    throw Error('请在项目中直接安装并锁定 ' + pkg.name + ' ' + pkg.version + ' 或对应的本地 .tgz 文件')
  const archive = spec.startsWith('file:') && spec.slice(5)
  if (archive && !statSync(archive, { throwIfNoEntry: false })?.isFile())
    throw Error('找不到本地组件包 ' + archive + '。请恢复同版本制品再执行干净安装')
  // An npm workspace member may share its parent's lock or use another package manager.
  if (!statSync('package-lock.json', { throwIfNoEntry: false })) return
  const { packages } = parseFile('package-lock.json')
  if (!packages?.['']) return
  const entry = packages['node_modules/' + pkg.name]
  if (dependency(packages['']) !== spec || entry?.version !== pkg.version)
    throw Error('package-lock.json 与依赖声明或当前安装的 Kijun 版本不一致，请核实版本后重新安装')
  if (archive && entry.integrity?.startsWith('sha512-')) {
    const actual = 'sha512-' + createHash('sha512').update(readFileSync(archive)).digest('base64')
    if (actual !== entry.integrity)
      throw Error('本地组件包与 package-lock.json 的完整性记录不一致，请核实制品来源')
  }
}
function check({ config, agent, block, index, manifest, page }) {
  const library = new Set(manifest.components.filter((x) => x.kind === 'react').map((x) => x.name))
  const apis = new Map(index.items.filter((row) => row.kind === 'react').map((row) => [row.name, row.api]))
  const pkg = JSON.parse(existing('package.json') ?? '{}')
  const storybook = !!(pkg.devDependencies?.storybook || pkg.dependencies?.storybook)
  const list = sourceFiles(config.roots).map((file) =>
    auditFile(file, read(file), { ...config, library, apis, storybook }),
  )
  const issues = list.flatMap((entry) => entry.issues)
  const fail = (rule, message, file = configFile) => issues.push({ file, line: 1, column: 1, rule, message })
  if (!hasRules(agent, block))
    fail('agent-rules', '缺少当前包的 Agent 规则或内容已变化。请对照 examples/AGENTS.md 恢复', instructions)
  const application = list.filter((entry) => !sample.test(entry.file))
  const requestedPages = config.pages ?? (page ? { current: page } : undefined)
  const structures = pageStructure(application, requestedPages)
  issues.push(...structures.issues)
  for (const [id, entry] of Object.entries(config.pages ?? {})) {
    const file = entry.config ?? 'kijun.browser.mjs'
    const source =
      lstatSync(file, { throwIfNoEntry: false }) && realpathSync(file) === resolve(file)
        ? existing(file)
        : null
    if (!source) {
      fail('page-config', '请为 ' + id + ' 提供受检项目内的验收配置', file)
      continue
    }
    const parsed = checkUIConfig(source, entry, entry)
    for (const issue of parsed.issues)
      issues.push({
        file,
        column: 1,
        rule: 'page-config',
        line: issue.line ?? 1,
        message: id + ' ' + issue.path + ' ' + issue.message,
      })
  }
  const collect = (key) => [...new Set(application.flatMap((entry) => entry[key]))].sort()
  const styles = application.flatMap((row) => row.styles)
  const themes = collect('themes')
  const components = collect('components')
  if (styles.length !== 1)
    fail(
      'stylesheet',
      '应用需静态加载一次 @douglas-agent/kijun/kijun.css，实际发现 ' +
        styles.length +
        ' 次 ' +
        styles.join(', '),
    )
  if (!themes.length) fail('theme', '未找到 Theme、带 mode 的 ConfigProvider 或 data-theme 设置')
  if (!components.some((name) => !['Theme', 'ConfigProvider', 'App'].includes(name)))
    fail('no-components', '未找到实际使用的 Kijun 控件。请确认 roots 包含业务入口和页面')
  const refs = new Map(
    index.items.filter((row) => row.kind === 'react').map((row) => [row.name, row.storyIds]),
  )
  return {
    version: config.version,
    roots: config.roots,
    approvedPackages: config.approvedPackages,
    checked: list.length,
    components,
    styles,
    themes,
    tokens: collect('tokens'),
    browserReview: {
      executed: false,
      command: 'kijun browser',
      ...(config.pages ? { pages: config.pages } : {}),
      targets: [...application.flatMap((entry) => entry.browser), ...structures.targets],
    },
    stories: Object.fromEntries(components.map((name) => [name, refs.get(name)])),
    files: list.map(({ file, components, tokens }) => ({ file, components, tokens })),
    issues,
    ok: issues.length === 0,
  }
}

function projectResult(command, targets, dryRun, page) {
  const pkg = parseFile(fromPackage('package.json'))
  const app = parseFile('package.json')
  if (app.name === pkg.name) throw Error('请在消费项目中运行。设计系统仓库使用 npm run verify')
  checkDependency(app, pkg)
  const installed = createRequire(resolve('package.json')).resolve('@douglas-agent/kijun/manifest')
  if (realpathSync(installed) !== realpathSync(fileURLToPath(fromPackage('component-manifest.json'))))
    throw Error('请使用本项目安装的 kijun 命令')
  const manifest = parseFile(installed)
  const index = parseFile(fromPackage('dist/agent-index.json'))
  if (manifest.version !== pkg.version || index.version !== pkg.version)
    throw Error('包、清单与 Storybook 索引版本不同')
  const oldConfig = existing(configFile)
  if (oldConfig === null && command === 'check')
    throw Error('缺少 ' + configFile + '。先在应用根目录运行 kijun init src')
  const config = configFrom(oldConfig, targets, pkg.version)
  const agent = existing(instructions)
  const block = projectInstructions()
  return command === 'init'
    ? initialize({ config, oldConfig, agent, block, dryRun })
    : check({ config, agent, block, manifest, index, page })
}

export function runPreflight(args, json) {
  return preflight(args, json, (page) => projectResult('check', [], false, page))
}

export function runProject(command, args) {
  const json = args.includes('--json')
  const dryRun = args.includes('--dry-run')
  const targets = args.filter((arg) => arg !== '--json' && arg !== '--dry-run')
  if ((command === 'check' && dryRun) || targets.some((arg) => arg.startsWith('-')))
    throw Error('参数错误，请执行 kijun --help')
  const result = projectResult(command, targets, dryRun)
  if (json) console.log(JSON.stringify(result, null, 2))
  else {
    console.log('Kijun ' + result.version + ' · ' + result.roots.join(' · '))
    if (command === 'init') {
      console.log(
        result.changes.length
          ? (dryRun ? '预览将写入 ' : '已更新 ') + result.changes.join('、')
          : '规则和配置已就绪，无改动',
      )
      if (!dryRun)
        console.log('在入口加载 @douglas-agent/kijun/kijun.css 并设置主题。执行 npx --no-install kijun check')
    } else {
      console.log(
        '已检查 ' +
          result.checked +
          ' 个文件，引用 ' +
          result.components.length +
          ' 种公开组件，发现 ' +
          result.issues.length +
          ' 处问题',
      )
      for (const issue of result.issues)
        console.error(
          issue.file + ':' + issue.line + ':' + issue.column + ' [' + issue.rule + '] ' + issue.message,
        )
      console.log('浏览器尚未验收。构建应用与 Storybook 后运行 npx --no-install kijun browser')
    }
  }
  if (result.ok === false) process.exitCode = 1
}
