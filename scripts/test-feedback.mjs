import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { loadIndex } from './design-data.mjs'
import { localCommand } from './integration.mjs'

export async function verifyFeedback(browser, origin) {
  const { db } = await loadIndex()
  const out = process.env.KIJUN_REPORT_SHOTS
  if (out) mkdirSync(out, { recursive: true })
  for (const [route, reference, mode, width, native] of [
    ['components/Dialog', 'kijun-dialog--draft', 'light', 1360, true],
    ['components/Dialog', 'kijun-dialog--draft', 'dark', 320, false],
    ['design/introduce', 'design/introduce', 'dark', 1280, true],
    ['docs/10', 'docs/10', 'light', 390, false],
    ['pages/home', 'kijun--home', 'dark', 1360, false],
    ['pages/routes', 'admin--routes', 'light', 390, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height: width < 480 ? 700 : 930 },
      locale: 'zh-CN',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(6500)
    try {
      const ref = db.references.find((r) => r.route === route)
      const url = native
        ? 'iframe.html?viewMode=docs&id=' + ref.id + '&globals=theme:' + mode
        : 'bundle/preview/spec.html?theme=' + mode + '#/' + route
      await page.goto(origin + url, { waitUntil: 'domcontentloaded' })
      const component = route.startsWith('components/')
      if (component) await page.locator('.fc-variants select').selectOption(reference)
      const open = page.getByRole('button', { name: component ? '反馈此示例' : '反馈', exact: true }).first()
      const dialog = page.getByRole('dialog', { name: '反馈设计规范' })
      await open.click()
      await dialog.getByText(reference, { exact: false }).waitFor()
      assert.equal(await dialog.evaluate((d) => d.closest('[data-theme]').dataset.theme), mode)
      const fields = dialog.getByRole('textbox')
      assert.equal(await fields.count(), 4)
      const download = dialog.getByRole('button', { name: '下载反馈' })
      await download.click()
      await dialog.locator('textarea[aria-invalid=true]:focus').waitFor()
      await fields.nth(0).fill('https://private.invalid')
      await download.click()
      await dialog.getByText(/可能包含敏感信息/).waitFor()
      await fields.nth(0).fill('输入原因后点击取消。')
      await page.mouse.click(4, 4)
      await dialog.waitFor({ state: 'hidden' })
      assert(await open.evaluate((b) => document.activeElement === b))
      await open.press('Enter')
      assert.equal(await fields.first().inputValue(), '输入原因后点击取消。')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      await open.click()
      for (const [i, text] of [
        '输入原因后点击取消。',
        '重开需要重新输入。',
        '同一请求重开后保留草稿。',
        '审批人员',
      ].entries())
        await fields.nth(i).fill(text)
      assert(
        await dialog.evaluate(
          (d) => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().bottom <= innerHeight,
        ),
      )
      if (out) {
        await page.waitForTimeout(350)
        await page.screenshot({ path: join(out, route.replace('/', '-') + '-' + mode + '.png') })
      }
      const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
      assert(file.suggestedFilename().endsWith('-' + db.version + '.json'))
      const path = await file.path()
      const report = JSON.parse(readFileSync(path, 'utf8'))
      assert.equal(report.reference, reference)
      assert.equal(report.theme, mode)
      assert(localCommand(db, 'feedback', ['--check', path]).ok)
      await file.delete()
      await dialog.waitFor({ state: 'hidden' })
      await open.click()
      assert.equal(await fields.first().inputValue(), '')
      await dialog.getByRole('button', { name: '取消' }).click()
      assert.deepEqual(errors, [])
    } catch (error) {
      throw Error(route + ' / ' + mode + ' / ' + width + ' ' + error.message, { cause: error })
    } finally {
      await page.close()
    }
  }
  console.log('Kijun · local feedback, draft recovery, redaction, validated downloads · 6 views')
}
