import rendered from '../.storybook/generated/page-usage.json' with { type: 'json' }
// Cross the real manager / standalone boundary. A shared React tree alone
// does not catch a broken URL, a stale iframe or a mismatched CSF export.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

// A long, highlighted example must allow a continuous wheel gesture through the article.
async function checkSourceScroll(page, root, action) {
  const sample = root.locator('[data-example="compose--query-table"]')
  const bar = sample.locator('.ds-actions')
  const code = sample.locator('.rf-source pre')
  await bar.getByRole('button', { name: '查看代码' }).click()
  await code.waitFor()
  await bar.evaluate((node) => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
  const box = await code.boundingBox()
  assert.ok(box.height > page.viewportSize().height, 'The entire long snippet participates in layout')
  await page.mouse.move(box.x + box.width / 2, box.y + 100)
  await page.mouse.wheel(0, 380)
  await page.waitForFunction(() => {
    const doc = document.querySelector('#storybook-preview-iframe')?.contentDocument ?? document
    const source = doc.querySelector('.rf-source pre')
    return source && source.getBoundingClientRect().top < -80
  })
  assert.equal(await code.evaluate((n) => n.scrollTop), 0)
  const pinned = await bar.evaluate((n) => {
    const top = n.closest('.g-app') ? n.closest('.g-main').getBoundingClientRect().top : 0
    return Math.abs(n.getBoundingClientRect().top - top)
  })
  assert.ok(pinned <= 1, 'Sample actions stay in view while reading source')
  const control = bar.getByRole('button', { name: action })
  await control.press('Enter')
  await code.waitFor({ state: 'detached' })
  assert.ok(
    await bar.evaluate((node) => {
      const bounds = node.getBoundingClientRect()
      const top = node.closest('.g-app') ? node.closest('.g-main').getBoundingClientRect().top : 0
      return bounds.top >= top && bounds.bottom <= innerHeight && node.contains(document.activeElement)
    }),
    'Collapsing or resetting must leave the full toolbar and keyboard focus visible',
  )
}

export async function verifyParity(page, origin) {
  const reader = origin + 'bundle/preview/spec.html?theme=dark#/'
  const canvas = page.frameLocator('#storybook-preview-iframe')
  const openReader = async (route) => {
    await page.goto(reader + route)
    await page.locator('.g-main h1').first().waitFor()
  }
  const chapter = async (route) => {
    await canvas.locator('[data-route="' + route + '"]').waitFor()
    await page.locator('.kijun-sb-reader[href$="#/' + route + '"]').waitFor()
  }
  const native = async () => page.locator('.g-book').click()
  const back = async () => page.locator('.kijun-sb-reader').click()
  const selection = '.fc-variants select'
  const sample = '[data-example="kijun-button--danger"]'
  const icons = async (example, standalone = false) => {
    const row = example.locator('.ds-actions')
    const labels = ['查看代码', '复制代码', '复制 Story ID', '重置示例']
    if (!standalone) labels.push('独立调试')
    labels.push('反馈此示例')
    const items = row.locator('.ah-tip > :is(button,a)')
    const actual = await items.evaluateAll((nodes) =>
      nodes.map((n) => ({
        name: n.getAttribute('aria-label'),
        icon: n.querySelector('svg')?.outerHTML,
        text: n.textContent.trim(),
        y: Math.round(n.getBoundingClientRect().y),
        size: Math.min(n.offsetWidth, n.offsetHeight),
      })),
    )
    assert.deepEqual(
      actual.map((a) => a.name),
      labels,
    )
    assert.equal(new Set(actual.map((a) => a.y)).size, 1)
    assert.equal(new Set(actual.map((a) => a.icon)).size, labels.length)
    assert.ok(actual.every((a) => a.icon && !a.text && a.size >= 24))
    const copyID = row.getByRole('button', { name: '复制 Story ID' })
    await copyID.focus()
    const hint = row.getByRole('tooltip').filter({ hasText: '复制 Story ID' })
    await hint.waitFor()
    await copyID.press('Escape')
    await hint.waitFor({ state: 'hidden' })
    assert.ok(await copyID.evaluate((n) => n === document.activeElement))
    await row.getByRole('button', { name: '复制代码' }).hover()
    await row.getByRole('tooltip').filter({ hasText: '复制代码' }).waitFor()
  }
  const snapshot = async (root) => {
    const current = root.locator(sample)
    await current.locator('.fc-live [data-variant=danger]').waitFor()
    await icons(current)
    await current.getByRole('button', { name: '查看代码' }).click()
    return {
      copy: await root
        .locator('.rf-heading h1,.rf-purpose,.rf-toc .ah-button,.g-do p,.ds-token-row code,.rf-source pre')
        .allTextContents(),
      variants: await root
        .locator(selection + ' option')
        .evaluateAll((nodes) => nodes.map((n) => [n.value, n.label])),
    }
  }
  const expanded = async (root) => {
    await root.locator('.fc-variants button[aria-controls=more-examples]').click()
    const titles = await root
      .locator('[data-example]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.example))
    assert.equal(titles.length, 7)
    assert.equal(new Set(titles).size, titles.length)
    await root.locator('#more-examples .fc-live [data-variant=primary]').first().waitFor()
    await root.locator('.fc-variants button[aria-controls=more-examples]').click()
    return titles
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  // When returning from a dark reading page the toolbar must not briefly
  // mount light controls or link back to a different theme during startup.
  await page.addInitScript(() => {
    if (window !== window.top || !location.search.includes('globals=theme:dark')) return
    const firstTools = new MutationObserver(() => {
      const link = document.querySelector('.kijun-sb-tools .kijun-sb-reader')
      if (!link) return
      window.initialGuideTheme = [
        link.closest('.kijun-sb-tools').dataset.theme,
        new URL(link.href).searchParams.get('theme'),
      ]
      firstTools.disconnect()
    })
    firstTools.observe(document, { childList: true, subtree: true })
  })
  await openReader('components/Button')
  await page.locator(selection).selectOption('kijun-button--danger')
  const portable = await snapshot(page)
  const variants = await expanded(page)
  await native()
  await chapter('components/Button/kijun-button--danger')
  assert.deepEqual(await page.evaluate(() => window.initialGuideTheme), ['dark', 'dark'])
  await canvas.locator('.rf-host[data-theme=dark]').waitFor()
  assert.deepEqual(
    await snapshot(canvas),
    portable,
    'Reading and Docs must agree on guidance, variants, tokens and TSX',
  )
  assert.deepEqual(await expanded(canvas), variants)
  const story = canvas.locator(sample)
  await canvas
    .locator('[data-controls=kijun-button--danger]')
    .getByText('secondary', { exact: true })
    .first()
    .click()
  await story.locator('.fc-live [data-variant=secondary]').waitFor()
  await story.locator('pre').filter({ hasText: 'variant="secondary"' }).waitFor()
  const reset = story.getByRole('button', { name: '重置示例' })
  await reset.press('Enter')
  assert.ok(await reset.evaluate((n) => n === document.activeElement), 'Reset keeps keyboard focus')
  await story.locator('.fc-live [data-variant=danger]').waitFor()
  await story.getByRole('button', { name: '查看代码' }).click()
  await story.locator('pre').filter({ hasText: 'variant="danger"' }).waitFor()
  await canvas.locator(selection).selectOption('kijun-button--secondary')
  await chapter('components/Button/kijun-button--secondary')
  await back()
  await page.locator('.g-main [data-example=kijun-button--secondary]').waitFor()
  assert.equal(await page.locator(selection).inputValue(), 'kijun-button--secondary')
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')

  await openReader('components')
  await native()
  await chapter('components')
  const finder = canvas.locator('.fc-query input')
  await finder.fill('Modal')
  await canvas.locator('.fc-tools').getByText('Ant Design 对照', { exact: true }).click()
  await chapter('components/coverage')
  assert.equal(await finder.inputValue(), 'Modal')
  assert.equal(await canvas.locator('.fc-group tbody tr').count(), 1)
  await canvas.locator('.g-main h1').click()
  await page.keyboard.press('Control+k')
  const search = page.locator('dialog [role=combobox]:focus')
  await search.waitFor()
  await page.keyboard.type('kijun-button--loading')
  await page.locator('dialog [role=option][aria-selected=true]').filter({ hasText: '提交中' }).waitFor()
  await page.keyboard.press('Enter')
  await chapter('components/Button/kijun-button--loading')
  await back()
  await page.locator('[data-example=kijun-button--loading]').waitFor()
  await page.keyboard.press('Control+k')
  await search.waitFor()
  await page.keyboard.type('Modal')
  await page.locator('dialog [role=option][aria-selected=true]').filter({ hasText: 'Dialog' }).waitFor()
  await page.keyboard.press('Enter')
  await page.locator('.ex-Dialog').waitFor()

  // Equal subsection IDs in different chapters must never leak across navigation.
  await openReader('design/introduce/resources')
  await native()
  await chapter('design/introduce/resources')
  await canvas.locator('#fd-resources:focus').waitFor()
  await canvas.getByRole('link', { name: '实践案例', exact: true }).click()
  await chapter('design/cases')
  await page.waitForURL((u) => !u.searchParams.has('kijunPart'))
  await openReader('docs/04/s2')
  await page.locator('.g-sidebar a[aria-current=page][href="#/docs/04"]').waitFor()
  await native()
  await chapter('docs/04/s2')
  await canvas.locator('.g-toc [aria-current]').first().waitFor()
  await canvas.locator('.g-toc button').first().click()
  await chapter('docs/04/s1')
  await back()
  await page.locator('.g-prose #s1').waitFor()
  assert.equal(new URL(page.url()).hash, '#/docs/04/s1')

  await openReader('pages/admin')
  await page.locator('.g-scenes .g-shot iframe[data-ready=true]').waitFor()
  assert.deepEqual(await page.locator('.g-page-components code').allTextContents(), rendered.admin)
  const debug = new URL(await page.getByRole('link', { name: '独立调试' }).getAttribute('href'), origin)
  assert.equal(debug.searchParams.get('path'), '/story/admin--admin')
  assert.equal(debug.searchParams.get('globals'), 'theme:dark')
  await native()
  await chapter('pages/admin')
  await canvas.locator('.g-scenes .g-shot iframe[data-ready=true]').waitFor()
  assert.deepEqual(await canvas.locator('.g-page-components code').allTextContents(), rendered.admin)
  await canvas.getByRole('button', { name: '标注', exact: true }).click()
  await canvas.locator('.g-marks').waitFor()
  await canvas.getByRole('link', { name: '独立调试' }).click()
  await page.waitForURL((u) => u.searchParams.get('path') === '/story/admin--admin')
  await page.locator('.kijun-sb-reader[href$="#/pages/admin"]').waitFor()
  await back()
  await page.locator('.g-sidebar a[aria-current=page][href="#/pages/admin"]').waitFor()
  await openReader('tokens/--ah-accent-mark')
  await native()
  const filter = canvas.locator('.g-tokenbar input')
  assert.equal(await filter.inputValue(), '--ah-accent-mark')
  await filter.fill('--ah-bg-canvas')
  await page.locator('.kijun-sb-reader[href$="#/tokens/--ah-bg-canvas"]').waitFor()
  await filter.fill('private query')
  await page.waitForURL((u) => !u.searchParams.has('kijunPart'))
  await page.locator('.kijun-sb-reader[href$="#/tokens"]').waitFor()

  await page.setViewportSize({ width: 390, height: 780 })
  await openReader('patterns/QueryTable')
  await checkSourceScroll(page, page, '重置示例')
  await page.setViewportSize({ width: 1240, height: 800 })
  await native()
  await chapter('patterns/QueryTableExample')
  await checkSourceScroll(page, canvas, '收起代码')

  // file: remains usable without a localhost server or cross-origin fetch.
  await page.goto(pathToFileURL('preview/spec.html').href + '?theme=dark#/components/Button')
  await page.locator(selection).selectOption('kijun-button--loading')
  await page.locator('[data-example=kijun-button--loading]').waitFor()
  await page.setViewportSize({ width: 320, height: 760 })
  await icons(page.locator('[data-example=kijun-button--loading]'), true)
  const [types] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByRole('link', { name: '类型声明' }).click(),
  ])
  await types.locator('#ButtonProps:target').waitFor()
  assert.equal(await types.locator('html').getAttribute('data-theme'), 'dark')
  await types.close()
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value) => {
          window.copied = value
        },
      },
    }),
  )
  await page.getByRole('button', { name: '复制 Storybook 路径' }).click()
  const address = await page.evaluate(() => window.copied)
  const path = new URL(address, origin)
  assert.equal(path.searchParams.get('path'), '/docs/kijun-button--使用规范')
  assert.equal(path.searchParams.get('globals'), 'theme:dark')
  assert.equal(path.searchParams.get('kijunPart'), 'kijun-button--loading')
  console.log(
    'Kijun · cross-host parity, example controls, deep links, page annotations, tokens and file export passed',
  )
}
