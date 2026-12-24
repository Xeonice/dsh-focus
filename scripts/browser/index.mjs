import { createRequire } from 'node:module'
import { existsSync, lstatSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  validate,
  options,
  local,
  serve,
  usage,
  engines,
  approvalCases,
  approvalByLayout,
  requiredApprovalCases,
} from './config.mjs'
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
      { version, usage, approvalCases, approvalByLayout, approvalRequiresCheckStory: true },
      [
        usage,
        '在项目根目录读取受信任的 kijun.browser.mjs，验收 dist 和 storybook-static。',
        '先安装项目的 playwright、axe-core 和浏览器。--init 只复制示例。',
        '审批专项用例 ' + approvalCases.join(', '),
        '审批页还需 checkStory 核对故事的业务结果。配置 queue 或 shell 时增加 ' +
          approvalByLayout.queue.join(', '),
        '完整审批首页配置 shell 时再增加 ' + approvalByLayout.shell.join(', '),
        '筛选到期、回执重开、原弹窗核实未写入和深色窄屏场景需在操作中调用 audit。参见 Skill 的 references/browser.md。',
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
  if (!opts.config.endsWith('.mjs')) throw Error('验收配置必须是受信任的本地 .mjs 文件')
  if (!existsSync(opts.config))
    throw Error('找不到 ' + opts.config + '。使用 kijun browser --init 创建示例，再按当前项目调整。')
  const config = (await import(pathToFileURL(local(opts.config)).href)).default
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
    profile: config.profile,
    ...(config.profile === 'approval' && { requiredScenarios: requiredApprovalCases(config) }),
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
  report.untrackedTargets = report.checks.flatMap((row) =>
    row.captures.filter((c) => c.target && !c.target.tracked).map((c) => c.file),
  )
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
  if (report.untrackedTargets.length)
    lines.push(
      '有 ' +
        report.untrackedTargets.length +
        ' 个弹窗无法自动跟踪原编号，需用项目断言核对工单、版本和目标。',
    )
  lines.push('本地证据 ' + folder + '/report.html 和 report.json')
  print(report, lines.join('\n'))
  if (!report.ok) process.exitCode = environment.length ? 2 : 1
}
