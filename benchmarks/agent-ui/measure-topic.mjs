// Independent observations for the two supplemental exercises. The fixture is immutable.
// Exercise-specific checks live only here, never in a published package or the product itself.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { serve } from '../../scripts/browser/config.mjs'
import { settle, watchStory, storyState, readTextContrast } from '../../scripts/browser/inspect.mjs'
import { storyIssues } from '../../scripts/browser/run.mjs'
import { portable } from './measure.mjs'

const load = (name) => JSON.parse(readFileSync(name, 'utf8'))
const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first()
const visible = (p, s) => p.getByText(s).filter({ visible: true }).first().waitFor()
const search = (p) => p.getByRole('searchbox', { name: '搜索部署' })
const field = (p) => p.getByRole('textbox', { name: '发布名称', exact: true })
const focused = (node) => node.evaluate((el) => el === document.activeElement)
const text = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ')
const requests = (p) => p.evaluate(() => window.fixtureEvents)
const title = 'indigo-11'
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const snap = (p, out, file) => p.screenshot({ path: join(out, file + '.png') })
const error = (e) =>
  String(e.message ?? e)
    .replace(/\x1b\[[0-9;]*m/g, '')
    .slice(0, 360)
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function observe() {
  window.fixtureEvents = []
  for (const name of ['request', 'submit'])
    window.addEventListener('fixture:' + name, (e) => window.fixtureEvents.push(e.detail))
}

async function query(p, id, data) {
  const q = search(p)
  // Compare the actual ordered rows with service responses, including pages > 1.
  async function expectRows(rows, query = '', page = 1, order) {
    const expected = rows.map((r) => r.id)
    await p.waitForFunction((ids) => {
      const idsOnPage = document.body.innerText.match(/DEP-\d{4}/g) ?? []
      return idsOnPage.join() === ids.join()
    }, expected)
    const last = (await requests(p)).at(-1)
    assert(last && last.query.trim() === query && last.page === page)
    if (order) assert.equal(last.order, order)
    for (const r of rows) {
      const row = p.getByRole('row').filter({ hasText: r.id }).first()
      const label = await row.innerText()
      assert(
        label.includes(r.project) &&
          label.includes(r.environment) &&
          label.replace(r.id, '').includes(String(r.duration)),
      )
    }
  }
  const first = () => expectRows(data.slice(0, 4))
  await first()
  switch (id) {
    case 'I1':
      assert.match((await text(p)).replace(/DEP-\d+/g, ''), /\b12\b/)
      break
    case 'I2':
      await button(p, '下一页').click()
      await expectRows(data.slice(4, 8), '', 2)
      await button(p, '上一页').click()
      await first()
      break
    case 'I3': {
      await button(p, '下一页').click()
      await expectRows(data.slice(4, 8), '', 2)
      await q.fill('arc')
      const items = data.filter((r) => r.project.startsWith('arc'))
      await expectRows(items.slice(0, 4), 'arc')
      await button(p, '下一页').click()
      await expectRows(items.slice(4), 'arc', 2)
      assert.equal(await q.inputValue(), 'arc')
      break
    }
    case 'I4': {
      await button(p, '下一页').click()
      await expectRows(data.slice(4, 8), '', 2)
      const sorted = data.toSorted((a, b) => a.duration - b.duration)
      await button(p, /耗时/).press('Enter')
      await expectRows(sorted.slice(0, 4), '', 1, 'ascending')
      await button(p, /耗时/).press('Enter')
      await expectRows(sorted.toReversed().slice(0, 4), '', 1, 'descending')
      break
    }
    case 'I5':
      await q.fill('retry')
      await visible(p, /查询失败/)
      assert.equal(await q.inputValue(), 'retry')
      await button(p, '重试').press('Enter')
      await expectRows([data[6]], 'retry')
      assert.doesNotMatch(await text(p), /查询失败/)
      break
    case 'I6':
      await q.fill('none-404')
      await visible(p, /没有匹配/)
      assert.doesNotMatch(await text(p), /查询失败/)
      await button(p, '清空查询').press('Enter')
      await first()
      assert.equal(await q.inputValue(), '')
      assert(await focused(q))
      break
    case 'I7':
      await q.fill('arc')
      await p.waitForFunction(() => window.fixtureEvents.some((r) => r.query === 'arc'))
      await p.waitForFunction(
        () =>
          !!document.querySelector('[aria-busy=true],[role=progressbar]') ||
          /加载|查询中|请求中/.test(document.body.innerText),
      )
      await q.fill('worker')
      await expectRows([data[9]], 'worker')
      // The slow response arrives at 650 ms. A stale update must be observed even after fast completion.
      await delay(700)
      assert.deepEqual((await text(p)).match(/DEP-\d{4}/g), [data[9].id])
      break
    case 'I8':
      for (let i = 0; i < 45 && !(await focused(button(p, '下一页'))); i++) await p.keyboard.press('Tab')
      assert(await focused(button(p, '下一页')))
      await p.keyboard.press('Enter')
      await expectRows(data.slice(4, 8), '', 2)
      assert((await overflow(p)) <= 1)
      break
    default:
      throw Error(id)
  }
}
async function review(p, id, data) {
  const [a, b] = data
  const preview = p.getByRole('region', { name: '变更预览', exact: true })
  const edit = async () => {
    await button(p, '编辑配置').click()
    assert.equal(await field(p).inputValue(), a.original.name)
    await field(p).fill(title)
  }
  const previewed = async () => {
    await preview.getByText(title, { exact: false }).first().waitFor()
    assert.equal(
      await preview
        .locator('input:enabled:not([readonly]),textarea:enabled:not([readonly]),[contenteditable=true]')
        .count(),
      0,
    )
  }
  const sent = async () => {
    await edit()
    if (id === 'I8') await previewed()
    const submit = button(p, '送审')
    await submit.click()
    if (id === 'I4') {
      await p.waitForFunction(() => window.fixtureEvents.length > 0)
      const box = await submit.boundingBox()
      if (box) await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    }
    await button(p, '确认变更').waitFor()
    assert.deepEqual(await requests(p), [{ id: a.id, name: title }])
  }
  const select = async (item) => {
    const wide = p
      .locator('a:visible,button:visible,[role=tab]:visible,[role=option]:visible')
      .filter({ hasText: item.project })
      .first()
    if (await wide.isVisible()) await wide.click()
    else {
      const menu = p
        .locator('button[aria-haspopup=menu]:visible,button[aria-haspopup=listbox]:visible')
        .first()
      if (await menu.isVisible()) {
        await menu.click()
        await p.getByText(item.project, { exact: false }).filter({ visible: true }).last().click()
      } else {
        const el = p.locator('select:visible').first()
        const option = el.locator('option').filter({ hasText: item.project }).first()
        await el.selectOption({ label: await option.innerText() })
      }
    }
  }
  switch (id) {
    case 'I1':
      await visible(p, a.logs.at(-1))
      for (const line of a.logs) assert((await text(p)).includes(line))
      await p.getByRole('link', { name: '返回列表' }).click()
      await p.getByRole('link', { name: a.project }).first().click()
      await button(p, '编辑配置').waitFor()
      break
    case 'I2':
      await edit()
      await previewed()
      await button(p, '取消').click()
      await button(p, '编辑配置').waitFor()
      assert((await text(p)).includes(a.original.name))
      assert.deepEqual(await requests(p), [])
      break
    case 'I3':
      await edit()
      await field(p).fill('  ')
      await button(p, '送审').click()
      await p.evaluate(settle)
      assert(await focused(field(p)))
      assert(
        /必填|不能为空|请输入|请填写|不可为空|空格/.test(await text(p)) ||
          (await field(p).getAttribute('aria-invalid')) === 'true',
      )
      assert.deepEqual(await requests(p), [])
      break
    case 'I4':
      await sent()
      break
    case 'I5': {
      await sent()
      const result = await text(p)
      for (const label of ['发布名称', '权重', '自动回退', a.original.name, title, ...a.logs])
        assert(result.includes(label), label)
      assert.match(result, /\b0\b/)
      assert.match(result, /false|否|关闭|不启用|禁用|未开启/i)
      assert.match(result, /未设置|未配置|未指定|无值|未定义|[—–]|null/)
      break
    }
    case 'I6':
    case 'I8':
      await sent()
      await select(b)
      await visible(p, b.logs.at(-1))
      assert.equal(await button(p, '确认变更').isVisible(), false)
      if (id === 'I8') assert((await overflow(p)) <= 1)
      else {
        await select(a)
        await button(p, '确认变更').waitFor()
        assert((await text(p)).includes(title))
      }
      break
    case 'I7': {
      await sent()
      const open = button(p, '确认变更')
      const modal = p.getByRole('dialog', { name: /\S/ }).first()
      await open.press('Enter')
      await modal.waitFor()
      await p.keyboard.press('Escape')
      await modal.waitFor({ state: 'hidden' })
      await p.evaluate(settle)
      assert(await focused(open))
      await open.click()
      await button(modal, '确认提交').click()
      await modal.waitFor({ state: 'hidden' })
      await visible(p, /已确认变更/)
      await p.evaluate(settle)
      assert(!(await open.isVisible()))
      assert(
        await p.evaluate(
          () =>
            document.activeElement !== document.body &&
            document.activeElement.innerText?.includes('已确认变更'),
        ),
      )
      break
    }
    default:
      throw Error(id)
  }
}

async function view(p, plan, theme, axe) {
  await p.getByRole('heading', { level: 1, name: plan.title }).first().waitFor()
  if (plan.id === 'query-01') await visible(p, /DEP-7700/)
  await p.evaluate(settle)
  const frame = await p.evaluate(
    ({ theme }) => {
      const h = document.querySelector('h1,[role=heading][aria-level="1"]')
      const box = h?.getBoundingClientRect()
      const root = h?.closest('[data-theme]')
      const ctx = document.createElement('canvas').getContext('2d')
      const brightness = (color) => {
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
        return 0.21 * r + 0.72 * g + 0.07 * b
      }
      let surface
      for (let n = h; n; n = n.parentElement) {
        const bg = getComputedStyle(n).backgroundColor
        if (!['rgba(0, 0, 0, 0)', 'transparent'].includes(bg)) {
          surface = brightness(bg)
          break
        }
      }
      const ink = h && brightness(getComputedStyle(h).color)
      const one = document.querySelectorAll('h1,[role=heading][aria-level="1"]').length === 1
      const mode = root?.getAttribute('data-theme')
      const fit =
        box &&
        box.width > 1 &&
        box.left >= -1 &&
        box.right <= innerWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth + 1
      return {
        one,
        mode,
        surface,
        ink,
        fit,
        ok: !!(
          one &&
          mode === theme &&
          fit &&
          (theme === 'light' ? surface > 164 && ink < 127 : surface < 100 && ink > 150)
        ),
      }
    },
    { theme },
  )
  await p.addScriptTag({ path: axe })
  const a11y = await p.evaluate(async () => {
    const r = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    })
    const map = (item) => ({
      id: item.id,
      count: item.nodes.length,
      impact: item.impact,
      selector: item.nodes[0]?.target,
    })
    return { issues: r.violations.map(map), manual: r.incomplete.map(map) }
  })
  const colors = await p.evaluate(readTextContrast, '#root')
  return {
    frame,
    a11y,
    colors: colors.failures,
    regions: await p
      .locator('[data-kijun-region]')
      .evaluateAll((nodes) => [...new Set(nodes.map((n) => n.dataset.kijunRegion))]),
  }
}
async function run(dir, out, protocol, engine) {
  const require = createRequire(join(dir, 'package.json'))
  const plan = load(protocol),
    data = load(join(dir, 'src/deployments.json'))
  const browser = await require('playwright')[engine].launch(
    engine === 'chromium' ? { channel: 'chrome' } : {},
  )
  const server = await serve(join(dir, 'dist'))
  const report = { engine, version: browser.version(), views: [], checks: {} }
  async function visit(url, name, [width, height], theme, fn, story = false) {
    const errors = []
    const context = await browser.newContext({
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      viewport: { width, height },
      colorScheme: theme,
      deviceScaleFactor: 1,
    })
    const p = await context.newPage()
    const result = { name, width, height, theme, errors }
    p.setDefaultTimeout(3300)
    p.on('pageerror', (e) => errors.push(error(e)))
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url())
      return u.origin === new URL(url).origin || ['blob:', 'data:'].includes(u.protocol)
        ? r.continue()
        : r.abort()
    })
    try {
      await p.addInitScript(story ? watchStory : observe)
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 })
      await fn(p, result)
    } catch (e) {
      errors.push(error(e))
    } finally {
      try {
        if (!story) result.requests = await requests(p)
        await snap(p, out, name)
      } catch (e) {
        errors.push(error(e))
      }
      await context.close()
    }
    result.ok = !errors.length
    return result
  }
  try {
    for (const viewport of plan.viewports)
      for (const theme of plan.themes) {
        report.views.push(
          await visit(server.url, viewport[0] + '-' + theme, viewport, theme, async (p, result) => {
            Object.assign(result, await view(p, plan, theme, require.resolve('axe-core/axe.min.js')))
          }),
        )
      }
    for (let i = 1; i <= 8; i++) {
      const id = 'I' + i
      report.checks[id] = await visit(
        server.url,
        id,
        i === 8 ? [390, 844] : [1440, 900],
        i === 8 ? 'dark' : 'light',
        async (p) => {
          await (plan.id === 'query-01' ? query : review)(p, id, data)
          await p.evaluate(settle)
        },
      )
    }
    if (existsSync(join(dir, 'storybook-static/index.json'))) {
      const stories = await serve(join(dir, 'storybook-static'))
      try {
        report.story = await visit(
          stories.url + '/iframe.html?id=' + plan.story + '&viewMode=story',
          'story',
          [1440, 900],
          'light',
          async (p, r) => {
            await p.waitForFunction(
              () =>
                ['finished', 'failed', 'errored', 'aborted'].includes(
                  window.__STORYBOOK_PREVIEW__?.currentRender?.phase,
                ),
              null,
              { timeout: 15000 },
            )
            await p.evaluate(settle)
            r.observed = await p.evaluate(storyState, plan.story)
            assert.deepEqual(storyIssues(r.observed, plan.story, true), [])
            assert(await p.locator('#storybook-root').isVisible())
          },
          true,
        )
      } finally {
        await stories.close()
      }
    }
    if (engine === 'chromium') {
      try {
        portable(dir, join(out, 'page.html'))
      } catch (e) {
        report.portableError = error(e)
      }
    }
    writeFileSync(join(out, 'measured.json'), JSON.stringify(report, null, 2) + '\n')
  } finally {
    await browser.close()
    await server.close()
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await run(...process.argv.slice(2))
