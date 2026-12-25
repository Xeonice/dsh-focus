// Optional full publication audit. The normal verify command exercises the real
// manager and reader transitions. Here we isolate the article from the different
// host toolbars and compare both documents at the same available width.
import { existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const routes = JSON.parse(readFileSync('.storybook/generated/routes.json', 'utf8'))
const queue = routes.flatMap((route) => [
  { ...route, width: 1440, theme: 'light' },
  { ...route, width: 320, theme: 'dark' },
])
const failures = []
let checked = 0,
  examples = 0
const server = await preview({
  configFile: false,
  logLevel: 'error',
  build: { outDir: 'storybook-static' },
  preview: { host: '127.0.0.1', port: 0, open: false },
})
const origin = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
const chrome =
  process.platform === 'darwin' && existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
let browser

// Run in the browser. Compare the published copy and render boxes, excluding
// Storybook's own controls, wrappers, generated element IDs and focus position.
function measure() {
  const root = document.querySelector('.g-main')
  for (const element of root.querySelectorAll('h1, .fc-live [data-surface="example"]')) {
    if (element.closest('[lang]')?.lang !== 'zh-CN')
      throw Error('Docs and example content should inherit zh-CN for consistent font selection')
  }
  const area = root.getBoundingClientRect()
  const syntax = [...root.querySelectorAll('pre code.g-syntax')].map((code) => {
    const pre = code.parentElement
    if (pre.scrollWidth > pre.clientWidth + 1 || pre.scrollHeight > pre.clientHeight + 1)
      throw Error('Code should fit without nested scrolling: ' + code.textContent.slice(0, 64))
    if (pre.closest('.rf-source') && (pre.tabIndex >= 0 || getComputedStyle(pre).overflowY === 'scroll'))
      throw Error('Expanded source has an unnecessary scroll target')
    const spans = [...code.querySelectorAll('[data-syntax]')].map((span) => [
      span.dataset.syntax,
      span.textContent,
      getComputedStyle(span).color,
    ])
    if (code.dataset.language === 'tsx' && new Set(spans.map((s) => s[2])).size < 3)
      throw Error('Missing TSX syntax colors: ' + code.textContent.slice(0, 64))
    return [code.dataset.language, code.textContent, spans]
  })
  const boxes = {}
  function record(key, element, anchor = area) {
    if (!element || boxes[key]) return
    const rect = element.getBoundingClientRect()
    if (!rect.width) return
    const css = getComputedStyle(element)
    boxes[key] = {
      position: [rect.x - anchor.x, rect.y - anchor.y, rect.width, rect.height].map(Math.round),
      style: [css.color, css.backgroundColor, css.fontSize, css.fontWeight, css.borderRadius].join(' '),
    }
  }
  for (const selector of [
    'h1',
    '.rf-purpose',
    '.rf-toc',
    '.fc-variants',
    '.fd-intro',
    '.fd-cover',
    '.g-heading',
    '.g-shot',
    '.g-figcaption',
    '.g-prose h2',
    '.fc-query',
    '.g-tokenbar',
    '.rf-domain',
    '.fc-tile',
  ])
    record(selector, root.querySelector(selector))
  const text = Array.from(
    root.querySelectorAll(
      'h1,h2,.rf-purpose,.g-do,.rf-toc .ah-button,.fc-variants option,.ds-token-row code,.g-state-names,.g-links strong,.g-prose p,.fd-book p,.fd-book h3,.fc-tile',
    ),
  ).map((n) => n.textContent.trim())
  const samples = []
  for (const figure of root.querySelectorAll('.fd-demo[data-example]')) {
    record('illustration/' + figure.dataset.example, figure)
    text.push(figure.innerText.trim())
  }
  for (const example of root.querySelectorAll('.ds-example[data-example]')) {
    const id = example.dataset.example
    const anchor = example.getBoundingClientRect()
    record(id + '/stage', example.querySelector('.ds-stage'), anchor)
    const bar = example.querySelector('.ds-actions')
    const actions = [...bar.querySelectorAll('.ah-tip > :is(button,a)')]
    const names = actions.map((el) => el.getAttribute('aria-label'))
    if (
      actions.length !== 6 ||
      new Set(actions.map((el) => el.offsetHeight)).size !== 1 ||
      new Set(actions.map((el) => Math.round(el.getBoundingClientRect().top))).size !== 1 ||
      actions.some(
        (el) =>
          el.textContent.trim() ||
          !el.querySelector('svg') ||
          !el.getAttribute('aria-label') ||
          el.offsetWidth < 24 ||
          el.offsetHeight < 24,
      )
    )
      throw Error('Check the icon row in ' + id)
    text.push(...names)
    actions.forEach((el, index) => record(id + '/action-' + index, el, anchor))
    record(id + '/content', example.querySelector('.fc-live'), anchor)
    const frame = example.querySelector('.g-page-viewport iframe')
    const surface = frame?.contentDocument?.body ?? example.querySelector('.fc-live')
    if (!surface.clientWidth || !surface.clientHeight) throw Error('Empty example: ' + id)
    if (frame) {
      const doc = frame.contentDocument
      const panel = doc.querySelector('[data-kijun-region="panel"]')
      const min = doc.documentElement.clientWidth > 950 ? 400 : 200
      if (
        doc.documentElement.scrollWidth > doc.documentElement.clientWidth + 1 ||
        (panel && panel.clientWidth < min)
      )
        throw Error('The preview panel was squeezed in ' + id)
      if (!doc.querySelector('[data-kijun-region=app],[data-kijun-region=queue]'))
        throw Error('Missing page ' + id)
    }
    for (const node of surface.querySelectorAll('[class*="ah-"]')) {
      if (typeof node.className === 'string')
        record(id + '/' + node.classList[0], node, frame ? { left: 0, top: 0, x: 0, y: 0 } : anchor)
    }
    samples.push([
      id,
      surface.innerText.trim(),
      example.querySelector('.rf-source code.g-syntax[data-language=tsx]').textContent,
    ])
  }
  return {
    width: area.width,
    overflow: Math.max(
      document.documentElement.scrollWidth - innerWidth,
      root.scrollWidth - root.clientWidth,
    ),
    theme: root.closest('[data-theme]')?.dataset.theme,
    boxes,
    syntax,
    text,
    samples,
  }
}

async function inspect(page, { id, route, width, theme, canvas, parts }, reader) {
  const view = id.endsWith('--使用规范') ? 'docs' : 'story'
  const link = reader
    ? 'bundle/preview/spec.html?theme=' + theme + '#/' + route
    : 'iframe.html?id=' + id + '&viewMode=' + view + '&globals=theme:' + theme
  await page.setViewportSize({ width, height: 900 })
  await page.goto(origin + link, { waitUntil: 'domcontentloaded' })
  await page.locator('.g-main h1').first().waitFor()
  if (reader && width > 880)
    assert.equal(await page.locator('.g-sidebar [aria-current=page]').getAttribute('href'), '#/' + route)
  const available = await page.locator('.g-main').evaluate((node) => node.clientWidth)
  if (!reader && width !== available) throw Error('Canvas width differs from document')
  if (reader && width > 880) assert.equal(available, width - 248)
  const more = page.locator('button[aria-controls=more-examples]')
  if (await more.count()) await more.click()
  const count = /^kijun-[a-z0-9]/.test(id) ? parts.length : canvas?.startsWith('compose--') ? 1 : 0
  if (count) {
    await page
      .locator('.fc-live')
      .nth(count - 1)
      .waitFor({ state: 'attached' })
    if (!reader && /^kijun-[a-z0-9]/.test(id))
      await page
        .locator('.fc-live [data-surface=example]')
        .nth(count - 1)
        .waitFor({ state: 'attached' })
    await page
      .locator('.fc-example button[aria-expanded=false]')
      .evaluateAll((nodes) => nodes.forEach((n) => n.click()))
    await page
      .locator('.rf-source pre')
      .nth(count - 1)
      .waitFor({ state: 'attached' })
  }
  if (route.startsWith('pages/')) await page.locator('.g-shot iframe[data-ready=true]').waitFor()
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  })
  for (const frame of page.frames().slice(1)) {
    if (
      await frame
        .frameElement()
        .then((el) => el.evaluate((n) => n.closest('.g-page-viewport') !== null))
        .catch(() => false)
    ) {
      await frame.locator('[data-kijun-region=app],[data-kijun-region=queue]').first().waitFor()
      await frame.evaluate(() => document.fonts.ready)
    }
  }
  const result = await page.evaluate(measure)
  assert.equal(result.theme, theme)
  assert.equal(result.samples.length, count)
  assert.ok(result.overflow <= 1, 'Horizontal overflow in ' + link)
  return result
}

async function exerciseFrame(page, width) {
  const frame = page.frameLocator('.g-page-viewport iframe').first()
  const region = (name) => frame.locator('[data-kijun-region="' + name + '"]').first()
  const focus = (button) => button.evaluate((el) => el === el.ownerDocument.activeElement)
  const trigger = region('account').locator('button').first()
  await trigger.press('Enter')
  await region('identity').waitFor()
  await page.keyboard.press('Escape')
  await region('identity').waitFor({ state: 'hidden' })
  assert(await focus(trigger), 'Account did not return focus inside the sample')
  if (width > 880) {
    await region('expand').press('Enter')
    await region('collapse').waitFor()
    assert(await focus(region('collapse')))
    await region('collapse').press('Enter')
    await region('expand').waitFor()
    assert(await focus(region('expand')))
  } else {
    await region('openNav').click()
    const drawer = frame.locator('dialog[open]')
    await drawer.waitFor()
    await page.keyboard.press('Escape')
    await drawer.waitFor({ state: 'hidden' })
    assert(await focus(region('openNav')))
  }
  // Pointer activation after a navigation drawer must not scroll the iframe
  // behind the reader toolbar while the floating menu is being positioned.
  await trigger.click()
  await region('identity').waitFor()
  await region('search').locator('input').click()
  await region('identity').waitFor({ state: 'hidden' })
  const rows = region('list').locator('button[aria-pressed]')
  await rows.first().press('ArrowDown')
  assert.equal(await rows.nth(1).getAttribute('aria-pressed'), 'true')
  assert(await focus(rows.nth(1)))
}

async function worker() {
  // Rotating loading indicators must be measured in the same orientation.
  const context = await browser.newContext({ locale: 'zh-CN', reducedMotion: 'reduce' })
  try {
    const [native, reader] = await Promise.all([context.newPage(), context.newPage()])
    for (const page of [native, reader]) page.setDefaultTimeout(10000)
    while (queue.length) {
      const item = queue.shift()
      const width = item.width > 880 ? item.width - 248 : item.width
      try {
        const results = await Promise.allSettled([
          inspect(native, { ...item, width }, false),
          inspect(reader, item, true),
        ])
        const [a, b] = results.map((result) => {
          if (result.status === 'rejected') throw result.reason
          return result.value
        })
        assert.equal(a.width, b.width)
        assert.deepEqual(a.text, b.text)
        assert.deepEqual(a.samples, b.samples)
        assert.deepEqual(a.syntax, b.syntax)
        assert.deepEqual(Object.keys(a.boxes).sort(), Object.keys(b.boxes).sort())
        for (const [key, box] of Object.entries(a.boxes)) {
          const other = b.boxes[key]
          assert.equal(box.style, other.style, key + ' appearance')
          assert.ok(
            box.position.every((v, i) => Math.abs(v - other.position[i]) <= 1),
            key + ' ' + box.position + ' / ' + other.position,
          )
        }
        if (item.route === 'components/AppShell') {
          await exerciseFrame(reader, item.width)
          await exerciseFrame(native, item.width)
        }
        checked++
        examples += a.samples.length
      } catch (error) {
        failures.push(item.route + ' ' + item.width + ' ' + error.message.slice(0, 195))
      }
    }
  } finally {
    await context.close()
  }
}

try {
  browser = await chromium.launch({
    channel: process.env.KIJUN_BROWSER_CHANNEL ?? (chrome ? 'chrome' : undefined),
  })
  await Promise.all(Array.from({ length: 3 }, worker))
  if (failures.length) throw Error(failures.length + ' unmatched comparisons\n' + failures.join('\n'))
  console.log(
    'Kijun · ' +
      routes.length +
      ' references · ' +
      checked +
      ' matching page pairs · ' +
      examples +
      ' matching examples including source',
  )
} finally {
  await browser?.close()
  await server.close()
}
