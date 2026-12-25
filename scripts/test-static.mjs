// Exercise the built manager and cross-document navigation, which isolated CSF tests cannot cover.
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { verifyParity } from './test-parity.mjs'
import { verifyFeedback } from './test-feedback.mjs'
import { verifyInteractions } from './test-interactions.mjs'
import { verifyPageUsage } from './test-page-usage.mjs'
import { verifyPages } from './test-pages.mjs'
import { verifyLibrary } from './test-library.mjs'
import pkg from '../package.json' with { type: 'json' }
import reference from '../tests/focus-reference.json' with { type: 'json' }
import brand from '../src/system/brand.json' with { type: 'json' }

// Deliberately independent from the token compiler. A changed token must not rewrite its own baseline.
async function verifyReference(page, mode, caseName) {
  await page.setViewportSize(reference.viewport)
  await page.locator('.kijun-title .ah-button').waitFor()
  assert.equal(await page.locator('.brand [data-kijun-logo=symbol]').count(), 1)
  assert.equal(await page.locator('.brand svg path').first().getAttribute('d'), brand.path)
  const rail = await page.locator('.side').first().boundingBox()
  const glyph = await page.locator('.brand svg').first().boundingBox()
  assert.ok(Math.abs(rail.x + rail.width / 2 - glyph.x - glyph.width / 2) <= 1, 'Centered Kijun mark')
  const actual = await page.evaluate(async (selectors) => {
    await document.fonts.ready
    const hex = (value) => {
      const match = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
      return match
        ? '#' +
            match
              .slice(1)
              .map((n) => Number(n).toString(16).padStart(2, '0'))
              .join('')
        : value
    }
    return Object.fromEntries(
      selectors.map((selector) => {
        // Keep the reviewed geometry and color fixture unchanged across the v3 class rename.
        const node = document.querySelector(selector.replace(/^\.focus-/, '.kijun-'))
        if (!node) throw new Error('Missing reference element ' + selector)
        const { x, y, width, height } = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return [
          selector,
          {
            x,
            y,
            width,
            height,
            radius: parseFloat(style.borderRadius),
            colors: [hex(style.color), hex(style.backgroundColor)],
          },
        ]
      }),
    )
  }, Object.keys(reference.zones))
  for (const [selector, values] of Object.entries(reference.zones)) {
    for (const [key, expected] of Object.entries(values)) {
      const got = actual[selector][key]
      assert.ok(
        Math.abs(got - expected) <= 0.6,
        caseName + ' ' + selector + ' ' + key + ' expected ' + expected + 'px, got ' + got + 'px',
      )
    }
  }
  for (const [selector, values] of Object.entries(reference.colors)) {
    assert.deepEqual(
      actual[selector].colors,
      values[mode],
      caseName + ' ' + selector + ' foreground/background mismatch',
    )
  }
}

const require = createRequire(import.meta.url)
const chrome =
  process.platform === 'darwin' && existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
const channel = process.env.KIJUN_BROWSER_CHANNEL ?? (chrome ? 'chrome' : undefined)
const server = await preview({
  configFile: false,
  logLevel: 'error',
  build: { outDir: 'storybook-static' },
  preview: { host: '127.0.0.1', port: 0, open: false },
})
const origin = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({ channel, headless: true })
  const context = await browser.newContext({ viewport: { width: 1240, height: 900 }, locale: 'zh-CN' })
  const failures = []
  context.on('page', (p) => {
    p.setDefaultTimeout(12500)
    p.on('pageerror', (e) => failures.push(e.message))
    p.on('console', (message) => {
      if (message.type() === 'error' && /AssertionError|TestingLibraryElementError/.test(message.text()))
        failures.push(message.text())
    })
    p.on('response', (r) => {
      if (r.url().startsWith(origin) && r.status() >= 400) failures.push(r.status() + ' ' + r.url())
    })
  })
  const page = await context.newPage()
  const surface = page.frameLocator('#storybook-preview-iframe')
  const bookmark = await context.newPage()
  await bookmark.goto(origin + '?path=/story/focus-button--default&globals=theme:dark')
  await bookmark
    .frameLocator('#storybook-preview-iframe')
    .locator('#storybook-root .ah-button')
    .first()
    .waitFor()
  const params = new URL(bookmark.url()).searchParams
  assert.equal(params.get('path'), '/story/kijun-button--default')
  assert.match(params.get('globals') ?? '', /theme:dark/)
  await bookmark.goto(origin + 'iframe.html?id=focus-button--secondary&viewMode=story')
  await bookmark.locator('#storybook-root .ah-button').first().waitFor()
  assert.equal(new URL(bookmark.url()).searchParams.get('id'), 'kijun-button--secondary')
  await bookmark.goto(origin + '?path=/story/dsh--home')
  const app = bookmark.frameLocator('#storybook-preview-iframe')
  await app.getByRole('button', { name: '展开侧栏', exact: true }).click()
  const fullMark = app.locator('.brand [data-kijun-logo=wordmark]')
  await fullMark.waitFor()
  assert.equal(await fullMark.locator('path').nth(1).getAttribute('d'), brand.letters)
  assert.equal(await app.locator('.brand svg').count(), 1)
  assert.equal(new URL(bookmark.url()).searchParams.get('path'), '/story/kijun--home')
  const header = bookmark.locator('a img[src^="data:image/svg"]').first()
  await header.waitFor()
  const managerMark = await header.evaluate(async (img) => {
    await img.decode()
    const svg = decodeURIComponent(img.src.slice(img.src.indexOf(',') + 1))
    const group = new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('svg > svg')
    return {
      scale: img.getBoundingClientRect().width / img.naturalWidth,
      width: Number(group.getAttribute('width')),
      height: Number(group.getAttribute('height')),
      viewBox: group.getAttribute('viewBox'),
      paths: Array.from(group.querySelectorAll('path'), (node) => node.getAttribute('d')),
    }
  })
  const { width: markWidth, height: markHeight } = await fullMark.boundingBox()
  assert.deepEqual([markWidth, markHeight], [67, 28])
  assert.deepEqual(managerMark, {
    scale: 1,
    width: markWidth,
    height: markHeight,
    viewBox: brand.wordmarkViewBox,
    paths: [brand.path, brand.letters],
  })
  await bookmark.close()
  async function go(relative) {
    await page.goto(origin + relative, { waitUntil: 'domcontentloaded' })
  }
  async function openSource(name) {
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      surface.getByRole('link', { name, exact: true }).click(),
    ])
    await popup.waitForLoadState('domcontentloaded')
    assert.equal(await popup.locator('html').getAttribute('data-theme'), 'dark', name)
    return popup
  }
  // Check the full path through the manager. Testing just the React story
  // cannot catch a broken search index, Docs deep link or Controls layout.
  await go('')
  await surface.getByRole('heading', { level: 1, name: '介绍', exact: true }).waitFor()
  assert.match(decodeURIComponent(page.url()), /设计规范-介绍--使用规范/)
  await surface.locator('.fd-outline').getByRole('button', { name: '设计资源' }).click()
  assert.equal(await surface.locator('body').evaluate(() => document.activeElement.id), 'fd-resources')
  await surface.locator('.fd-outline button[aria-current=location]').filter({ hasText: '设计资源' }).waitFor()
  await surface.getByRole('link', { name: '实践案例', exact: true }).click()
  await surface.getByRole('heading', { level: 1, name: '实践案例' }).waitFor()
  await surface.frameLocator('.fd-crop iframe').first().locator('main').waitFor()
  await surface.locator('.fd-screen a').first().click()
  await page.waitForURL(/path=\/story\/kijun--approvals/)
  await surface.locator('[data-surface=product] main').waitFor()
  await go('?path=/docs/快速开始--使用规范')
  await surface.getByRole('heading', { name: 'Kijun for React' }).waitFor()
  await surface
    .getByText('npm install --save-exact @douglas-agent/kijun@' + pkg.version, { exact: false })
    .first()
    .waitFor()
  const archive = 'kijun-' + pkg.version + '.tgz'
  const install = surface.locator('.ds-install')
  assert.match(await install.locator('pre').first().innerText(), /npm ci/)
  assert.match(await install.locator('pre').last().innerText(), /kijun init src/)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    install.getByRole('link', { name: '下载组件包 ' + pkg.version }).click(),
  ])
  assert.equal(download.suggestedFilename(), archive)
  assert.ok(readFileSync(await download.path()).equals(readFileSync('storybook-static/bundle/' + archive)))
  await download.delete()
  const zip = 'kijun-react-starter-' + pkg.version + '.zip'
  const [starter] = await Promise.all([
    page.waitForEvent('download'),
    install.getByRole('link', { name: '下载 React 起步模板' }).click(),
  ])
  assert.equal(starter.suggestedFilename(), zip)
  assert.ok(readFileSync(await starter.path()).equals(readFileSync('storybook-static/bundle/' + zip)))
  await starter.delete()
  const skillName = 'kijun-skill-' + pkg.version + '.zip'
  const [skill] = await Promise.all([
    page.waitForEvent('download'),
    install.getByRole('link', { name: '下载 Agent Skill' }).click(),
  ])
  assert.equal(skill.suggestedFilename(), skillName)
  assert.ok(readFileSync(await skill.path()).equals(readFileSync('storybook-static/bundle/' + skillName)))
  await skill.delete()
  await page.getByRole('button', { name: '搜索文档' }).click()
  const search = page.getByRole('combobox', { name: '输入组件名或关键词' })
  await search.fill('配置变更')
  await page.locator('dialog [role=option]').filter({ hasText: '智能体与治理' }).first().waitFor()
  await search.fill('placeholder')
  await page.locator('dialog [role=option]').filter({ hasText: 'Field 文本输入' }).first().waitFor()
  await search.fill('kijun-button--loading')
  await page.locator('dialog [role=option]').filter({ hasText: 'Button / 提交中' }).waitFor()
  await search.fill('Queue')
  await page
    .locator('dialog [role=option][aria-selected=true]')
    .filter({ hasText: 'Queue 对象队列' })
    .waitFor()
  await search.press('Enter')
  const queue = surface.locator('[data-example=kijun-queue--default]')
  await queue.waitFor()
  assert.equal(await page.locator('.kijun-sb-tools nav,.kijun-sb-jumps').count(), 0)
  assert.equal(await surface.locator('.rf-reference > nav').count(), 0)
  const outline = surface.getByRole('button', { name: '本页目录', exact: true })
  await outline.press('ArrowDown')
  await surface.getByRole('menuitem', { name: '属性', exact: true }).click()
  assert.equal(await outline.getAttribute('aria-expanded'), 'false')
  assert.equal(await surface.locator('body').evaluate(() => document.activeElement.id), 'properties')
  await queue.getByRole('button', { name: /优化控制台/ }).click()
  await surface.locator('.ds-controls input[value=web]:checked').waitFor()
  await surface.locator('.ds-controls').getByText('auth', { exact: true }).first().click()
  await queue.locator('button[aria-pressed=true]').filter({ hasText: 'OAuth' }).waitFor()

  await go('?path=/docs/kijun-button--使用规范')
  const example = surface.locator('[data-example=kijun-button--default]')
  await example.getByRole('button', { name: '查看代码' }).click()
  await surface.locator('.ds-controls').getByText('danger', { exact: true }).first().click()
  await example.locator('[data-variant=danger]').waitFor()
  await example.locator('pre').filter({ hasText: 'variant="danger"' }).first().waitFor()
  // Read what the user would copy without changing the system clipboard.
  await example.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__focusCopy = text
        },
      },
    })
  })
  await example.getByRole('button', { name: '复制代码' }).click()
  const copied = await example.evaluate(() => window.__focusCopy)
  assert.equal(copied, await example.locator('pre code.g-syntax').textContent())
  assert.equal(
    await example
      .locator('[data-syntax="attribute"]')
      .filter({ hasText: /^variant$/ })
      .count(),
    1,
  )
  assert.equal(
    await example
      .locator('[data-syntax="literal"]')
      .filter({ hasText: /^"danger"$/ })
      .count(),
    1,
  )
  assert.match(copied, /variant="danger"/)
  assert.ok(copied.includes("from '@douglas-agent/kijun'"))
  await example.getByRole('button', { name: '复制 Story ID' }).click()
  assert.equal(await example.evaluate(() => window.__focusCopy), 'kijun-button--default')
  await example.evaluate(() => {
    delete navigator.clipboard
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined })
  })
  await example.locator('.ds-actions button.ds-copy').first().click()
  const manualCopy = example.getByRole('textbox', { name: '手动复制' })
  assert.equal(await manualCopy.inputValue(), copied)
  await example.getByRole('button', { name: '复制 Story ID' }).click()
  assert.equal(await manualCopy.count(), 1)
  assert.equal(await manualCopy.inputValue(), 'kijun-button--default')
  await example.getByRole('button', { name: '复制代码' }).click()
  assert.equal(await manualCopy.inputValue(), copied)
  await manualCopy.press('Escape')
  await manualCopy.waitFor({ state: 'detached' })
  assert.ok(
    await example.getByRole('button', { name: '复制代码' }).evaluate((el) => el === document.activeElement),
  )
  await example.getByRole('link', { name: '独立调试' }).click()
  await page.waitForURL(/path=\/story\/kijun-button--default/)
  const controls = page.locator('table').filter({ hasText: 'variant' }).first()
  await controls.waitFor()
  const panel = await controls.boundingBox()
  const frame = await page.locator('#storybook-preview-iframe').boundingBox()
  assert.ok(panel.x >= frame.x + frame.width - 1, 'Place component controls beside the canvas')
  assert.equal(await controls.locator('textarea').first().inputValue(), '审查请求')
  await controls.locator('input[value=danger]:checked').waitFor()
  await page.getByRole('button', { name: /版本记录/ }).click()
  await surface.getByRole('heading', { name: '版本记录', level: 1, exact: true }).waitFor()
  await surface.locator('.g-prose h2').filter({ hasText: pkg.version }).waitFor()
  console.log(
    'Kijun · component discovery, Docs, live values, portable example and independent Canvas passed',
  )

  await go('?path=/story/kijun--home')
  await surface.locator('[data-surface=product][data-theme=light] main').waitFor()
  async function checkSidebarSelection() {
    const queue = await surface
      .locator('.queue-item[aria-pressed=true]')
      .first()
      .evaluate(async (el) => {
        // Switching themes can still be interpolating the queue's foreground and fill.
        await Promise.all(el.getAnimations().map((animation) => animation.finished))
        const style = getComputedStyle(el)
        return [style.color, style.backgroundColor]
      })
    const row = page.locator('.sidebar-item[data-item-id="kijun--home"][aria-selected=true]')
    const selected = await row.evaluate((el) => [
      getComputedStyle(el).color,
      getComputedStyle(el, '::before').backgroundColor,
    ])
    assert.deepEqual(selected, queue, 'The Storybook tree must use the product selection colors')
  }
  await checkSidebarSelection()
  const managerLayout = await surface
    .locator('.kijun-view > .ah-split-inner')
    .evaluate((node) => getComputedStyle(node).gridTemplateColumns)
  assert.equal(
    managerLayout.split(' ').length,
    2,
    'The 1240px Storybook review window should retain both columns',
  )
  await page.setViewportSize({ width: 769, height: 820 })
  const historyButton = page.getByRole('button', { name: /版本记录/ })
  await page.waitForSelector('.kijun-sb-tools .kijun-sb-history-icon:visible')
  assert.ok(await historyButton.evaluate((el) => el.getBoundingClientRect().right <= innerWidth))
  await page.setViewportSize(reference.viewport)
  await page.getByRole('button', { name: /切换 Kijun 工作台与管理后台的外观 浅色/ }).click()
  await page.getByText('深色', { exact: true }).last().click()
  await surface.locator('[data-surface=product][data-theme=dark] main').waitFor()
  await checkSidebarSelection()

  await go('?path=/docs/交付-使用-storybook--使用规范&globals=theme:dark')
  await surface.locator('.kijun-docs[data-theme=dark] h1').first().waitFor()
  const rules = await openSource('AGENTS.md')
  assert.match(await rules.locator('pre').innerText(), /Coding Agent 工作规则/)
  assert.equal(await rules.locator('a[download]').getAttribute('href'), './AGENTS.md')
  await rules.close()
  const admin = await openSource('独立后台')
  await admin.getByRole('main').waitFor()
  assert.ok(admin.url().endsWith('#/admin'))
  assert.match(await admin.locator('body').innerText(), /模型路由/)
  await admin.close()
  await surface.getByRole('link', { name: '任务队列', exact: true }).click()
  await page.waitForURL(/path=\/story\/kijun--home/)
  await surface.locator('[data-surface=product][data-theme=dark] main').waitFor()

  await go('?path=/story/foundation--tokens&globals=theme:dark')
  await surface.getByRole('link', { name: '命名与使用规则' }).click()
  await surface.locator('.kijun-docs[data-theme=dark] h1').filter({ hasText: '基础与令牌' }).first().waitFor()
  await surface.locator('.g-prose').getByRole('heading', { level: 2 }).first().waitFor()

  await go('?path=/docs/kijun-queue--使用规范&globals=theme:dark')
  const source = await openSource('类型声明')
  assert.equal(new URL(source.url()).hash, '#QueueProps')
  await source.locator('#QueueProps:target [data-syntax="keyword"]').first().waitFor()
  assert.match(await source.locator('#QueueProps:target').textContent(), /^export type QueueProps\b/)
  await source.close()
  await surface.getByRole('link', { name: '对照工作台页面' }).click()
  await page.waitForURL(/path=\/story\/kijun--home/)
  await surface.locator('[data-surface=product][data-theme=dark] main').waitFor()

  await go('?path=/story/kijun-button--default')
  await page.locator('table').filter({ hasText: 'variant' }).first().waitFor()
  assert.doesNotMatch(await page.locator('body').innerText(), /\bonClick\b|\bSet object\b/)
  await surface.getByRole('button', { name: '审查请求' }).click()
  await page.locator('table').getByText('danger', { exact: true }).first().click()
  await surface.locator('button[data-variant="danger"]').waitFor()

  await go('?path=/story/kijun-switch--default')
  const toggle = surface.getByRole('switch')
  await toggle.waitFor()
  const previewFrame = page.frames().find((f) => f.url().includes('/iframe.html'))
  await previewFrame.waitForFunction(() => window.__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished')
  assert.equal(await toggle.isChecked(), true)
  const checked = page
    .locator('table tr')
    .filter({ hasText: /^checked/ })
    .getByRole('switch')
  await checked.and(page.locator(':checked')).waitFor({ state: 'attached' })
  await toggle.press('Space')
  await checked.and(page.locator(':not(:checked)')).waitFor({ state: 'attached' })
  assert.equal(await toggle.isChecked(), false)
  await checked.press('Space')
  await surface.locator('[role=switch]:checked').waitFor()

  // Native React event props, object-valued fields and icon metadata must not become JSON editors.
  for (const [id, key] of [
    ['field', 'placeholder'],
    ['selectfield', 'hint'],
    ['iconbutton', 'variant'],
    ['datatable', 'caption'],
    ['skeleton', 'rows'],
  ]) {
    await go('?path=/story/kijun-' + id + '--default')
    const table = page.locator('table').filter({ hasText: key }).first()
    await table.waitFor()
    assert.doesNotMatch(await table.innerText(), /Set object|Edit .+ as JSON/i, id)
    if (id === 'field') {
      const input = surface.getByRole('textbox')
      await input.fill('test-route')
      assert.equal(await input.inputValue(), 'test-route')
    }
    if (id === 'selectfield') {
      const select = surface.getByRole('combobox')
      await select.selectOption('payments-api')
      assert.equal(await select.inputValue(), 'payments-api')
    }
    if (id === 'skeleton') await table.locator('input[type=range]').first().waitFor()
  }

  for (const mode of ['light', 'dark']) {
    for (const [id, route] of [
      ['kijun--home', 'home'],
      ['admin--admin', 'admin'],
    ]) {
      await go('iframe.html?viewMode=story&id=' + id + '&globals=theme:' + mode)
      await verifyReference(page, mode, id + ' / ' + mode)
      await go('bundle/preview/index.html?theme=' + mode + '#/' + route)
      await verifyReference(page, mode, 'prototype ' + route + ' / ' + mode)
    }
  }
  console.log('Kijun · 8 visual reference checks for Kijun and Admin in Storybook and standalone prototypes')

  // In the narrow shell the rail sits over live content. Its pixels must stay
  // identical even if a high-contrast chart or a whole table disappears below it.
  for (const mode of ['light', 'dark']) {
    for (const [id, width, height] of [
      ['kijun--usage', 769, 780],
      ['admin--admin', 390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      await go('iframe.html?id=' + id + '&viewMode=story&globals=theme:' + mode)
      const open = page.getByRole('button', { name: '打开导航' })
      const drawer = page.locator('.nav-open .side')
      const work = page.locator('.work')
      await open.click()
      await drawer.waitFor()
      await page.mouse.move(width - 12, height - 12)
      await page.evaluate(() => document.fonts.ready)
      assert.ok(await work.evaluate((el) => el.inert))
      const capture = () => drawer.screenshot({ animations: 'disabled' })
      const withContent = await capture()
      const hide = await page.addStyleTag({ content: '.work { visibility: hidden !important }' })
      const withoutContent = await capture()
      await hide.evaluate((el) => el.remove())
      assert.ok(withContent.equals(withoutContent), id + ' / ' + mode + ' drawer is translucent')
      await page.keyboard.press('Escape')
      await drawer.waitFor({ state: 'hidden' })
      await page.waitForSelector('.open-nav:focus')
      assert.ok(!(await work.evaluate((el) => el.inert)))
      await open.click()
      await drawer.waitFor()
      await page.mouse.click(width - 12, height / 2)
      await drawer.waitFor({ state: 'hidden' })
      await page.waitForSelector('.open-nav:focus')
    }
  }
  console.log('Kijun · 4 opaque navigation checks covering both themes, Escape and backdrop dismissal')
  // A containing block with inline-size containment can shrink to zero when
  // rendered on its own in the Canvas, even if the Docs example looks correct.
  const regions = {
    AppShell: 'app',
    QueuePage: 'panel',
    PageHeader: 'pageHeader',
    RecordBrowser: 'records',
    QueryTable: 'queryTable',
    EvidenceBlock: 'evidence',
    ChangeSummary: 'changes',
    DetailLayout: 'detail',
    FormPreviewLayout: 'formPreview',
    ReviewLayout: 'review',
  }
  for (const [component, region] of Object.entries(regions)) {
    for (const width of [1440, 390]) {
      const id = 'kijun-' + component.toLowerCase() + '--default'
      await page.setViewportSize({ width, height: 844 })
      await go('iframe.html?id=' + id + '&viewMode=story&globals=theme:' + (width === 390 ? 'dark' : 'light'))
      const section = page.locator('[data-kijun-region="' + region + '"]').first()
      await section.waitFor()
      const dims = await section.evaluate(async (node) => {
        await document.fonts.ready
        const r = node.getBoundingClientRect()
        return {
          width: r.width,
          height: r.height,
          overflow: document.documentElement.scrollWidth - innerWidth,
        }
      })
      assert.ok(
        dims.width >= (width === 390 ? 240 : 680) && dims.height > 1 && dims.overflow <= 1,
        id + ' ' + width + ' ' + JSON.stringify(dims),
      )
    }
  }
  console.log('Kijun · 20 independent layout Canvas bounds verified')
  for (const [id, width, mode] of [
    ['kijun--home', 320, 'dark'],
    ['kijun--home', 390, 'light'],
    ['kijun--sandboxes', 320, 'dark'],
    ['kijun--sandboxes', 390, 'light'],
    ['admin--admin', 950, 'light'],
    ['admin--admin', 1280, 'dark'],
    ['integration--task-inbox-example', 390, 'dark'],
  ]) {
    await page.setViewportSize({ width, height: 844 })
    await go('iframe.html?id=' + id + '&viewMode=story&globals=theme:' + mode)
    await page.locator('[data-surface][data-theme=' + mode + '] main').waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      id + ' wider than ' + width,
    )
    if (id === 'kijun--sandboxes') {
      const trigger = page.locator('.app-boxes .app-small-menu button[aria-haspopup="menu"]')
      const label = await trigger.innerText()
      assert.ok(label.includes(' · sbx_'))
      assert.ok((await trigger.getAttribute('aria-label')).startsWith(label))
    }
    if (id === 'kijun--home') {
      assert.equal(
        await page
          .locator('.top')
          .first()
          .evaluate((node) => node.getBoundingClientRect().height),
        52,
      )
      assert.ok((await page.locator('main .ah-button[data-variant=primary]').count()) > 0)
      assert.ok((await page.locator('main .ah-status').count()) > 0)
      const visible = await page.evaluate(
        () =>
          document.querySelectorAll('.queue-item')[2].getBoundingClientRect().bottom <=
          document.querySelector('.kijun-index').getBoundingClientRect().bottom,
      )
      assert.ok(visible, 'Third queue item is clipped at ' + width)
    }
  }
  await page.setViewportSize({ width: 320, height: 820 })
  await go('iframe.html?id=kijun-field--使用规范&viewMode=docs&globals=theme:dark')
  const argsTable = page.locator('.ds-controls table.docblock-argstable')
  await argsTable.getByText('aria-describedby', { exact: true }).waitFor()
  assert.ok(
    await argsTable.evaluate((t) => {
      const names = [...t.querySelectorAll('tbody td:first-child')]
      return (
        t.parentElement.scrollWidth <= t.parentElement.clientWidth + 1 &&
        names.every((c) => c.getBoundingClientRect().height < 38)
      )
    }),
    'Readable property names and controls at 320px',
  )
  for (const [mode, width] of [
    ['light', 1440],
    ['dark', 320],
  ]) {
    await page.setViewportSize({ width, height: 844 })
    await go('bundle/preview/spec.html?theme=' + mode)
    await page
      .locator('.fd-book[data-theme=' + mode + '] h1')
      .filter({ hasText: '介绍' })
      .waitFor()
    const readerMark = await page.locator('.g-brand [data-kijun-logo=wordmark]').boundingBox()
    assert.deepEqual(
      [readerMark.width, readerMark.height],
      width === 320 ? [58, 24] : [markWidth, markHeight],
    )
    if (width === 320) {
      await page.getByRole('button', { name: '打开导航' }).click()
      await page.getByRole('dialog').waitFor()
    } else {
      for (const label of ['如何参与', '前端实现', '设计资源']) {
        await page.locator('.fd-outline').getByRole('link', { name: label }).click()
        await page.locator('.fd-column h2:focus').filter({ hasText: label }).waitFor()
        await page.locator('.fd-outline [aria-current=location]').filter({ hasText: label }).waitFor()
      }
    }
    const tree = page.getByRole('navigation', { name: '设计规范目录' })
    assert.equal(await tree.count(), 1)
    for (const name of ['设计模式', '全局规则']) {
      await tree.getByRole('button', { name, exact: true }).click()
    }
    await tree.getByRole('link', { name: '数据录入', exact: true }).click()
    const weight = page.getByRole('textbox', { name: /主集群权重/ })
    await weight.fill('104')
    await page.getByText('请输入 0 至 100 的整数。', { exact: true }).waitFor()
    await weight.fill('35')
    await page.getByText('备用集群 65%', { exact: true }).waitFor()
    await page.keyboard.press('Control+k')
    const query = page.getByRole('dialog').getByRole('combobox')
    await query.fill('配置变更')
    await query.press('Enter')
    await page.getByRole('heading', { name: '配置变更', level: 1 }).waitFor()
    await page.locator('.fd-crop iframe').first().waitFor()
    const screen = page.frameLocator('.fd-crop iframe').first()
    await screen.locator('html[data-theme=' + mode + '] main').waitFor()
    assert.equal(
      await page.locator('.g-main').evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
      true,
      mode + ' design guide width',
    )
    await go('bundle/preview/spec.html?theme=' + mode + '#/design/layout')
    const bar = page.locator('.fd-adapt-tools')
    await bar.getByText('管理后台', { exact: true }).click()
    const responsive = page.frameLocator('.fd-adapt iframe')
    await responsive.locator('html[data-theme=' + mode + '] main').waitFor()
    assert.match(await page.locator('.g-product').getAttribute('href'), /#\/admin$/)
    // Check the exported link action without relying on the guide header's flex layout.
    assert.ok(
      await page.locator('.g-product').evaluate((link) => {
        const copy = link.cloneNode(true)
        copy.classList.remove('g-product')
        document.body.append(copy)
        try {
          const icon = copy.querySelector('svg').getBoundingClientRect()
          const box = copy.getBoundingClientRect()
          return Math.abs(icon.top + icon.height / 2 - (box.top + box.height / 2)) < 2
        } finally {
          copy.remove()
        }
      }),
      'Typography action keeps the link text and icon on one line',
    )
    for (const pixels of [900, 390, 1440]) {
      await bar.getByText(String(pixels), { exact: true }).click()
      const frame = page.locator('.fd-adapt iframe')
      await frame.evaluate(async (node) => {
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
      })
      assert.equal(await responsive.locator('html').evaluate((el) => el.clientWidth), pixels)
      const panel = await responsive.locator('#inspector').evaluate((el) => el.getBoundingClientRect().top)
      assert.equal(panel > 100, pixels < 951, 'Reflow below the queue')
    }
    await go('bundle/preview/spec.html?theme=' + mode + '#/colors')
    const palette = page.locator('.g-palette-pair pre code.g-syntax')
    await palette.nth(1).waitFor()
    await palette.nth(1).evaluate((node) => node.scrollIntoView({ block: 'start' }))
    assert.equal(await page.locator('.g-top').evaluate((node) => node.getBoundingClientRect().top), 0)
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0)
    const [light, dark] = await palette.evaluateAll((blocks) =>
      blocks.map((block) => ({
        color: getComputedStyle(block.querySelector('[data-syntax=keyword]')).color,
        example: block.textContent,
      })),
    )
    assert.equal(light.example, dark.example)
    assert.match(light.example, /<Spin /)
    assert.notEqual(light.color, dark.color)
    await go('bundle/preview/spec.html?theme=' + mode + '#/docs/10')
    await page.getByRole('heading', { level: 1, name: 'Agent 实现' }).waitFor()
    await page.locator('.g-copy-code code[data-language=sh] [data-syntax]').first().waitFor()
    const jsonBlock = page.locator('.g-copy-code code[data-language=json] [data-syntax=attribute]').first()
    await jsonBlock.waitFor()
    await jsonBlock.evaluate((node) => node.scrollIntoView({ block: 'start' }))
    assert.equal(await page.locator('.g-top').evaluate((node) => node.getBoundingClientRect().top), 0)
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0)
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
      return result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])
    })
    assert.deepEqual(violations, [], mode + ' Agent guide accessibility')
    await page.keyboard.press('Control+k')
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'hidden' })
  }
  await go('?path=/docs/快速开始--使用规范&globals=theme:dark')
  await surface.locator('.g-copy-code code[data-language=sh] [data-syntax=symbol]').first().waitFor()
  await surface.locator('.ds-first [data-syntax=keyword]').first().waitFor()
  // A direct file URL has different download behavior from an HTTP preview.
  await page.goto(pathToFileURL('preview/spec.html').href + '#/design/resources')
  await page.locator('.fd-book h1').waitFor()
  const assets = await page.locator('.fd-links a[download]').all()
  assert.deepEqual((await Promise.all(assets.map((a) => a.getAttribute('download')))).sort(), [
    'dark.tokens.json',
    'kijun-mark-dark.svg',
    'kijun-mark-light.svg',
    'kijun-wordmark-dark.svg',
    'kijun-wordmark-light.svg',
    'light.tokens.json',
  ])
  for (const a of assets) {
    const [download] = await Promise.all([page.waitForEvent('download'), a.click()])
    const name = download.suggestedFilename()
    assert.equal(name, await a.getAttribute('download'))
    assert.ok(readFileSync(await download.path()).equals(readFileSync('dist/' + name)), name)
    await download.delete()
  }
  await verifyFeedback(browser, origin)
  await verifyInteractions(browser, origin)
  await verifyPageUsage(browser, origin)
  await verifyPages(browser, origin)
  await verifyLibrary(page, origin)
  await verifyParity(page, origin)
  assert.deepEqual(failures, [])
  console.log(
    'Kijun · static Storybook manager, theme switching, links, Controls, responsive previews and offline guide passed',
  )
} finally {
  await browser?.close()
  await server.close()
}
