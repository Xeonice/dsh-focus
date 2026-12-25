import { isExplicit, registeredPage, resolvePage, withPage } from './contracts.mjs'
import { createRequire } from 'node:module'
import { existsSync, lstatSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { validate, options, local, serve, usage, engines, migrationWarnings } from './config.mjs'
import { runEngine } from './run.mjs'
import { manualChecks, renderReport } from './report.mjs'

const readJSON = (f) => JSON.parse(readFileSync(f, 'utf8'))
const version = readJSON(new URL('../../package.json', import.meta.url)).version

function dependencies() {
  const req = createRequire(resolve('package.json'))
  let packageVersion
  try {
    packageVersion = req('@douglas-agent/kijun/manifest').version
  } catch {
    /* A standalone fixture can omit Kijun. */
  }
  try {
    const pw = req('playwright')
    return {
      pw,
      packageVersion,
      axePath: req.resolve('axe-core/axe.min.js'),
      playwright: req('playwright/package.json').version,
      axe: req('axe-core/package.json').version,
    }
  } catch {
    throw Error('请在消费项目中安装测试依赖 playwright 和 axe-core。参考 docs/10-agent-implementation.md')
  }
}

export async function runBrowser(words, json) {
  const opts = options(words)
  const print = (obj, message) => console.log(json ? JSON.stringify(obj, null, 2) : message)
  if (opts.action === '--help') {
    return print(
      { version, usage, profile: 'page', scope: 'ui' },
      [
        usage,
        '在项目根目录读取受信任的 kijun.browser.mjs，验收 dist 和 storybook-static。',
        '先安装项目的 playwright、axe-core 和浏览器。--init 只复制示例。',
        '通用 UI 验收使用 page。自定义 scenarios 与 Story ID，每个场景至少执行一次 check。',
        '用 audit 采集展开、焦点、菜单和弹层等中间状态。checkStory 可选，业务条件由项目定义。',
        '退出码 0 通过，1 发现差异或缺少断言，2 配置或环境错误。',
      ].join('\n'),
    )
  }
  if (opts.action === '--init') {
    const src = new URL('../../examples/kijun.browser.mjs', import.meta.url)
    try {
      writeFileSync(opts.config, readFileSync(src), { flag: 'wx' })
    } catch (e) {
      if (e.code === 'EEXIST') throw Error(opts.config + ' 已存在，保留本地配置。')
      throw e
    }
    return print(
      { version, created: opts.config },
      '已生成 ' + opts.config + '。按应用的选择器、场景和 Story ID 调整后再运行。',
    )
  }
  const registered = registeredPage(opts.page, words.includes('--config') ? opts.config : undefined)
  if (registered) opts.config = registered.config
  if (!opts.config.endsWith('.mjs')) throw Error('验收配置必须是受信任的本地 .mjs 文件')
  if (!existsSync(opts.config))
    throw Error('找不到 ' + opts.config + '。使用 kijun browser --init 创建示例，再按当前项目调整。')
  const config = withPage((await import(pathToFileURL(local(opts.config)).href)).default, registered)
  validate(config)
  const { pw, packageVersion, axePath, playwright, axe } = dependencies()
  const appDir = local(config.appDir ?? 'dist', true),
    storyDir = local(config.storyDir ?? 'storybook-static', true)
  const checkFile = (root, file) => local(relative(process.cwd(), join(root, file)))
  checkFile(appDir, 'index.html')
  checkFile(storyDir, 'iframe.html')
  const index = readJSON(checkFile(storyDir, 'index.json')).entries
  if (!index || typeof index !== 'object') throw Error('无效的 Storybook 索引')
  if (!lstatSync('test-results', { throwIfNoEntry: false })) mkdirSync('test-results')
  local('test-results', true)
  const folder = mkdtempSync('test-results/kijun-browser-')
  const output = resolve(folder),
    enginesToRun = opts.engine === 'all' ? engines : [opts.engine]
  const report = {
    schema: 'kijun.browser/1',
    version,
    packageVersion,
    profile: 'page',
    scope: 'ui',
    ...(isExplicit(config) ? { page: resolvePage(registered ?? config) } : {}),
    warnings: migrationWarnings(config),
    started: new Date().toISOString(),
    folder,
    playwright,
    axe,
    engines: [],
    checks: [],
    ok: false,
    record: opts.record,
  }
  const servers = []
  try {
    const app = await serve(appDir)
    servers.push(app)
    const stories = await serve(storyDir)
    servers.push(stories)
    for (const engine of enginesToRun) {
      const entry = { name: engine }
      report.engines.push(entry)
      let browser
      try {
        const chrome =
          process.platform === 'darwin' &&
          existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
        entry.channel =
          engine === 'chromium'
            ? (process.env.KIJUN_BROWSER_CHANNEL ?? (chrome ? 'chrome' : undefined))
            : undefined
        browser = await pw[engine].launch({ channel: entry.channel })
        entry.version = browser.version()
        await runEngine(browser, engine, {
          config,
          app: app.url,
          stories: stories.url,
          output,
          record: opts.record,
          axePath,
          report,
          index,
        })
      } catch (e) {
        entry.error = String(e.message ?? e)
          .split('\n')[0]
          .replaceAll(process.cwd(), '.')
          .slice(0, 200)
      } finally {
        await browser?.close()
      }
    }
  } finally {
    for (const server of servers) await server.close()
  }
  const failures = report.checks.filter((r) => !r.ok)
  const environment = report.engines.filter((e) => e.error)
  report.finished = new Date().toISOString()
  report.passed = report.checks.length - failures.length
  report.failed = failures.length
  report.ok = report.checks.length > 0 && !environment.length && !failures.length
  report.manual = manualChecks(report)
  writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  writeFileSync(join(output, 'report.html'), renderReport(report), { flag: 'wx' })
  const lines = [
    'Kijun ' +
      version +
      ' · ' +
      report.profile +
      ' · ' +
      report.passed +
      '/' +
      report.checks.length +
      ' 项通过',
  ]
  for (const x of environment) lines.push(x.name + ' 无法完成验收。' + x.error)
  for (const x of failures) lines.push([x.engine, x.kind, x.id, x.issues.join('、')].join(' · '))
  if (report.manual.length) lines.push('axe 有 ' + report.manual.length + ' 组待人工复核。')
  lines.push(...report.warnings)
  lines.push('本地证据 ' + folder + '/report.html 和 report.json')
  print(report, lines.join('\n'))
  if (!report.ok) process.exitCode = environment.length ? 2 : 1
}
