import { join } from 'node:path'
import {
  measure,
  readTextContrast,
  settle,
  watchStory,
  storyState,
  genericNames,
  watchApprovalTarget,
} from './inspect.mjs'
import { approvalByLayout } from './config.mjs'

async function timed(promise, ms, message) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error(message)), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
const settled = (page) => timed(page.evaluate(settle), 5000, '样式或字体在 5 秒内未稳定')
const errorText = (e) =>
  String(e.message ?? e)
    .split('\n')[0]
    .slice(0, 220)

export function storyIssues(state, id, requirePlay) {
  const issues = []
  if (!state.matches || state.phase !== 'finished' || state.error) issues.push('story-render')
  if (requirePlay && !state.hasPlay) issues.push('missing-play')
  for (const event of state.events)
    if (event.event !== 'storyFinished' || event.status !== 'success') issues.push(event.event)
  if (
    state.hasPlay &&
    !state.events.some((e) => e.event === 'storyFinished' && e.id === id && e.status === 'success')
  )
    issues.push('play-not-confirmed')
  return issues
}

// The automatic final audit often runs after a dialog has closed. Require evidence
// at the point of risk, without exporting business labels or payloads.
export function approvalEvidence(id, captures) {
  if (approvalByLayout.queue.includes(id)) {
    const dialogs = captures.filter((c) => c.state?.dialog)
    if (!dialogs.length) return 'missing-expired-dialog-audit'
    const observed = dialogs.filter((c) => c.target?.tracked)
    if (observed.some((c) => !c.target.originalVisible)) return 'approval-target-changed'
    if (observed.length && !observed.some((c) => c.target.rowRemoved)) return 'missing-filtered-expiry'
  }
  if (id === 'receiptReopen' && !captures.some((c) => c.state)) return 'missing-receipt-audit'
  if (id === 'retryConfirmation' && !captures.some((c) => c.state)) return 'missing-confirmation-audit'
  if (
    id === 'darkDrawerAndMenu' &&
    !captures.some((c) => c.state?.dark && c.state.width <= 800 && c.state.menu)
  )
    return 'missing-dark-navigation-audit'
}

export async function runEngine(
  browser,
  engine,
  { config, app, stories, output, record, axePath, report, index },
) {
  const { shell, queue, themeRoot = 'html' } = config
  const viewports =
    shell || queue ? [1440, 1280, 1024, 951, 950, 801, 800, 540, 390, 320] : [1440, 1024, 390, 320]
  const path = (name) => join(output, name)
  const unique = new Set()
  async function run(kind, id, fn, width = 1440, theme = 'light') {
    const label = [engine, kind, id].join('-')
    const result = { engine, kind, id, issues: [], captures: [], assertions: 0, ok: false }
    report.checks.push(result)
    const issue = (msg) => {
      if (!result.issues.includes(msg)) result.issues.push(msg)
    }
    const story = kind === 'story'
    const origin = story ? stories : app
    const video = record && kind === 'scenario'
    let context, page, target
    try {
      context = await browser.newContext({
        viewport: { width, height: width <= 800 ? 844 : 900 },
        locale: 'zh-CN',
        timezoneId: 'Asia/Shanghai',
        colorScheme: theme,
        serviceWorkers: 'block',
        recordVideo: video ? { dir: output, size: { width, height: 900 } } : undefined,
      })
      context.setDefaultTimeout(5000)
      await context.route('**/*', (route) => {
        const req = route.request(),
          url = new URL(req.url())
        if (url.origin === origin && ['GET', 'HEAD'].includes(req.method())) return route.continue()
        issue('blocked-network')
        return route.abort()
      })
      await context.routeWebSocket('**/*', (socket) => {
        issue('blocked-websocket')
        socket.close()
      })
      context.on('response', (r) => {
        if (r.status() >= 400) issue('http-' + r.status())
      })
      context.on('requestfailed', (req) => {
        if (!req.failure()?.errorText?.includes('ABORTED')) issue('network-error')
      })
      context.on('weberror', () => issue('page-error'))
      context.on('console', (message) => {
        if (message.type() === 'error') issue('console-error')
      })
      page = await context.newPage()
      page.on('pageerror', () => issue('page-error'))
      const screenshot = async (name) => {
        const file = label + '-' + name + '.png'
        if (!/^[\w-]{1,48}$/.test(name) || unique.has(file))
          throw Error('截图名必须唯一且仅含英文、数字、下划线或连字符')
        unique.add(file)
        await page.screenshot({ path: path(file), animations: 'disabled', timeout: 7000 })
        result.captures.push({ name, file })
        return result.captures.at(-1)
      }
      const audit = async (name, selector) => {
        await settled(page)
        const capture = await screenshot(name)
        if (kind === 'scenario' && config.profile === 'approval' && name !== 'result') {
          capture.state = await page.evaluate((root) => {
            const visible = (selector) =>
              [...document.querySelectorAll(selector)].some((el) =>
                el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
              )
            return {
              width: innerWidth,
              dark: document.querySelector(root)?.getAttribute('data-theme') === 'dark',
              dialog: visible('dialog[open], [role="dialog"], [role="alertdialog"]'),
              menu: visible('[role="menu"], [role="listbox"], [role="combobox"][aria-expanded="true"]'),
            }
          }, themeRoot)
          if (target && capture.state.dialog) capture.target = await target.evaluate((read) => read())
        }
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
          issue(name + ':overflow')
        capture.genericNames = await page.evaluate(genericNames)
        if (capture.genericNames) issue(name + ':generic-name')
        if (selector) {
          capture.text = await page.evaluate(readTextContrast, selector)
          const { count, failures, unresolved } = capture.text
          if (!count) issue(name + ':no-readable-text')
          if (failures.length) issue(name + ':text-contrast')
          if (unresolved.length) issue(name + ':manual-contrast-review')
        }
        if (!(await page.evaluate(() => Boolean(window.axe?.run)))) await page.addScriptTag({ path: axePath })
        capture.axe = await page.evaluate(async () => {
          const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
          const scan = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } })
          const compact = (rows) => rows.map(({ id, nodes }) => ({ id, count: nodes.length }))
          return { violations: compact(scan.violations), incomplete: compact(scan.incomplete) }
        })
        for (const x of capture.axe.violations) issue(name + ':axe/' + x.id)
      }
      const check = (pass, message) => {
        if (pass !== true) {
          const description = typeof message === 'string' ? message.slice(0, 120) : '业务断言失败'
          issue(description)
          throw Error(description)
        }
        result.assertions++
      }
      await timed(
        (async () => {
          if (story) {
            if (!Object.hasOwn(index, id) || index[id]?.type !== 'story') throw Error('missing-story')
            await page.addInitScript(watchStory)
            await page.goto(stories + '/iframe.html?viewMode=story&id=' + encodeURIComponent(id))
          } else {
            if (config.clock) await page.clock.install({ time: new Date(config.clock) })
            await page.goto(app + '/')
            await page.locator(config.ready).waitFor({ state: 'visible' })
            if (config.setTheme) await config.setTheme(page, theme)
            await page.waitForFunction(
              ({ themeRoot, theme }) => {
                const roots = document.querySelectorAll(themeRoot)
                return roots.length === 1 && roots[0].getAttribute('data-theme') === theme
              },
              { themeRoot, theme },
              { timeout: 5000 },
            )
          }
          if (kind === 'scenario' && config.profile === 'approval' && approvalByLayout.queue.includes(id)) {
            const rows = queue?.rows ?? (shell && ':is(' + shell.queue + ') [data-id][aria-pressed]')
            if (rows) target = await page.evaluateHandle(watchApprovalTarget, rows)
          }
          try {
            await fn({ page, id, theme, width, check, audit, screenshot, result, issue })
          } finally {
            // Keep the identifier check even if a project assertion throws first.
            if (kind === 'scenario' && config.profile === 'approval') {
              const missing = approvalEvidence(id, result.captures)
              if (missing) issue(missing)
            }
          }
          if (kind === 'scenario') {
            if (!result.assertions) issue('missing-assertion')
            await audit('result')
          }
        })(),
        kind === 'scenario' ? 45000 : 30000,
        '验收超时',
      )
    } catch (error) {
      issue(errorText(error))
      if (page && !page.isClosed()) {
        const file = label + '-failure.png'
        await page.screenshot({ path: path(file), timeout: 2500 }).then(
          () => result.captures.push({ name: 'failure', file }),
          () => {},
        )
      }
    } finally {
      const clip = page?.video()
      await context?.close()
      if (clip) {
        result.recording = label + '.webm'
        await clip.saveAs(path(result.recording))
        await clip.delete()
      }
      result.ok = !result.issues.length
    }
  }

  for (const width of viewports)
    for (const theme of ['light', 'dark']) {
      await run(
        'screen',
        width + '-' + theme,
        async ({ page, audit, result, issue, screenshot }) => {
          await settled(page)
          const measurement = await page.evaluate(measure, { queue, shell, themeRoot })
          result.measurement = measurement
          measurement.issues.forEach(issue)
          if (measurement.theme !== theme) issue('theme-mismatch')
          if ([1440, 1024, 390, 320].includes(width)) await audit('screen')
          else await screenshot('screen')
          if (!shell) return
          if (width === 1440) {
            await page.locator(shell.expand).click()
            await settled(page)
            const rail = await page.locator(shell.rail).boundingBox()
            const mark = await page.locator(shell.wordmark).boundingBox()
            if (
              !rail ||
              Math.abs(rail.width - 228) > 1 ||
              !mark ||
              Math.abs(mark.width - 67) > 1 ||
              Math.abs(mark.height - 28) > 1
            )
              issue('expanded-rail')
            await audit('expanded', shell.rail)
          }
          if (width === 390) {
            const trigger = page.locator(shell.openNav),
              drawer = page.locator(shell.drawer)
            await trigger.click()
            await drawer.waitFor()
            await audit('drawer', shell.drawer)
            const m = await drawer.evaluate((el) => {
              const cs = getComputedStyle(el)
              return {
                width: el.getBoundingClientRect().width,
                opaque: /^rgb\(/.test(cs.backgroundColor) && cs.opacity === '1',
                focused: el.contains(document.activeElement),
              }
            })
            result.drawer = m
            if (!m.opaque || Math.abs(m.width - 236) > 1 || !m.focused) issue('drawer-shell')
            await page.keyboard.press('Escape')
            await drawer.waitFor({ state: 'hidden' })
            if (!(await trigger.evaluate((el) => el === document.activeElement))) issue('drawer-focus')
            await trigger.click()
            await drawer.waitFor()
            await page.setViewportSize({ width: 1024, height: 900 })
            await drawer.waitFor({ state: 'hidden' })
          }
        },
        width,
        theme,
      )
    }
  for (const [id, scenario] of Object.entries(config.scenarios)) {
    await run('scenario', id, ({ page, check, audit }) => scenario({ page, check, audit }))
  }
  for (const id of config.stories) {
    await run('story', id, async ({ page, check, screenshot, result, issue }) => {
      await page.waitForFunction(
        () =>
          ['finished', 'errored', 'aborted', 'failed'].includes(
            window.__STORYBOOK_PREVIEW__?.currentRender?.phase,
          ) ||
          document.body.classList.contains('sb-show-errordisplay') ||
          document.body.classList.contains('sb-show-nopreview'),
        null,
        { timeout: 12000 },
      )
      await settled(page)
      const current = await page.evaluate(storyState, id)
      result.story = current
      storyIssues(current, id, config.play.includes(id)).forEach(issue)
      if (!(await page.locator('#storybook-root').isVisible())) issue('empty-story')
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
        issue('story-overflow')
      await screenshot('story')
      if (config.checkStory) {
        await config.checkStory({ id, page, check })
        if (!result.assertions) issue('missing-story-assertion')
      }
    })
  }
}
