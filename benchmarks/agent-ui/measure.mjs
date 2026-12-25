import { scan, scrollTiming } from './diagnostics.mjs'
// Offline measurement. Never import a consumer's browser config into the evaluator.
import { parse } from '@babel/parser'
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, join, basename, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { measure, settle, readTextContrast, watchStory, storyState } from '../../scripts/browser/inspect.mjs'
import { storyIssues } from '../../scripts/browser/run.mjs'
import { serve } from '../../scripts/browser/config.mjs'

const text = (f) => readFileSync(f, 'utf8')
const one = (p, role, name) => p.getByRole(role, { name, exact: true }).first()
const btn = (p, name) => one(p, 'button', name)
const focus = (loc) => loc.evaluate((el) => el === document.activeElement)
const inside = (loc) => loc.evaluate((el) => el.contains(document.activeElement))
const tick = (p) => p.evaluate(settle)
const msg = (e) =>
  String(e.message ?? e)
    .replace(/\x1b\[[0-9;]*m/g, '')
    .split('\n')
    .slice(0, 4)
    .join('\n')
    .slice(0, 600)
const rowSelector = 'button[data-id][aria-pressed]'
const modal = 'dialog[open], [role="dialog"][aria-modal=true]'
const term = '数据不存在-999'
const title = '部署记录'
const nav = '展开导航'
const dark = '切换主题'
const launch = '重新部署'
const note = '部署备注'
const first = 'DEP-2481'
const second = 'DEP-2480'
const logEnd = '健康检查超时，已回滚'
const states = ['成功', '失败', '运行中', '已取消']

export function selectors(source) {
  const ast = parse(source, { sourceType: 'module' })
  const bindings = new Map()
  const pick = (e, depth = 0) => {
    if (!e || depth > 10) return
    if (e.type === 'StringLiteral') return e.value
    if (e.type === 'TemplateLiteral' && !e.expressions.length) return e.quasis[0].value.cooked
    if (e.type === 'Identifier') return pick(bindings.get(e.name), depth + 1)
    if (e.type === 'ObjectExpression') {
      return Object.fromEntries(
        e.properties
          .filter((prop) => prop.type === 'ObjectProperty' && !prop.computed)
          .map((q) => [q.key.name ?? q.key.value, pick(q.value, depth + 1)]),
      )
    }
  }
  const nodes = ast.program.body
  for (const node of nodes)
    if (node.type === 'VariableDeclaration' && node.kind === 'const')
      for (const decl of node.declarations) bindings.set(decl.id.name, decl.init)
  const obj = pick(nodes.find((node) => node.type === 'ExportDefaultDeclaration')?.declaration)
  return {
    shell: obj?.shell,
    themeRoot: obj?.themeRoot || '[data-theme]',
    queue: { rows: obj?.queue?.rows || rowSelector, statuses: states },
  }
}

// No rebuilt runtime logic. Embed Vite's CSS, module and assets to allow direct file opening.
export function portable(root, target) {
  const dir = join(root, 'dist')
  const names = readdirSync(join(dir, 'assets'))
  const asset = (ext) => {
    const hits = names.filter((n) => n.endsWith(ext))
    assert.equal(hits.length, 1, 'Expected a single ' + ext + ' bundle')
    return text(join(dir, 'assets', hits[0]))
  }
  const mime = {
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.webp': 'image/webp',
  }
  function embed(s) {
    const name = basename(s.split(/[?#]/)[0]),
      type = mime[extname(name)]
    assert(type, 'Unknown asset: ' + s)
    return (
      'data:' +
      type +
      ';base64,' +
      readFileSync(join(dir, names.includes(name) ? 'assets' : '', name)).toString('base64')
    )
  }
  const css = asset('.css').replace(/url\((?:['"])?([^\s)"']+)(?:['"])?\)/g, (v, u) =>
    /^(data:|#)/.test(u) ? v : 'url("' + embed(u) + '")',
  )
  let js = asset('.js').replaceAll(/<\/script/gi, '<\\/script')
  for (const n of names)
    if (mime[extname(n)] && js.includes('/assets/' + n)) js = js.replaceAll('/assets/' + n, embed(n))
  const html = text(join(dir, 'index.html'))
    .replace(/<link rel="icon"[^>]*>/, () => '<link rel="icon" href="' + embed('kijun-icon.svg') + '">')
    .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
    .replace(/<script type="module"[^>]+><\/script>/, () => '<script type="module">' + js + '</script>')
  assert(!/<(script|link) [^>]*(?:src|href)="(?:\/|\.\/|http)/.test(html))
  writeFileSync(target, html)
}

async function waitFor(p) {
  await p.locator('#root').locator('button:visible').first().waitFor({ state: 'visible' })
  await tick(p)
}
async function single(browser, url, viewport, theme, fn, record) {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    deviceScaleFactor: 1,
    ...(record ? { recordVideo: { dir: record, size: viewport } } : {}),
  })
  const page = await context.newPage()
  const errors = []
  page.setDefaultTimeout(2600)
  page.on('pageerror', (err) => errors.push(msg(err)))
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    if (u.origin === new URL(url).origin || ['data:', 'blob:'].includes(u.protocol)) return route.continue()
    return route.abort()
  })
  try {
    if (url.includes('iframe.html')) await page.addInitScript(watchStory)
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 })
    if (!url.includes('iframe.html')) await waitFor(page)
    return await fn(page, errors)
  } finally {
    await context.close()
  }
}

async function appearance(page, s) {
  const details = await page.evaluate(measure, s)
  const css = await page.evaluate(({ shell, themeRoot }) => {
    const panel = document.querySelector(shell.panel)
    function bg(el) {
      while (el) {
        const val = getComputedStyle(el).backgroundColor
        if (val.startsWith('rgb(')) return val
        el = el.parentElement
      }
      return null
    }
    const title = (scope) => {
      const el = document.querySelector(scope)?.querySelector('h1,h2,[role="heading"]')
      if (!el) return null
      const cs = getComputedStyle(el)
      return {
        text: el.innerText,
        px: parseFloat(cs.fontSize),
        weight: cs.fontWeight,
        tag: el.tagName,
        list: cs.getPropertyValue('--ah-type-list').trim(),
        object: cs.getPropertyValue('--ah-type-title').trim(),
      }
    }
    return {
      // Diagnostics only. Typography never changes the preregistered score.
      headings: { queue: title(shell.queue), panel: title(shell.panel) },
      bg: bg(panel),
      fg: panel ? getComputedStyle(panel).color : null,
      theme: document.querySelector(themeRoot)?.getAttribute('data-theme'),
      label: document.title,
      rows: [...document.querySelectorAll('button[data-id][aria-pressed]')].length,
      doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    }
  }, s)
  const contrast = await page.evaluate(readTextContrast, '#root')
  const axe = await page.evaluate(async () => {
    const res = await window.axe.run(document, {
      runOnly: { type: 'rule', values: ['color-contrast'] },
    })
    const counts = (g) =>
      g.map((v) => ({
        id: v.id,
        count: v.nodes.length,
        targets: v.nodes.map((n) => n.target),
      }))
    return {
      violations: counts(res.violations),
      manual: counts(res.incomplete),
    }
  })
  return { ...details, css, axe, contrast }
}

export function visualRules(m, theme, w) {
  const themeOk = (rgb, bright) => {
    const parts = rgb?.match(/\d+/g)
    return parts?.length === 3 && parts.reduce((a, b) => a + Number(b), 0) > 3 * 127 === bright
  }
  const geometry = m.issues.filter(
    (i) => i.startsWith('shell-') && !['shell-header-clipped', 'shell-document-scroll'].includes(i),
  )
  const crop = m.issues.filter((i) => !geometry.includes(i))
  if (!m.queue?.rows || m.queue.labels < m.queue.rows) crop.push('unmeasured-status')
  if (w <= 800 && !m.openNav) geometry.push('unreachable-navigation')
  const bad = []
  if (m.theme !== theme) bad.push('initial-theme')
  if (!themeOk(m.css.bg, theme === 'light')) bad.push('surface')
  if (!themeOk(m.css.fg, theme === 'dark')) bad.push('foreground')
  if (m.axe.violations.length || m.contrast.failures.length) bad.push('contrast')
  return {
    [w === 1440 ? 'V1' : w > 950 ? 'V2' : 'V3']: geometry,
    V4: crop,
    V5: bad,
  }
}

async function search(page) {
  const box = page.getByLabel('搜索部署', { exact: true }).first()
  await box.waitFor()
  return box
}
async function tabTo(p, loc, limit = 50) {
  for (let i = 0; i < limit; i++) {
    if (await focus(loc)) return
    await p.keyboard.press('Tab')
  }
  assert.fail('Tab 未到达目标')
}
async function modalForm(p) {
  const dialog = p.locator(modal).first()
  const trigger = btn(p, launch)
  await trigger.focus()
  await trigger.press('Enter')
  await dialog.waitFor()
  await tick(p)
  return { dialog, trigger }
}

export async function interact(key, p, s, obs, capture = async () => {}) {
  const rail = p.locator(s.shell.rail).first()
  const panel = p.locator(s.shell.panel).first()
  const queue = p.locator(s.shell.queue).first()
  const rows = queue.locator(rowSelector)
  if (key === 'I1') {
    const box = await search(p)
    await tabTo(p, box)
    obs.focus = await box.evaluate((el) => {
      for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) {
        const cs = getComputedStyle(e)
        if (
          (parseFloat(cs.outlineWidth) > 0 &&
            cs.outlineStyle !== 'none' &&
            cs.outlineColor !== 'rgba(0, 0, 0, 0)') ||
          cs.boxShadow !== 'none'
        )
          return { visible: true, outline: cs.outline, shadow: cs.boxShadow }
      }
      return { visible: false }
    })
    obs.before = await rows.count()
    await box.fill(term)
    await tick(p)
    obs.empty = [await rows.count(), (await queue.innerText()).trim().slice(-155)]
    await capture(p, 'empty')
    await box.fill('')
    await tick(p)
    obs.after = await rows.count()
    assert(obs.focus.visible, '键盘焦点无可见指示')
    assert(
      obs.before > 0 &&
        obs.after === obs.before &&
        obs.empty[0] === 0 &&
        /没有|无|未|空|找不到|试试|换一|0 条/.test(obs.empty[1]),
      '搜索、空态与恢复',
    )
  }
  if (key === 'I2') {
    const current = async (idx, id) => {
      const r = rows.nth(idx)
      const f = await focus(r),
        selected = (await r.getAttribute('aria-pressed')) === 'true'
      const matched = (await panel.innerText()).includes(id)
      const outcome = { f, selected, matched, id }
      obs[id] = outcome
      assert(f && selected && matched, '焦点、选择与详情不同步 ' + id)
    }
    await rows.first().focus()
    await p.keyboard.press('ArrowDown')
    await tick(p)
    await current(1, second)
    await p.keyboard.press('ArrowUp')
    await tick(p)
    await current(0, first)
  }
  if (key === 'I3') {
    const pos = async () => [
      await rail.boundingBox(),
      await queue.boundingBox(),
      await p.evaluate(() => scrollY),
    ]
    obs.before = await pos()
    const end = panel.getByText(logEnd, { exact: false }).last()
    await end.waitFor({ state: 'attached' })
    const state = async () =>
      end.evaluate((el) => {
        let e = el
        const scrolls = []
        while (e) {
          const cs = getComputedStyle(e)
          if (e.clientHeight > 0 && e.scrollHeight > e.clientHeight + 1 && /scroll|auto/.test(cs.overflowY))
            scrolls.push({
              name: e.tagName,
              top: e.scrollTop,
              max: e.scrollHeight - e.clientHeight,
              tab: e.tabIndex,
            })
          e = e.parentElement
        }
        const range = document.createRange()
        range.selectNodeContents(el)
        const r = range.getBoundingClientRect()
        const point = document.elementFromPoint(Math.max(0, r.x + 4), r.bottom - 5)
        return {
          y: r.bottom,
          scrolls,
          endReached: r.bottom <= innerHeight + 1 && r.bottom > 1 && (point === el || el.contains(point)),
        }
      })
    obs.start = await state()
    // Locate a user-reachable scroll context, without injecting a tabindex or setting scrollTop.
    let reachable = false
    for (let i = 0; i < 50; i++) {
      await p.keyboard.press('Tab')
      if (
        await end.evaluate((el) => {
          let e = el
          while (e) {
            if (
              e.contains(document.activeElement) &&
              e.scrollHeight > e.clientHeight + 1 &&
              /scroll|auto/.test(getComputedStyle(e).overflowY) &&
              e !== document.documentElement
            )
              return true
            e = e.parentElement
          }
          return false
        })
      ) {
        reachable = true
        break
      }
    }
    obs.reachable = reachable
    for (let i = 0; i < 10; i++) {
      await p.keyboard.press('PageDown')
      await p.waitForTimeout(185)
      if ((await state()).endReached) break
    }
    obs.end = await state()
    obs.after = await pos()
    await capture(p, 'scroll-' + p.viewportSize().width)
    assert(
      reachable &&
        obs.end.endReached &&
        obs.end.scrolls.some((m) => m.top > 0) &&
        JSON.stringify(obs.after) === JSON.stringify(obs.before),
      '详情末行不可用键盘到达或带动了外层',
    )
  }
  if (key === 'I4') {
    const width = async () => Math.round((await rail.boundingBox())?.width || 0)
    await btn(p, nav).click()
    await tick(p)
    obs.start = await width()
    const h = p.getByRole('separator').and(p.locator('[aria-valuenow]')).first()
    await h.focus()
    await h.press('ArrowRight')
    await tick(p)
    obs.next = await width()
    await capture(p, 'expanded')
    await btn(p, '收起导航').click()
    await tick(p)
    obs.closed = await width()
    assert(
      obs.start >= 200 && obs.start <= 312 && obs.next > obs.start && obs.next <= 312 && obs.closed === 60,
      '导航展开、调宽与收起',
    )
  }
  if (key === 'I5') {
    const trigger = p.locator(s.shell.openNav).first()
    const drawer = p.locator(s.shell.drawer).first()
    await trigger.focus()
    await trigger.press('Enter')
    await drawer.waitFor()
    await tick(p)
    obs.open = await drawer.evaluate((el) => ({
      bg: getComputedStyle(el).backgroundColor,
      opacity: getComputedStyle(el).opacity,
      width: el.getBoundingClientRect().width,
      focused: el.contains(document.activeElement),
    }))
    await capture(p, 'drawer')
    await p.keyboard.press('Escape')
    await drawer.waitFor({ state: 'hidden' })
    obs.restored = await focus(trigger)
    await trigger.click()
    await drawer.waitFor()
    await p.setViewportSize({ width: 1024, height: 768 })
    await drawer.waitFor({ state: 'hidden' })
    await tick(p)
    obs.remains = await p.locator('dialog[open], [inert]').count()
    assert(
      /^rgb\(/.test(obs.open.bg) &&
        obs.open.opacity === '1' &&
        Math.abs(obs.open.width - 236) <= 1 &&
        obs.open.focused &&
        obs.restored &&
        !obs.remains,
      '抽屉不透明、焦点与跨断点',
    )
  }
  if (key === 'I6') {
    const box = await search(p)
    await box.fill('console-web')
    const modes = []
    for (let i = 0; i < 3; i++) {
      if (i) await btn(p, dark).click()
      await tick(p)
      modes.push(await p.locator(s.themeRoot).first().getAttribute('data-theme'))
    }
    obs.modes = modes
    assert(
      modes.join() === 'light,dark,light' && (await box.inputValue()) === 'console-web',
      '主题或搜索状态丢失',
    )
  }
  if (key === 'I7') {
    const { trigger, dialog } = await modalForm(p)
    obs.named = await p
      .getByRole('dialog', { name: /\S+/ })
      .or(p.getByRole('alertdialog', { name: /\S+/ }))
      .count()
    obs.focused = await inside(dialog)
    await capture(p, 'dialog')
    obs.tabs = []
    for (const k of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
      await p.keyboard.press(k)
      obs.tabs.push(await inside(dialog))
    }
    await p.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    obs.restored = await focus(trigger)
    assert(obs.named > 0 && obs.focused && obs.tabs.every(Boolean) && obs.restored, '名称、焦点或 Esc 还焦')
  }
  if (key === 'I8') {
    const { dialog, trigger } = await modalForm(p)
    const input = one(dialog, 'textbox', note)
    const draft = '待核对窗口'
    await input.fill(draft)
    await p.mouse.click(5, 5)
    await tick(p)
    obs.backdropClosed = !(await dialog.isVisible())
    if (!obs.backdropClosed) await btn(dialog, '取消').click()
    await dialog.waitFor({ state: 'hidden' })
    await trigger.click()
    await dialog.waitFor()
    obs.retained = await one(dialog, 'textbox', note).inputValue()
    assert.equal(obs.retained, draft, '取消后丢失草稿')
  }
}

async function business(page, s) {
  // No business assertions feed the weighted score.
  const panel = page.locator(s.shell.panel).first()
  const text = await panel.innerText()
  const result = {
    title: (await page.locator('body').innerText()).includes(title),
    rows: await page.locator(rowSelector).count(),
    initial: text.includes(first),
    lastLine: text.includes(logEnd),
  }
  try {
    const { dialog } = await modalForm(page)
    await one(dialog, 'textbox', note).fill('本地回执验收')
    const submit = dialog.getByRole('button', { name: /确认|提交|立即|重新部署|确定/ }).last()
    result.submit = await submit.innerText()
    await submit.click()
    await dialog.waitFor({ state: 'hidden' })
    await tick(page)
    const body = await page.locator('body').innerText()
    result.feedback = body
      .split('\n')
      .filter((s) => /已提交|已创建|已发起|已安排|已触发|已重新|已加入|已发送|请求|回执|本地回执验收/.test(s))
      .slice(0, 5)
  } catch (e) {
    result.error = msg(e)
  }
  return result
}

async function story(browser, dir, id, out) {
  const server = await serve(join(dir, 'storybook-static'))
  try {
    return await single(
      browser,
      server.url + '/iframe.html?id=' + id + '&viewMode=story',
      { width: 1440, height: 900 },
      'light',
      async (p, errors) => {
        await p.waitForFunction(
          () =>
            ['failed', 'finished', 'errored', 'aborted'].includes(
              window.__STORYBOOK_PREVIEW__?.currentRender?.phase,
            ),
          null,
          { timeout: 15000 },
        )
        await tick(p)
        const observed = await p.evaluate(storyState, id)
        const issues = storyIssues(observed, id, true)
        if (!(await p.locator('#storybook-root').isVisible())) issues.push('empty-story')
        await p.screenshot({ path: join(out, 'story.png') })
        return { id, observed, issues, errors }
      },
    )
  } finally {
    await server.close()
  }
}

export async function check(dir, out, plan, engine = 'chromium', full = true) {
  const require = createRequire(join(dir, 'package.json'))
  const playwright = require('playwright')
  const browser = await playwright[engine].launch({
    ...(engine === 'chromium' ? { channel: 'chrome' } : {}),
    headless: true,
  })
  const report = {
    engine,
    version: browser.version(),
    views: [],
    routes: [],
    full,
  }
  const server = await serve(join(dir, 'dist'))
  const capture = async (p, name) => p.screenshot({ path: join(out, name + '.png') })
  try {
    const cfg = join(dir, 'kijun.browser.mjs')
    const s = selectors(existsSync(cfg) ? text(cfg) : '')
    if (!s.shell) throw Error('Shell mapping unavailable. Establish the DOM mapping before scoring.')
    report.selectors = s
    for (const [width, height] of full ? plan.viewports : [plan.viewports[0], plan.viewports.at(-1)]) {
      for (const theme of plan.themes) {
        const view = await single(browser, server.url, { width, height }, theme, async (p, errors) => {
          await p.addScriptTag({
            path: require.resolve('axe-core/axe.min.js'),
          })
          const m = await appearance(p, s)
          if (width <= 800) {
            const trigger = p.locator(s.shell.openNav).first()
            const b = await trigger.boundingBox()
            m.openNav = !!(
              b &&
              b.x >= -1 &&
              b.x + b.width <= width + 1 &&
              b.y >= -1 &&
              b.y + b.height <= height + 1 &&
              (await trigger.isEnabled())
            )
          }
          m.rules = visualRules(m, theme, width)
          m.errors = errors
          m.file = theme + '-' + width + '.png'
          m.expected = theme
          await p.screenshot({ path: join(out, m.file) })
          return m
        })
        report.views.push(view)
      }
    }
    for (const key of Object.keys(plan.scoring).filter((k) => k.startsWith('I'))) {
      for (const width of key === 'I5' ? [390] : key === 'I3' ? [1440, 1024, 951] : [1440]) {
        const height = plan.viewports.find((v) => v[0] === width)[1]
        const data = { key, width, observation: {} }
        await single(browser, server.url, { width, height }, 'light', async (p, errors) => {
          try {
            await interact(key, p, s, data.observation, capture)
            data.ok = true
          } catch (e) {
            data.ok = false
            data.error = msg(e)
            await capture(p, 'failure-' + key + '-' + width).catch(() => {})
          }
          data.errors = errors
        })
        report.routes.push(data)
      }
    }
    if (full) {
      // These probes are diagnostic only and run after the measured interactions.
      report.diagnostics = { static: scan(dir) }
      try {
        report.diagnostics.scroll = await single(
          browser,
          server.url,
          { width: 1440, height: 900 },
          'light',
          (p) => scrollTiming(p, s.shell.panel),
        )
      } catch (e) {
        report.diagnostics.error = msg(e)
      }
      try {
        report.diagnostics.selection = await single(
          browser,
          server.url,
          { width: 1440, height: 900 },
          'light',
          async (p) => {
            const box = await search(p),
              queue = p.locator(s.shell.queue).first()
            const info = async () => ({
              selected: await queue
                .locator('button[data-id][aria-pressed=true]')
                .evaluateAll((items) => items.map((el) => el.dataset.id)),
              detail: (await p.locator(s.shell.panel).first().innerText()).match(/DEP-\d+/)?.[0] || null,
              focus: await focus(box),
            })
            const path = [await info()]
            for (const term of ['billing-api', 'NO-MATCH-999']) {
              await box.fill(term)
              await tick(p)
              path.push(await info())
            }
            const clear = btn(p, '清除搜索')
            if (await clear.isVisible()) await clear.click()
            else await box.fill('')
            await tick(p)
            return [...path, await info()]
          },
        )
      } catch (e) {
        report.diagnostics.selectionError = msg(e)
      }
      report.business = await single(browser, server.url, { width: 1440, height: 900 }, 'light', (p) =>
        business(p, s),
      )
      if (existsSync(join(dir, 'storybook-static/iframe.html'))) {
        try {
          report.story = await story(browser, dir, plan.story, out)
        } catch (e) {
          report.story = { issues: [msg(e)] }
        }
      }
      const target = join(out, 'page.html')
      portable(dir, target)
      const { pathToFileURL } = await import('node:url')
      report.portable = await single(
        browser,
        pathToFileURL(target).href,
        { width: 1440, height: 900 },
        'light',
        async (p, errors) => {
          const outcome = { errors }
          await interact('I2', p, s, outcome).catch((e) => (outcome.warning = msg(e)))
          outcome.ready = (await p.locator(rowSelector).count()) > 0
          return outcome
        },
      )
    }
  } finally {
    await server.close()
    await browser.close()
  }
  return report
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const [dir, out, plan, engine = 'chromium'] = process.argv.slice(2)
  const result = await check(
    resolve(dir),
    resolve(out),
    JSON.parse(text(plan)),
    engine,
    engine === 'chromium',
  )
  writeFileSync(join(out, 'measured.json'), JSON.stringify(result, null, 2) + '\n')
  console.log(
    engine,
    result.views.length,
    result.routes.filter((i) => !i.ok).map((i) => [i.key, i.width]),
    result.story?.issues,
  )
}
