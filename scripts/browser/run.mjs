import { contracts, isExplicit, migration, queueRows, resolvePage, selectorsFor } from './contracts.mjs'
import { inspectPage, inspectExpanded, queueReturn, resizeFrame, accountMenu, probeConfig } from './page.mjs'
import { join } from 'node:path'
import {
  measure,
  readTextContrast,
  settle,
  watchStory,
  storyState,
  genericNames,
  focusIssues,
  watchRenders,
} from './inspect.mjs'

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

// React's development warning starts after 50 renders in a row, so use the same limit. Loops that go
// through a timer or a request break the chain. An animation renders up to 120 times a second and a
// repeating timer up to 250, so more than 600 while nobody touches the page is a loop as well.
const longest = 50
const signal = 'kijun:render-loop '
export const endless = ({ chain, count, seconds }) => chain > longest || (count > 50 && count / seconds > 600)
export const renderLoop =
  'render-loop 表示没有操作时页面仍在不停重渲染。常见原因是 effect 更新了状态，依赖里又有每次渲染都新建的对象或数组。先用开发模式打开同一页面，查看控制台里 React 的警告。修法见 docs/10-agent-implementation.md 的「页面停不下来」。'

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

export async function runEngine(
  browser,
  engine,
  { config, app, stories, output, record, axePath, report, index },
) {
  const { themeRoot = 'html' } = config
  const declared = isExplicit(config) ? resolvePage(config) : undefined
  const shell = declared?.frame === 'app' ? selectorsFor(declared) : config.shell
  const queue =
    declared?.frame === 'app' && declared.content === 'queue'
      ? { ...config.queue, rows: queueRows }
      : config.queue
  const viewports =
    shell || queue || declared
      ? [1440, 1280, 1024, 951, 950, 801, 800, 540, 390, 320]
      : [1440, 1024, 390, 320]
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
    let context, page
    const renders = async () => {
      if (!page || page.isClosed()) return
      return timed(
        page.evaluate(() => window.__kijunRenders),
        2000,
        '页面没有响应',
      ).catch(() => undefined)
    }
    const checkRenders = (seen, count = 0, seconds = 1) => {
      if (!seen) return
      const idle = Math.max(result.renders?.idle ?? 0, Math.round(count / seconds))
      result.renders = { commits: seen.commits, chain: seen.chain, idle }
      if (!endless({ chain: seen.chain, count, seconds })) return
      issue('render-loop')
      if (!report.warnings.includes(renderLoop)) report.warnings.push(renderLoop)
    }
    try {
      context = await browser.newContext({
        viewport: {
          width,
          height: width <= contracts.sizes.mobileMax ? 844 : shell && [951, 1024].includes(width) ? 720 : 900,
        },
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
        if (message.type() === 'debug' && message.text().startsWith(signal))
          checkRenders(JSON.parse(message.text().slice(signal.length)))
      })
      page = await context.newPage()
      page.on('pageerror', () => issue('page-error'))
      const screenshot = async (name) => {
        const file = label + '-' + name + '.png'
        if (!/^[\w-]{1,48}$/.test(name) || unique.has(file))
          throw Error('截图名必须唯一且仅含英文、数字、下划线或连字符')
        unique.add(file)
        // Nobody operates the page while it is captured, so any render in between is its own doing.
        // WebKit captures in about 10ms, too short to tell a loop from an animation.
        const before = await renders()
        const started = performance.now()
        await Promise.all([
          page.screenshot({ path: path(file), animations: 'disabled', timeout: 7000 }),
          page.waitForTimeout(100),
        ])
        const seconds = (performance.now() - started) / 1000
        const after = await renders()
        checkRenders(after, before && after ? after.commits - before.commits : 0, seconds)
        result.captures.push({ name, file })
        return result.captures.at(-1)
      }
      const audit = async (name, selector) => {
        await settled(page)
        const capture = await screenshot(name)
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
          issue(name + ':overflow')
        capture.focusIssues = await page.evaluate(focusIssues)
        for (const failure of capture.focusIssues) issue(name + ':' + failure)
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
          const description = typeof message === 'string' ? message.slice(0, 120) : '场景断言失败'
          issue(description)
          throw Error(description)
        }
        result.assertions++
      }
      await timed(
        (async () => {
          // The mocked clock ticks through the real timers, so watch renders after it is in place.
          if (!story && config.clock) await page.clock.install({ time: new Date(config.clock) })
          await page.addInitScript(watchRenders, { longest, signal })
          if (story) {
            if (!Object.hasOwn(index, id) || index[id]?.type !== 'story') throw Error('missing-story')
            await page.addInitScript(watchStory)
            await page.goto(stories + '/iframe.html?viewMode=story&id=' + encodeURIComponent(id))
          } else {
            await page.goto(app + (config.route ?? '/'))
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
          await fn({ page, id, theme, width, check, audit, screenshot, result, issue })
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
      checkRenders(await renders())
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
          const hasShell = await page.locator('[data-kijun-region="app"]').count()
          const plan = declared ?? (shell && hasShell ? resolvePage('shell') : undefined)
          if (!declared && shell && !hasShell && !report.warnings.includes(migration))
            report.warnings.push(migration)
          const params = plan && probeConfig(plan)
          const store = (id, state, observed) => {
            const entry = { id, state, ...observed }
            result.probes ??= []
            result.probes.push(entry)
            if (!entry.ok) issue(state + ':' + id)
          }
          if (
            plan?.frame === 'app' &&
            width > contracts.sizes.mobileMax &&
            (await page.locator('[data-kijun-region="collapse"]').isVisible())
          ) {
            const initial = await page.evaluate(inspectExpanded, params)
            store('app-toggle', 'initial', initial)
            await page.locator('[data-kijun-region="collapse"]').press('Enter')
            await settled(page)
          }
          const measurement = await page.evaluate(measure, {
            queue,
            shell,
            themeRoot,
            sizes: contracts.sizes,
          })
          result.measurement = measurement
          measurement.issues.forEach(issue)
          if (measurement.theme !== theme) issue('theme-mismatch')
          if ([1440, 1024, 390, 320].includes(width)) await audit('screen')
          else await screenshot('screen')
          if (plan) {
            const checks = await page.evaluate(inspectPage, params)
            for (const [id, state] of Object.entries(checks)) store(id, 'screen', state)
            if (checks['account-menu']?.ok && [1440, 320].includes(width)) {
              store('account-menu', 'opened', await accountMenu(page, screenshot))
            }
            if (plan.content === 'queue' && plan.frame === 'app' && [951, 1024].includes(width)) {
              store('queue-return', 'end', await queueReturn(page, params.shell, { capture: screenshot }))
            }
          }
          if (!shell) return
          if (width === 1440) {
            await page.locator(shell.expand).click()
            await settled(page)
            const rail = await page.locator(shell.rail).boundingBox()
            const mark = await page.locator(shell.wordmark).boundingBox()
            if (
              !rail ||
              Math.abs(rail.width - contracts.sizes.expanded) > 1 ||
              !mark ||
              Math.abs(mark.width - 67) > 1 ||
              Math.abs(mark.height - 28) > 1
            )
              issue('expanded-rail')
            await audit('expanded', shell.rail)
            if (plan) {
              const open = await page.evaluate(inspectExpanded, params)
              store('app-toggle', 'expanded', { ...open, ok: open.ok && open.focus })
              store('app-toggle', 'resized', await resizeFrame(page, params.shell))
              await screenshot('collapsed')
            }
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
            if (!m.opaque || Math.abs(m.width - contracts.sizes.drawer) > 1 || !m.focused)
              issue('drawer-shell')
            await page.keyboard.press('Escape')
            await drawer.waitFor({ state: 'hidden' })
            if (!(await trigger.evaluate((el) => el === document.activeElement))) issue('drawer-focus')
            await trigger.click()
            await drawer.waitFor()
            await page.setViewportSize({ width: 1024, height: 900 })
            await drawer.waitFor({ state: 'hidden' })
            await settled(page)
            if (plan) {
              const focus = await page.evaluate(() =>
                ['collapse', 'expand'].includes(document.activeElement.getAttribute('data-kijun-region')),
              )
              store('app-frame', 'breakpoint', { ok: focus, focus })
            }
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
