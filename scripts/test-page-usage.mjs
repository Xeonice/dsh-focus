// Compare the source-based reference with an isolated browser consuming the built package.
// The probe exists only in memory during this test. Nothing is added to the live application.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { inspectPages } from './check-page-components.mjs'
import { componentProbe } from './guide.mjs'
import { runBrowserChecks } from './test-interactions.mjs'
import scenes from '../src/workbench/product/scenes.json' with { type: 'json' }
import rendered from '../.storybook/generated/page-usage.json' with { type: 'json' }

export async function verifyPageUsage(browser, origin) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
       import {seen} from '@douglas-agent/kijun'
       import {createElement} from 'react'
       import {createRoot} from 'react-dom/client'
       import {App} from './src/workbench/product/App'
       createRoot(document.getElementById('root')).render(createElement(App))
       window.getComponents=()=>[...seen].sort()
    `,
      resolveDir: process.cwd(),
    },
    plugins: [await componentProbe('./dist/index.mjs')],
    bundle: true,
    jsx: 'automatic',
    write: false,
    minify: true,
    platform: 'browser',
  })
  const sheet = readFileSync('preview/index.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1]
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
  try {
    const page = await context.newPage(),
      errors = []
    const url = origin + 'page-usage/'
    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(6000)
    await page.route(url + '**', (route) =>
      route.fulfill({
        contentType: 'text/html;charset=utf-8',
        body:
          '<!doctype html><html lang="zh-CN" data-kijun data-theme="light"><style>' +
          sheet +
          '</style><body><div id="root"></div><script>' +
          outputFiles[0].text.replaceAll('</script', '<\\/script') +
          '</script></body></html>',
      }),
    )
    const button = (name) => page.getByRole('button', { name, exact: true })
    const used = () => page.evaluate(() => window.getComponents())
    const initial = new Set()
    for (const scene of scenes) {
      await page.goto(url + '?scene=' + scene.id + '#/' + scene.path)
      await page.locator('main h1').first().waitFor()
      const components = await used()
      assert.deepEqual(
        components,
        rendered[scene.id],
        scene.id + ' must use the same public exports as its guide',
      )
      for (const name of components) initial.add(name)
    }
    // Observe real interactions absent from a default reference image.
    const opened = new Set()
    const observe = async (...expected) => {
      const components = await used()
      for (const name of expected) assert.ok(components.includes(name), 'Missing focused control ' + name)
      for (const name of components) if (!initial.has(name)) opened.add(name)
    }
    await button('展开侧栏').click()
    const handle = page.getByRole('separator', { name: '调整侧栏宽度' })
    await handle.press('ArrowRight')
    assert.equal(await handle.getAttribute('aria-valuenow'), '236')
    await handle.press('Enter')
    assert.equal(await handle.getAttribute('aria-valuenow'), '228')
    await observe('AppShell')
    await button('收起侧栏').click()
    const profile = page.locator('[data-kijun-region=account] button[aria-haspopup=menu]')
    await profile.press('Enter')
    await page.getByRole('menu').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('[data-kijun-region=account] button:focus').waitFor()
    await button('展开侧栏').click()
    await button('设置').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('switch', { name: '单键快捷键' }).waitFor()
    await observe('Switch', 'Dialog')
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await page.keyboard.press('Control+k')
    await dialog.getByRole('combobox').fill('missing-record-777')
    await dialog.getByText('没有匹配结果').waitFor()
    await observe('EmptyState', 'CommandSearch')
    await page.keyboard.press('Escape')
    await button('设置').click()
    await button('重置演示').click()
    await dialog.getByRole('heading', { name: '重置工作台与管理后台的演示数据' }).waitFor()
    await button('重置演示').click()
    await page.getByText('演示数据已重置').waitFor()
    await observe('Message')
    await page.setViewportSize({ width: 390, height: 844 })
    await button('打开导航').click()
    await dialog.getByRole('navigation', { name: '主导航' }).waitFor()
    await observe('AppShell')
    assert.equal(await dialog.locator('[data-kijun-region=rail]').count(), 1)
    await page.mouse.click(340, 236)
    await dialog.waitFor({ state: 'hidden' })
    assert.deepEqual(errors, [])
    const { components } = inspectPages()
    assert.deepEqual(
      [...initial, ...opened].sort(),
      components,
      'Every public page component should render in a page flow',
    )
    console.log(
      'Kijun · ' +
        scenes.length +
        ' package renders · ' +
        initial.size +
        ' initial exports + ' +
        opened.size +
        ' interactive exports (' +
        [...opened].sort().join(', ') +
        ')',
    )
  } finally {
    await context.close()
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runBrowserChecks(verifyPageUsage)
