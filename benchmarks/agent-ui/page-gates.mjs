// Supplemental checks only. Never modify a sealed trial or use a project's executable config.
import { chromium, firefox, webkit } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { contracts, resolvePage, selectorsFor } from '../../scripts/browser/contracts.mjs'
import {
  inspectPage,
  inspectExpanded,
  queueReturn,
  accountMenu,
  resizeFrame,
} from '../../scripts/browser/page.mjs'
import { settle } from '../../scripts/browser/inspect.mjs'
import assert from 'node:assert/strict'
const [lab, outPath, label = 'final'] = process.argv.slice(2)
assert(lab && outPath && /^[a-zA-Z0-9_-]+$/.test(label))
const root = join(resolve(lab), 'evaluations', label),
  out = resolve(outPath)
const json = (path) => JSON.parse(readFileSync(path, 'utf8'))
assert(json(join(root, 'summary.json')).finished)
assert(!out.startsWith(root + '/'))
mkdirSync(out)
const plan = resolvePage('shell')
const data = []
for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {})
  try {
    for (const slot of ['A', 'B'])
      for (let n = 1; n <= 5; n++) {
        const key = slot + 'R' + n
        const dir = join(root, slot, 'R' + n)
        const test = { key, engine: engine.name(), version: browser.version(), checks: {} }
        data.push(test)
        const page = await browser.newPage({
          viewport: { width: 1440, height: 900 },
          locale: 'zh-CN',
          colorScheme: 'light',
        })
        page.setDefaultTimeout(3000)
        try {
          const measured = json(join(dir, 'measured.json'))
          await page.goto(pathToFileURL(join(dir, 'page.html')).href)
          await page.locator('h1,h2').first().waitFor()
          await page.evaluate(settle)
          const historical = (test.legacy = !(await page.locator('[data-kijun-region="app"]').count()))
          const shell = historical ? measured.selectors.shell : selectorsFor(plan)
          const payload = { shell, plan, historical, sizes: contracts.sizes }
          const checks = await page.evaluate(inspectPage, payload)
          for (const tag of ['app-toggle', 'account-menu', 'queue-title'])
            test.checks[tag] = checks[tag] ?? { ok: false, reason: 'not-found' }
          const capture = (name) =>
            page.screenshot({ path: join(out, key + '-' + engine.name() + '-' + name + '.png') })
          const inspect = async (id, fn) => {
            try {
              return await fn()
            } catch (err) {
              return { ok: false, reason: id + ' ' + err.message.split('\n')[0].slice(0, 155) }
            }
          }
          test.checks['queue-return'] = await inspect('keyboard', () =>
            queueReturn(page, shell, { historical, capture }),
          )
          if (checks['account-menu']?.ok) {
            test.menu = await inspect('menu', () => accountMenu(page, capture))
            test.checks['account-menu'].ok &&= test.menu.ok
          }
          test.expanded = await inspect('expanded', async () => {
            await page.locator(shell.expand).first().press('Enter')
            await page.evaluate(settle)
            await capture('expanded')
            return page.evaluate(inspectExpanded, payload)
          })
          test.checks['app-toggle'].ok &&= test.expanded.ok
          if (!historical && test.expanded.ok) {
            test.resized = await inspect('resize', () => resizeFrame(page, shell))
            test.checks['app-toggle'].ok &&= test.resized.ok
          }
        } catch (err) {
          test.error = err.message.split('\n')[0].slice(0, 155)
        } finally {
          await page.close()
        }
        test.failed = Object.keys(test.checks).filter((id) => !test.checks[id]?.ok)
        test.ok = !test.error && Object.keys(test.checks).length === 4 && !test.failed.length
        console.log(test.engine, key, test.error ?? (test.ok ? 'ok' : test.failed.join(',')))
      }
  } finally {
    await browser.close()
  }
}
writeFileSync(join(out, 'supplement.json'), JSON.stringify(data, null, 2), { flag: 'wx' })
