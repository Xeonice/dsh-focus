import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { port: 0, host: '127.0.0.1', open: false } })
const origin = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
const errors = []
const dir = process.env.KIJUN_SHOTS || 'artifacts'
mkdirSync(dir, { recursive: true })
try {
  const desktopChrome =
    process.platform === 'darwin' &&
    existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  browser = await chromium.launch({
    channel: process.env.KIJUN_BROWSER_CHANNEL ?? (desktopChrome ? 'chrome' : undefined),
  })
  for (const width of [1440, 1024, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width > 800 ? 900 : 820 },
      locale: 'zh-CN',
      reducedMotion: 'reduce',
      colorScheme: 'light',
    })
    page.setDefaultTimeout(5000)
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    const button = (name) => page.getByRole('button', { name, exact: true })
    const area = page.getByRole('region', { name: '任务详情' })
    const queue = page.getByRole('group', { name: '任务队列' })
    const dialog = page.getByRole('dialog')
    const project = page.getByRole('combobox', { name: '项目' })
    const fit = async () =>
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        '水平溢出 ' + width,
      )
    const shot = async (label) => {
      await page.evaluate(() => document.fonts.ready)
      await fit()
      await page.screenshot({
        path: dir + '/' + width + '-' + label + '.png',
        fullPage: true,
        animations: 'disabled',
      })
    }
    await page.goto(origin)
    await queue.waitFor()
    await page.emulateMedia({ colorScheme: 'dark' })
    await button('切换到浅色').waitFor()
    await page.emulateMedia({ colorScheme: 'light' })
    await button('切换到深色').waitFor()
    for (const mode of ['light', 'dark']) {
      if (mode === 'dark') await button('切换到深色').click()
      await page.locator('html[data-theme=' + mode + ']').waitFor()
      await area.getByText('run_018', { exact: true }).waitFor()
      const panelId = await area.getAttribute('id')
      assert.ok(panelId)
      assert.ok(
        await queue
          .getByRole('button')
          .evaluateAll((rows, id) => rows.every((row) => row.getAttribute('aria-controls') === id), panelId),
      )
      assert.ok(
        await page.locator('.inbox-queue').evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
        '短队列出现独立滚动或内容裁切',
      )
      await shot(mode)
      await queue.getByRole('button').first().press('ArrowDown')
      await area.getByText('run_017', { exact: true }).waitFor()
      await queue.getByRole('button').nth(1).press('ArrowUp')
      await button('审查请求').click()
      await dialog.getByText(/18 项并发测试/).waitFor()
      await shot(mode + '-dialog')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      await page.waitForFunction(() => document.activeElement?.textContent?.includes('审查请求'))
      await button('审查请求').click()
      await dialog.waitFor()
      const box = await dialog.boundingBox()
      assert.ok(box.x > 2)
      await page.mouse.click(1, box.y + 15)
      await dialog.waitFor({ state: 'hidden' })
      await project.selectOption('auth-service')
      await area.getByText('run_016', { exact: true }).waitFor()
      await button('查看详情').click()
      await dialog.getByText(/补充测试环境配置后可以重试/).waitFor()
      await button('返回收件箱').click()
      await dialog.waitFor({ state: 'hidden' })
      await project.selectOption('web-console')
      assert.equal(await queue.getByRole('button').count(), 2)
      await area.getByText('run_017', { exact: true }).waitFor()
      const waiting = page.getByRole('radio', { name: /待审批/ })
      if (mode === 'light') {
        await waiting.locator('..').click()
      } else {
        await page.getByRole('radio', { name: /全部/ }).press('ArrowRight')
      }
      assert.equal(await waiting.isChecked(), true)
      await button('清除筛选').waitFor()
      await shot(mode + '-empty')
      await button('清除筛选').click()
      assert.equal(await project.inputValue(), 'all')
      await area.getByText('run_018', { exact: true }).waitFor()
      await page.evaluate(() => {
        window.scrollTo(0, 0)
        document.activeElement?.blur()
      })
    }
    await page.reload()
    await button('切换到浅色').waitFor()
    await page.close()
  }
  const stories = await preview({
    build: { outDir: 'storybook-static' },
    preview: { port: 0, host: '127.0.0.1', open: false },
  })
  try {
    const base = 'http://127.0.0.1:' + stories.httpServer.address().port + '/'
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(10000)
    page.on('pageerror', (e) => errors.push(e.message))
    for (const [story, expected] of [
      ['default', 'run_018'],
      ['dark', 'run_018'],
      ['empty', '没有匹配的任务'],
      ['failed', 'run_016'],
    ]) {
      const theme = story === 'dark' ? 'dark' : 'light'
      await page.emulateMedia({ colorScheme: theme })
      await page.goto(base + '?path=/story/workspace-inbox--' + story)
      const frame = page.frameLocator('#storybook-preview-iframe')
      await frame.getByText(expected, { exact: true }).waitFor()
      const selected = page.locator('[data-item-id="workspace-inbox--' + story + '"][aria-selected="true"]')
      await selected.waitFor()
      assert.match(await selected.evaluate((el) => getComputedStyle(el, '::before').boxShadow), /inset/)
      await frame.locator('html[data-theme=' + theme + ']').waitFor()
      await frame.locator('body').evaluate(() => document.fonts.ready)
      await page.screenshot({ path: dir + '/story-' + story + '.png', animations: 'disabled' })
      if (story === 'empty') {
        await frame.getByRole('button', { name: '清除筛选' }).click()
        await frame.getByText('run_018', { exact: true }).waitFor()
      }
    }
    await page.close()
  } finally {
    await stories.close()
  }
  assert.deepEqual(errors, [])
  console.log('已核对 4 种宽度、两套主题与 4 个业务故事，截图在 ' + dir)
} finally {
  await browser?.close()
  await server.close()
}
