import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import manifest from '../component-manifest.json' with { type: 'json' }
import published from '../.storybook/generated/routes.json' with { type: 'json' }

// Exercise the generated artifacts as readers use them. Isolated stories cannot detect
// broken guide deep links, sidebar replacement, or geometry in an embedded example.
export async function verifyLibrary(page, origin) {
  const base = pathToFileURL('preview/spec.html').href + '?theme=dark#/'
  const open = async (route, selector) => {
    await page.goto(base + route)
    await page.locator(selector).first().waitFor()
  }
  await page.setViewportSize({ width: 1007, height: 815 })
  await open('design/introduce', '.fd-quick .ah-field select.ah-control')
  await page.locator('.fd-quick select').selectOption('implementation')
  await page.locator('#fd-implementation:focus').waitFor()
  assert.equal(await page.locator('.g-top nav').count(), 0)
  const tree = page.getByRole('navigation', { name: '设计规范目录' })
  const links = await tree.locator('a').evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href')))
  assert.equal(links.length, new Set(links).size, 'Exactly one link per published page')
  assert.deepEqual(links.sort(), published.map((r) => '#/' + r.route).sort())
  await tree.getByRole('button', { name: '组件', exact: true }).click()
  await tree.getByRole('link', { name: '组件总览', exact: true }).click()
  const directory = page.locator('.fc-library')
  await directory.waitFor()
  const filter = directory.getByRole('searchbox', { name: '筛选组件' })
  const status = directory.getByLabel('对照范围')
  const cards = directory.locator('.fc-tile')
  const size = manifest.components.filter(
    (item) => item.kind === 'react' || item.category === '高级组合',
  ).length
  assert.equal(await cards.count(), size)
  await status.selectOption('new')
  assert.equal(await cards.count(), 60)
  await status.selectOption('existing')
  assert.equal(await cards.count(), 12)
  await status.selectOption('')
  await filter.fill('Modal')
  await cards.locator('a[href="#/components/Dialog"]').waitFor()
  await directory.getByText('重置筛选').click()
  await directory.getByText('Ant Design 对照', { exact: true }).click()
  await directory.locator('.fc-util').waitFor()
  assert.equal(new URL(page.url()).hash, '#/components/coverage')
  assert.equal(await directory.locator('.fc-group tbody tr').count(), size)
  await filter.fill('Modal')
  await directory.locator('a[href="#/components/Dialog"]').click()
  const main = page.locator('.g-main')
  await main.getByLabel('示例', { exact: true }).selectOption('kijun-dialog--typed')
  await main.locator('.fc-example').getByRole('button', { name: '查看代码' }).click()
  assert.match(
    await main.locator('.ds-example .rf-source pre').innerText(),
    /from ['"]@douglas-agent\/kijun['"]/,
  )

  await open('design/navigation/keyboard', '[data-example="kijun-drawer--navigation"]')
  const drawerExample = main.locator('[data-example="kijun-drawer--navigation"]')
  const opener = drawerExample.getByRole('button', { name: '打开导航', exact: true })
  await opener.click()
  await drawerExample
    .getByRole('dialog')
    .getByRole('link', { name: /审批\s*2/ })
    .waitFor()
  await page.keyboard.press('Escape')
  await drawerExample.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.ok(await opener.evaluate((element) => element === document.activeElement))
  await main.getByRole('link', { name: '导航抽屉', exact: true }).click()
  assert.equal(await main.getByLabel('示例', { exact: true }).inputValue(), 'kijun-drawer--navigation')

  for (const [name, value] of [
    ['InputNumber', '5'],
    ['Slider', '20'],
  ]) {
    await open('components/' + name, '.ex-' + name + ' input')
    const input = main.locator('.fc-live input')
    await input.press('ArrowUp')
    assert.equal(await input.inputValue(), value, name)
  }
  await open('components/Calendar', '.ah-calendar')
  const day = main.locator('.ah-calendar button[data-day][tabindex="0"]')
  const before = await day.getAttribute('data-day')
  await day.press('ArrowRight')
  await page.keyboard.press('Enter')
  assert.notEqual(await day.getAttribute('data-day'), before)
  assert.equal(await day.getAttribute('aria-pressed'), 'true')
  await open('components/Splitter', '.fc-live [role=separator]')
  const bar = main.getByRole('separator')
  await bar.press('ArrowRight')
  assert.equal(await bar.getAttribute('aria-valuenow'), '45')
  const box = await bar.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 76, box.y + box.height / 2, { steps: 4 })
  await page.mouse.up()
  assert.ok(Number(await bar.getAttribute('aria-valuenow')) > 45)
  await bar.press('Enter')
  assert.equal(await bar.getAttribute('aria-valuenow'), '40')
  await page.setViewportSize({ width: 320, height: 680 })
  for (const name of [
    'Tooltip',
    'Popover',
    'Popconfirm',
    'TreeSelect',
    'Dropdown',
    'Mentions',
    'AutoComplete',
  ]) {
    const input = ['Mentions', 'AutoComplete'].includes(name)
    const trigger = '.ex-' + name + ' .fc-live ' + (input ? 'input' : 'button')
    await open('components/' + name, trigger)
    const target = page.locator(trigger).first()
    await target.click()
    if (name === 'Mentions') await target.fill('@')
    const layer = main.locator('.fc-live .ah-layer,.fc-live [role=tooltip]')
    await layer.waitFor()
    await page.waitForFunction(
      () => document.querySelector('.fc-live :is(.ah-layer,[role=tooltip])')?.style.left,
    )
    const within = await layer.evaluate((n) => {
      const rect = n.getBoundingClientRect()
      return (
        rect.left >= 0 &&
        rect.right <= document.documentElement.clientWidth &&
        rect.top >= 0 &&
        rect.bottom <= innerHeight &&
        rect.height > 0
      )
    })
    assert.ok(within, name + ' must fit in 320px')
    await page.keyboard.press('Escape')
    await layer.waitFor({ state: 'hidden' })
    assert.ok(await target.evaluate((n) => n === document.activeElement), name + ' returns focus')
  }
  await open('components/Image', '.fc-live img')
  assert.ok(await main.evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
  await page.setViewportSize({ width: 720, height: 760 })
  await open('design/introduce', '.g-mobile-toggle')
  const menu = page.getByRole('button', { name: '打开导航' })
  const drawer = page.locator('.ah-dialog[open][data-placement=start]')
  for (const key of ['Escape', 'backdrop']) {
    await menu.click()
    await drawer.waitFor()
    assert.match(await drawer.evaluate((el) => getComputedStyle(el).backgroundColor), /^rgb\(/)
    if (key === 'Escape') await page.keyboard.press(key)
    else await page.mouse.click(695, 220)
    await drawer.waitFor({ state: 'hidden' })
    await page.locator('.g-mobile-toggle:focus').waitFor()
  }
  await page.setViewportSize({ width: 320, height: 740 })
  await open('components/coverage', '.fc-util')
  assert.deepEqual(
    await main
      .locator('.fc-group>.ah-table')
      .evaluateAll((tables) =>
        tables
          .filter((t) => t.scrollWidth > t.clientWidth + 1)
          .map((t) => t.querySelector('caption').textContent),
      ),
    [],
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await open('docs/11', '.g-prose .ah-table')
  await main.locator('.ah-anchor a').first().waitFor()
  await main.locator('.g-prose .g-copy-code button.ah-button').first().waitFor()
  await page.keyboard.press('Control+k')
  const global = page.getByRole('dialog').getByRole('combobox')
  await global.fill('Listy')
  await global.press('Enter')
  await main.locator('.ex-VirtualList').waitFor()
  // The native scroll action is not exercised by the synthetic key events in CSF.
  await page.goto(new URL('/iframe.html?viewMode=story&id=kijun-splitview--read-only', origin).href)
  const panel = page.getByRole('region', { name: '只读审计记录' })
  const last = page.getByRole('button', { name: /A-32/ })
  await last.focus()
  assert.ok(await panel.evaluate((el) => el.scrollHeight > el.clientHeight + 1))
  await page.keyboard.press('Tab')
  assert.ok(await panel.evaluate((el) => el === document.activeElement))
  await page.keyboard.press('PageDown')
  await page.keyboard.press('End')
  await page.waitForFunction(() => {
    const panel = document.querySelector('section[aria-label="只读审计记录"]')
    return panel && panel.scrollHeight - panel.clientHeight - panel.scrollTop <= 1
  })
  await page.keyboard.press('Shift+Tab')
  assert.ok(await last.evaluate((el) => el === document.activeElement))
  // The same detail root now holds a short entry, then a long entry.
  // Do not wait for a render frame or issue a locator query between the keys.
  await page.keyboard.press('ArrowUp')
  await page.waitForFunction(() => {
    const el = document.querySelector('section[aria-label="只读审计记录"]')
    return el?.textContent.includes('A-31') && !el.hasAttribute('tabindex')
  })
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Tab')
  assert.ok(await panel.evaluate((el) => el === document.activeElement && el.scrollHeight > el.clientHeight))
  await page.keyboard.press('Shift+Tab')
  assert.ok(await last.evaluate((el) => el === document.activeElement))
  await page.goto(origin + '?path=/docs/组件索引--使用规范')
  const canvas = page.frameLocator('#storybook-preview-iframe')
  await canvas.locator('.fc-query input').fill('ProTable')
  await canvas.locator('.fc-tile a').filter({ hasText: 'QueryTableExample' }).click()
  await page.waitForURL((u) => u.searchParams.get('path') === '/docs/recipe-query-table--使用规范')
  const queryTable = canvas.locator('.ds-recipe .ah-table')
  await queryTable.waitFor()
  assert.ok(
    await queryTable.evaluate((table) => table.clientWidth > table.closest('.ds-stage').clientWidth * 0.85),
    'Use the available width of the recipe stage',
  )
  await canvas.getByRole('button', { name: '查看代码' }).click()
  await canvas.locator('.ds-recipe pre').first().waitFor()
  assert.match(
    await canvas.locator('.ds-recipe pre').first().innerText(),
    /export default function QueryTable/,
  )
  await canvas.getByRole('link', { name: '独立调试' }).click()
  await page.waitForURL((u) => u.searchParams.get('path') === '/story/compose--query-table')
  // A manual debug session starts from the public example. Only user input
  // should filter and sort the table, even after switching from a Docs page.
  const search = canvas.getByRole('searchbox')
  await canvas.locator('#storybook-root .ah-table th[aria-sort="ascending"]').waitFor()
  assert.equal(await search.inputValue(), '')
  assert.equal(await canvas.getByRole('rowheader').count(), 3)
  assert.deepEqual(await canvas.getByRole('rowheader').allTextContents(), [
    'docs-site',
    'payments-canary',
    'payments-api',
  ])
  await search.fill('payments')
  await canvas.getByRole('button', { name: /延迟/ }).click()
  await canvas.locator('#storybook-root .ah-table th[aria-sort="descending"]').waitFor()
  assert.equal(await canvas.getByRole('rowheader').count(), 2)
  assert.equal(await canvas.getByRole('rowheader').first().innerText(), 'payments-api')
  assert.ok(
    await canvas
      .locator('#storybook-root .ah-table')
      .evaluate((node) => node.clientWidth >= document.documentElement.clientWidth * 0.85),
  )
  await page.getByRole('button', { name: '搜索文档' }).click()
  const manager = page.getByRole('dialog').getByRole('combobox')
  await manager.fill('Modal')
  await page.getByRole('option', { selected: true }).filter({ hasText: 'Dialog' }).waitFor()
  await manager.press('Enter')
  await page.waitForURL((u) => u.searchParams.get('path') === '/docs/kijun-dialog--使用规范')
  await canvas.locator('[data-example="kijun-dialog--default"]').waitFor()
  console.log(
    'Kijun · directory, aliases, code, guide controls, drawer, narrow overlays and Storybook compositions passed',
  )
}
