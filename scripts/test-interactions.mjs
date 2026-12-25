// Cross-host tests for behaviors that isolated play functions cannot cover.
// Set KIJUN_RECORDINGS to an output directory to keep a WebM for each scenario.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { preview } from 'vite'

export async function verifyInteractions(browser, origin, output = '') {
  const routes = JSON.parse(readFileSync('.storybook/generated/routes.json', 'utf8'))
  const recording = output && resolve(output)
  if (recording) mkdirSync(recording, { recursive: true })
  const run = recording && mkdtempSync(join(recording, 'kijun-'))
  const errors = []
  async function scenario(name, width, task) {
    const size = { width, height: 828 }
    const context = await browser.newContext({
      viewport: size,
      ...(run ? { recordVideo: { dir: run, size } } : {}),
    })
    const page = await context.newPage()
    const video = page.video()
    page.on('pageerror', (e) => errors.push([name, e.message]))
    page.setDefaultTimeout(10000)
    const frame = page.frameLocator('#storybook-preview-iframe')
    const observe = async () => {
      if (run) await page.waitForTimeout(650)
    }
    async function docs(component, reader = false) {
      const entry = routes.find((r) => r.route === 'components/' + component)
      const url = reader
        ? 'bundle/preview/spec.html?theme=dark#/' + entry.route
        : '?path=/docs/' + entry.id + '&globals=theme:light'
      await page.goto(origin + url)
      const host = reader ? page : frame
      const live = host.locator('.ds-example .fc-live').first()
      await live.locator('[data-surface]').first().waitFor({ state: 'attached' })
      await observe()
      return { host, live }
    }
    try {
      await task({ page, frame, observe, docs })
      await observe()
    } finally {
      await context.close()
      if (video && run) {
        await video.saveAs(join(run, name + '.webm'))
        await video.delete()
      }
    }
  }

  await scenario('01-validation', 390, async ({ docs, observe }) => {
    const { live, host } = await docs('InputNumber', true)
    await host.locator('.fc-variants select').selectOption('kijun-inputnumber--alternative')
    const field = live.getByRole('spinbutton')
    await live.getByRole('alert').waitFor()
    await observe()
    await field.fill('6')
    await field.press('Tab')
    assert.equal(await field.getAttribute('aria-invalid'), null)
    await observe()
    await field.fill('17')
    await live.getByRole('alert').waitFor()
    await observe()
    await host.locator('.ds-actions').getByRole('button', { name: '重置示例' }).click()
    assert.equal(await field.inputValue(), '18')
    const upload = (await docs('Upload', true)).live
    const file = (name) => ({ name, mimeType: 'text/plain', buffer: Buffer.from('a,b') })
    const input = upload.locator('input[type=file]')
    await input.setInputFiles([file('old.csv')])
    await input.setInputFiles([file('ok.csv'), file('ignored.txt')])
    assert.match(await upload.getByRole('alert').innerText(), /本批文件均未添加/)
    assert.equal(await upload.getByRole('button', { name: '移除 ok.csv' }).count(), 0)
    await upload.getByRole('button', { name: '移除 old.csv' }).waitFor()
  })

  await scenario('02-controls', 1280, async ({ docs, observe }) => {
    for (const component of ['InputNumber', 'Calendar', 'Collapse']) {
      const { host, live } = await docs(component)
      const controlled = component === 'Collapse' ? 'open' : 'value'
      const row = host
        .locator('.ds-controls tbody tr')
        .filter({ hasText: new RegExp('^' + controlled + '\\b') })
      await row.first().waitFor()
      assert.equal(
        await row.locator('input,button,textarea,select').count(),
        0,
        component + ' must remain uncontrolled',
      )
      const key = controlled === 'open' ? 'defaultOpen' : 'defaultValue'
      const editable = host.locator('.ds-controls [id$="--default-' + key + '"]').first()
      await editable.waitFor({ state: 'attached' })
      if (component !== 'InputNumber') continue
      await editable.fill('6')
      await editable.press('Tab')
      await live.locator('input[value="6"]').waitFor()
      const number = live.getByRole('spinbutton')
      await number.fill('13')
      await observe()
      await host.locator('.ds-actions').getByRole('button', { name: '查看代码' }).click()
      assert.equal(await number.inputValue(), '13')
      assert.match(await host.locator('.rf-source code').innerText(), /defaultValue=\{6\}/)
    }
  })

  await scenario('03-navigation', 1200, async ({ docs, page, observe }) => {
    for (const reader of [true, false]) {
      const { live } = await docs('Menu', reader)
      const before = page.url()
      const usage = live.getByRole('link', { name: '用量' })
      await usage.press('Enter')
      await live.getByText(/18,240 Tokens/).waitFor()
      await observe()
      assert.equal(page.url(), before)
      assert.equal(await usage.getAttribute('aria-current'), 'location')
    }
    const { live } = await docs('Dropdown', true)
    await live.getByRole('button').click()
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      live.getByRole('menuitem', { name: '下载日志' }).click(),
    ])
    assert.equal(file.suggestedFilename(), 'web-console-build.log')
    assert.match(readFileSync(await file.path(), 'utf8'), /构建成功/)
    await file.delete()
  })

  await scenario('04-overlay', 1366, async ({ docs, page, observe }) => {
    const { live } = await docs('Drawer')
    const trigger = live.getByRole('button', { name: '查看任务详情' })
    await trigger.click()
    await live.getByRole('dialog').waitFor()
    const offset = () => trigger.evaluate((n) => n.ownerDocument.scrollingElement.scrollTop)
    const before = await offset()
    await page.mouse.move(640, 440)
    await page.mouse.wheel(0, 640)
    await page.waitForTimeout(250)
    await observe()
    assert.equal(await offset(), before, 'The page behind the drawer must not scroll')
    await page.keyboard.press('Escape')
    await live.getByRole('dialog').waitFor({ state: 'hidden' })
    assert.ok(
      await trigger.evaluate(
        (n) => n === n.ownerDocument.activeElement && n.getBoundingClientRect().top >= 0,
      ),
    )
    const splitter = (await docs('Splitter', true)).live
    await splitter.getByRole('separator').waitFor()
    await page.setViewportSize({ width: 390, height: 780 })
    await splitter.getByRole('separator').waitFor({ state: 'hidden' })
    await splitter.getByText('变更摘要').waitFor()
    assert.ok(await splitter.evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
  })

  await scenario('05-canvas', 1280, async ({ frame, page, observe }) => {
    await page.goto(origin + '?path=/story/kijun-notification--default&globals=theme:dark')
    const close = frame.getByRole('button', { name: '关闭通知' })
    await close.waitFor()
    await observe()
    await close.click()
    await frame.getByRole('button', { name: '重新显示通知' }).press('Enter')
    await close.waitFor()
    assert.ok(await close.evaluate((el) => el.ownerDocument.activeElement === el))
    await page.goto(origin + 'iframe.html?id=kijun-form--default&viewMode=story&globals=theme:light')
    const canvas = page.locator('#storybook-root')
    const submit = canvas.getByRole('button', { name: '保存草稿' })
    await submit.waitFor()
    await observe()
    assert.equal(await canvas.getByRole('status').innerText(), '')
    await submit.click()
    assert.match(await canvas.getByRole('status').innerText(), /已保存并发上限 4/)
  })

  await scenario('06-policy', 1024, async ({ page, observe }) => {
    await page.goto(origin + 'bundle/preview/spec.html?theme=dark#/patterns/PolicyForm')
    const demo = page.locator('.fc-live')
    const weight = demo.getByRole('spinbutton')
    const balance = demo.getByRole('progressbar')
    await weight.waitFor()
    for (const candidate of [71, 43, 42, 0, 100]) {
      await weight.fill(String(candidate))
      const remaining = 100 - candidate
      assert.equal(await balance.getAttribute('value'), String(remaining))
      await demo.getByText(remaining + '%', { exact: true }).waitFor()
      assert.equal(await demo.getByText('已保存草稿').count(), 0)
      await demo.getByRole('button', { name: '保存分流草稿' }).click()
      await demo.getByText(new RegExp('主路由 ' + remaining + '%，候选路由 ' + candidate + '%')).waitFor()
      await observe()
    }
  })
  await scenario('07-review', 390, async ({ page, observe }) => {
    // Keep test records inside this isolated browser context.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value) => {
            window.__copiedReview = value
          },
        },
      })
    })
    for (const url of [
      'iframe.html?id=review--review&viewMode=story',
      'bundle/preview/spec.html?theme=dark#/docs/checklist',
    ]) {
      await page.goto(origin + url)
      await page
        .getByText(/业务规则由项目单独验收/)
        .first()
        .waitFor()
      const item = page.getByRole('checkbox').first()
      const reset = page.getByRole('button', { name: '重置', exact: true })
      const dialog = page.getByRole('dialog')
      await item.press('Space')
      await page.getByRole('button', { name: '复制记录', exact: true }).click()
      await page.waitForFunction(() => window.__copiedReview?.includes('- [x]'))
      assert.match(await page.evaluate(() => window.__copiedReview), /预检布局/)
      await reset.press('Enter')
      await dialog.waitFor()
      await observe()
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      assert.ok(await item.isChecked())
      assert.ok(await reset.evaluate((n) => document.activeElement === n))
      await reset.press('Enter')
      await dialog.getByRole('button', { name: '清空记录' }).press('Enter')
      await dialog.waitFor({ state: 'hidden' })
      assert.ok(!(await item.isChecked()))
      assert.ok(await reset.isDisabled())
      assert.ok(await reset.evaluate((n) => document.activeElement === n))
      await page.keyboard.press('Enter')
      assert.equal(await dialog.count(), 0)
    }
  })

  assert.deepEqual(errors, [])
  console.log('Kijun · 7 interaction paths verified', run ? '· ' + run : '')
}

export async function runBrowserChecks(check) {
  const server = await preview({
    configFile: false,
    logLevel: 'error',
    build: { outDir: 'storybook-static' },
    preview: { host: '127.0.0.1', port: 0, open: false },
  })
  const chrome =
    process.platform === 'darwin' &&
    existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  let browser
  try {
    browser = await chromium.launch({
      channel: process.env.KIJUN_BROWSER_CHANNEL || (chrome ? 'chrome' : undefined),
    })
    await check(
      browser,
      'http://127.0.0.1:' + server.httpServer.address().port + '/',
      process.env.KIJUN_RECORDINGS,
    )
  } finally {
    await browser?.close()
    await server.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runBrowserChecks(verifyInteractions)
