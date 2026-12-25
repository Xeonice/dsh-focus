// Run the installed component probes against the product too. This suite tests
// only navigation, geometry, readable content and keyboard mechanics.
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
import { contracts, resolvePage } from './browser/contracts.mjs'
import {
  accountMenu,
  inspectPage,
  inspectExpanded,
  probeConfig,
  queueReturn,
  resizeFrame,
} from './browser/page.mjs'
import { measure, settle } from './browser/inspect.mjs'
import { verifyCounterexamples } from './test-page-counterexamples.mjs'
const scenes = JSON.parse(readFileSync('src/workbench/product/scenes.json', 'utf8'))
const allWidths = [1440, 1280, 1024, 951, 950, 801, 800, 540, 390, 320]
const content = (id) =>
  ['home', 'admin'].includes(id)
    ? 'queue'
    : ['run', 'route', 'event'].includes(id)
      ? 'detail'
      : ['new', 'edit', 'add'].includes(id)
        ? 'formPreview'
        : ['tasks', 'audit', 'routes'].includes(id)
          ? 'records'
          : ['approvals', 'changes'].includes(id)
            ? 'review'
            : 'custom'
// With a partly visible row, keyboard focus alone need not scroll it fully into view.
async function verifyQueueFocus(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  try {
    for (const [route, selector] of [
      ['home', '[data-kijun-region=list]'],
      ['tasks', '[data-kijun-region=records] nav'],
    ]) {
      await page.goto(url + '#/' + route)
      const list = page.locator(selector)
      const rows = list.locator('button[aria-pressed]:enabled')
      const first = rows.first()
      const last = rows.last()
      await first.waitFor({ timeout: 4000 })
      await page.evaluate(settle)
      const main = await page.locator('main').boundingBox()
      const header = await page.locator('[data-kijun-region=header]').boundingBox()
      assert.ok(Math.abs(main.width - header.width) <= 1, route + ' content collapsed after navigation')
      await first.focus()
      const clipped = await list.evaluate((node) => {
        const item = [...node.querySelectorAll('button[aria-pressed]:enabled')].at(-1)
        const top = item.getBoundingClientRect().top - node.getBoundingClientRect().top
        node.style.maxHeight = top + 20 + 'px'
        return item.getBoundingClientRect().bottom - node.getBoundingClientRect().bottom
      })
      assert.ok(clipped > 10, route + ' needs a partially visible row')
      const before = await page.evaluate(() => scrollY)
      for (const [key, row] of [
        ['End', last],
        ['Home', first],
      ]) {
        await page.keyboard.press(key)
        await page.evaluate(settle)
        assert.ok(await row.evaluate((el) => document.activeElement === el), route + ' ' + key)
        const bounds = await list.boundingBox()
        const box = await row.boundingBox()
        assert.ok(
          box.y >= bounds.y - 1 && box.y + box.height <= bounds.y + bounds.height + 1,
          route + ' ' + key + ' ' + JSON.stringify({ bounds, box }),
        )
        assert.equal(await page.evaluate(() => scrollY), before, route + ' document shifted')
      }
    }
    console.log(browser.browserType().name(), 'QueuePage and RecordBrowser reveal partially visible rows')
  } finally {
    await page.close()
  }
}

// Exercise the actual Values story in narrow content columns, including a
// review card inside a 320px page. Whole-page overflow misses isolated punctuation.
async function verifyChangeValues(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 }, reducedMotion: 'reduce' })
  try {
    await page.goto(new URL('spec.html#/components/ChangeSummary/kijun-changesummary--values', url).href)
    const group = page.locator('[data-kijun-region="changes"]').filter({ hasText: '否（false）' }).first()
    await group.waitFor({ timeout: 5000 })
    await page.evaluate(settle)
    // System fonts differ by about a pixel here. Verdana stands in for the wider ones, such as
    // DejaVu Sans on Linux, and only the narrowest width of each layout is tight.
    const cases = [252, 220, 248, 249, 320, 340, 341, 196].map((width) => [width, ''])
    for (const width of [220, 249, 341]) cases.push([width, 'Verdana, "PingFang SC", sans-serif'])
    for (const item of cases) {
      const [width, font] = item
      const result = await group.evaluate((host, [width, font]) => {
        host.style.width = width + 'px'
        if (font) host.style.setProperty('--ah-font-sans', font)
        const table = host.querySelector('table')
        const region = table.parentElement
        const wrapped = [...table.querySelectorAll('th,td')].filter((cell) => {
          const text = document.createRange()
          text.selectNodeContents(cell)
          return new Set([...text.getClientRects()].map((r) => Math.round(r.top))).size > 1
        })
        return {
          width: host.offsetWidth,
          wrapped: wrapped.map((cell) => cell.textContent),
          overflow: region.scrollWidth - region.clientWidth,
          accessible: region.tabIndex === 0 && region.getAttribute('role') === 'region',
          outside: host.scrollWidth - host.clientWidth,
        }
      }, item)
      assert.equal(result.width, width)
      assert.deepEqual(result.wrapped, [], 'ChangeSummary at ' + width + 'px ' + font)
      assert.ok(result.outside <= 1)
      if (width < 220) {
        assert.ok(result.accessible && result.overflow > 0)
        const region = group.getByRole('region')
        await region.focus()
        await region.press('ArrowRight')
        await page.waitForFunction(
          () => {
            const regions = document.querySelectorAll('[data-kijun-region="changes"] [role="region"]')
            return [...regions].some((el) => el === document.activeElement && el.scrollLeft > 0)
          },
          null,
          { timeout: 2000 },
        )
      } else assert.ok(result.overflow <= 1)
    }
    console.log(
      browser.browserType().name(),
      'ChangeSummary 8 content widths and a wider font, keyboard overflow below 220px',
    )
  } finally {
    await page.close()
  }
}

// Tabbing to the rightmost sortable column must not scroll the table name
// away. Constrain an actual story to a review card and force column overflow.
async function verifyTableCaption(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 }, reducedMotion: 'reduce' })
  try {
    await page.goto(new URL('spec.html#/components/DataTable/kijun-datatable--default', url).href)
    const region = page.getByRole('region', { name: '主集群延迟', exact: true }).first()
    await region.waitFor({ timeout: 5000 })
    await region.evaluate((el) => {
      el.style.width = '264px'
      el.querySelector('table').style.minWidth = '540px'
    })
    await region.focus()
    await page.keyboard.press('Tab')
    await page.waitForFunction(
      () => document.activeElement?.closest('[role="region"]')?.scrollLeft > 0,
      null,
      { timeout: 2500 },
    )
    await page.evaluate(settle)
    const result = await region.evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el.querySelector('caption'))
      const label = range.getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return {
        sort: document.activeElement === el.querySelector('thead button'),
        nameVisible: label.width > 0 && label.left >= box.left && label.right <= box.right,
        inside: el.scrollWidth > el.clientWidth && document.documentElement.scrollWidth <= innerWidth + 1,
      }
    })
    assert.deepEqual(result, { sort: true, nameVisible: true, inside: true })
    // An already partly visible button often gets no automatic scrolling.
    await region.focus()
    const clipped = await region.evaluate((el) => {
      const button = el.querySelector('thead button')
      const right = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth
      el.scrollLeft += Math.round(button.getBoundingClientRect().right - right) - 6
      return button.getBoundingClientRect().right - right
    })
    assert.ok(clipped >= 5 && clipped <= 7, 'Partial visibility precondition ' + clipped)
    await page.keyboard.press('Tab')
    await page.evaluate(settle)
    const edge = await region.evaluate((el) => {
      const button = el.querySelector('thead button')
      const style = getComputedStyle(button)
      const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
      const right = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth
      return {
        focused: document.activeElement === button,
        room: right - button.getBoundingClientRect().right,
        ring,
      }
    })
    assert.ok(edge.focused && edge.ring > 0 && edge.room >= edge.ring - 0.5, JSON.stringify(edge))
    console.log(browser.browserType().name(), 'DataTable caption and sort focus ring remain in view')
  } finally {
    await page.close()
  }
}

// A page may fit its viewport while identifiers and tags wrap one glyph per line.
async function verifyQueryColumns(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 800 }, reducedMotion: 'reduce' })
  try {
    await page.goto(new URL('spec.html#/components/QueryTable/kijun-querytable--default', url).href)
    const group = page.locator('[data-kijun-region="queryTable"]').first()
    await group.waitFor({ timeout: 5000 })
    await page.evaluate(settle)
    const result = await group.evaluate((el) => {
      el.style.width = '264px'
      const table = el.querySelector('table')
      const region = table.parentElement
      return {
        widths: [...table.querySelectorAll('thead th')].map((cell) => cell.clientWidth),
        local: region.scrollWidth > region.clientWidth && region.tabIndex === 0,
        outside: el.scrollWidth - el.clientWidth,
      }
    })
    const [id, ...columns] = result.widths
    assert.ok(id >= 100 && columns.every((width) => width >= 80), JSON.stringify(result))
    assert.ok(result.local && result.outside <= 1, JSON.stringify(result))
    console.log(browser.browserType().name(), 'QueryTable protects automatic columns in a narrow card')
  } finally {
    await page.close()
  }
}

// The badge can crop its last glyph without overflowing the page or the header.
// Keep the real app's controls and vary only the text in this disposable page.
async function verifyEnvironment(browser, url) {
  const page = await browser.newPage({ locale: 'zh-CN', reducedMotion: 'reduce' })
  try {
    await page.goto(url + '#/admin')
    const badge = page.locator('[data-kijun-region=header] .prod')
    await badge.waitFor({ timeout: 4000 })
    for (const width of [320, 390, 540, 541]) {
      await page.setViewportSize({ width, height: 780 })
      await page.evaluate(settle)
      const measurements = await badge.evaluate((el) => {
        const value = el.firstElementChild ?? el
        const saved = value.textContent
        const rows = []
        for (const label of [saved, '生产', '生产环境', 'STAGING']) {
          value.textContent = label
          const range = document.createRange()
          range.selectNodeContents(value)
          const text = range.getBoundingClientRect()
          const bounds = el.getBoundingClientRect()
          const styles = getComputedStyle(el)
          const inset = parseFloat(styles.paddingRight) + parseFloat(styles.borderRightWidth)
          rows.push({
            label,
            fits: text.width > 0 && text.right <= bounds.right - inset + 1,
            inside: bounds.left >= 0 && bounds.right <= innerWidth,
          })
        }
        value.textContent = saved
        return rows
      })
      for (const row of measurements) {
        assert.ok(row.fits && row.inside, 'AppShell environment ' + width + 'px ' + JSON.stringify(row))
      }
    }
    console.log(browser.browserType().name(), 'AppShell short environment labels fit at 320–541px')
  } finally {
    await page.close()
  }
}

// A column that may wrap sizes each card at its shrink-to-fit width, then widens
// the card without recomputing its height. The surplus becomes blank space.
async function verifyVerticalStack(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  try {
    await page.goto(new URL('spec.html#/components/Flex/kijun-flex--cards', url).href)
    const details = page.locator('dl[aria-label="payments-api 当前配置"]').first()
    await details.waitFor({ timeout: 5000 })
    await page.evaluate(settle)
    for (const width of [320, 390, 480, 640]) {
      const result = await details.evaluate((node, width) => {
        const stack = node.closest('.ah-flex')
        stack.parentElement.style.width = width + 'px'
        const { display, flexWrap } = stack.style
        const heights = (key, value) => {
          if (key) stack.style[key] = value
          const rows = [...stack.children].map((el) => Math.round(el.getBoundingClientRect().height))
          Object.assign(stack.style, { display, flexWrap })
          return rows
        }
        return {
          width: stack.offsetWidth,
          stacked: heights(),
          natural: heights('display', 'block'),
          wrapped: heights('flexWrap', 'wrap'),
        }
      }, width)
      assert.equal(result.width, width)
      assert.deepEqual(result.stacked, result.natural, 'Flex vertical at ' + width + 'px')
      // Forced wrapping must reveal the surplus, otherwise this probe proves nothing.
      if (width >= 390) assert.ok(result.wrapped[0] - result.natural[0] > 40, JSON.stringify(result))
    }
    console.log(browser.browserType().name(), 'Flex vertical stack keeps natural card heights at 320–640px')
  } finally {
    await page.close()
  }
}

// No DOM API describes the clear button that browsers put in a search field, so read its pixels.
async function inkIn(page, clip) {
  const png = await page.screenshot({ clip })
  return page.evaluate(
    async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(0, 0, image.width, image.height)
      const lights = []
      let color = 0
      for (let i = 0; i < data.length; i += 4) {
        const rgb = [...data.slice(i, i + 3)]
        color = Math.max(color, Math.max(...rgb) - Math.min(...rgb))
        const [r, g, b] = rgb.map((v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4))
        lights.push(0.2126 * r + 0.7152 * g + 0.0722 * b)
      }
      return { color, contrast: (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05) }
    },
    'data:image/png;base64,' + png.toString('base64'),
  )
}

async function verifySearchRow(browser, url) {
  const engine = browser.browserType().name()
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(5000)
  try {
    for (const theme of ['light', 'dark']) {
      await page.goto(url + '?theme=' + theme + '#/home')
      const input = page.locator('main').getByRole('searchbox')
      await input.waitFor()
      for (const width of [1440, 951, 950, 540, 320]) {
        await page.setViewportSize({ width, height: 900 })
        await page.evaluate(settle)
        const filter = await page.locator('main .queue-search button[aria-haspopup]').boundingBox()
        const action = await page.locator('main').getByRole('button', { name: '新建任务' }).boundingBox()
        const gap = filter.x + filter.width - action.x - action.width
        assert.ok(Math.abs(gap) <= 1, 'Filter and header action end ' + gap + 'px apart at ' + width)
      }
      // While the field is empty, a long placeholder runs to the end of the text area.
      await input.evaluate((el) => (el.placeholder = '搜'.repeat(60)))
      const empty = await input.boundingBox()
      const inset = await input.evaluate((el) => parseFloat(getComputedStyle(el).paddingRight))
      const tail = { x: empty.x + empty.width - inset - 16, y: empty.y, width: 16, height: empty.height }
      const cut = await inkIn(page, tail)
      assert.ok(cut.contrast >= 2, 'The placeholder stops early: ' + theme + ' ' + JSON.stringify(cut))
      // Firefox has no clear button. Playwright cannot emulate forced colors in WebKit.
      if (engine === 'firefox') continue
      for (const forcedColors of engine === 'chromium' ? ['none', 'active'] : ['none']) {
        await page.emulateMedia({ forcedColors })
        await input.fill('支付')
        await page.evaluate(settle)
        const field = await input.boundingBox()
        const target = { x: field.x + field.width - 28, y: field.y + field.height / 2 - 12 }
        const ink = await inkIn(page, { ...target, width: 24, height: 24 })
        const state = [theme, forcedColors, JSON.stringify(ink)].join(' ')
        assert.ok(ink.contrast >= 3, 'The clear button must be visible: ' + state)
        assert.ok(ink.color <= 24, 'The clear button must not bring its own color: ' + state)
        // The corners prove that the whole 24px target works, not just the drawn cross.
        for (const [x, y] of [
          [2, 2],
          [22, 22],
        ]) {
          await input.fill('支付')
          await page.mouse.click(target.x + x, target.y + y)
          assert.equal(await input.inputValue(), '', 'Clear at ' + [x, y] + ' ' + state)
          assert.ok(await input.evaluate((el) => el === document.activeElement), 'Focus after clear ' + state)
        }
      }
      await page.emulateMedia({ forcedColors: 'none' })
    }

    await page.goto(new URL('spec.html#/components/QueuePage/kijun-queuepage--filters', url).href)
    const story = page.locator('main iframe').first().contentFrame()
    await story.getByRole('button', { name: '全部项目，筛选项目' }).click()
    await story.getByRole('menuitemradio', { name: 'payments-api' }).click()
    for (const wrapped of [false, true]) {
      // A project may pass its filters inside an element of its own, so counting them is not enough.
      if (wrapped) {
        await story.locator('.queue-filters').evaluate((slot) => {
          const own = document.createElement('div')
          own.style.display = 'flex'
          own.append(...slot.childNodes)
          slot.append(own)
        })
      }
      for (const [width, below] of [
        [1440, true],
        [600, false],
        [390, true],
      ]) {
        await page.setViewportSize({ width, height: 900 })
        await page.evaluate(settle)
        const row = await story.locator('.queue-search').evaluate((el) => {
          const search = el.querySelector('.search-field').getBoundingClientRect()
          const filters = [...el.querySelectorAll('.queue-filters button[aria-haspopup]')]
          const boxes = filters.map((button) => button.getBoundingClientRect())
          return {
            choices: filters.map((button) => button.textContent),
            clipped: filters.some((button) => button.scrollWidth > button.clientWidth),
            inside: boxes.every((box) => box.right <= el.getBoundingClientRect().right + 1),
            level: Math.abs(boxes[0].top - boxes[1].top) <= 1,
            below: boxes[0].top >= search.bottom,
            roomy: search.width >= 160,
          }
        })
        const expected = { clipped: false, inside: true, level: true, below, roomy: true }
        const state = (wrapped ? 'Wrapped filters' : 'Filters') + ' at ' + width
        assert.deepEqual(row, { choices: ['payments-api', '全部状态'], ...expected }, state)
      }
    }
    console.log(
      engine,
      'QueuePage filters stay in line and the search field clears without a color of its own',
    )
  } finally {
    await page.close()
  }
}

// Without a named font, Chromium on Linux picks one per run of text, so a page can mix two
// Chinese typefaces at random. Only Chromium reports the font it actually used. On Linux this
// check needs fonts-noto-cjk, which CI installs.
async function verifyChineseFonts(browser, url) {
  if (browser.browserType().name() !== 'chromium') return
  const page = await browser.newPage({ locale: 'zh-CN' })
  try {
    await page.goto(url)
    await page.locator('main h1').first().waitFor({ timeout: 4000 })
    const named = await page.evaluate(() =>
      ['--ah-font-sans', '--ah-font-mono'].map((token) => {
        const sample = document.createElement('p')
        sample.dataset.fontToken = token
        sample.style.fontFamily = 'var(' + token + ')'
        sample.textContent = '审批配置变更'
        document.body.append(sample)
        return [token, getComputedStyle(sample).fontFamily.replaceAll('"', '').split(', ')]
      }),
    )
    // The browser reports no fonts at all for text it has not laid out yet.
    await page.evaluate(settle)
    const client = await page.context().newCDPSession(page)
    await client.send('DOM.enable')
    await client.send('CSS.enable')
    const { root } = await client.send('DOM.getDocument')
    for (const [token, families] of named) {
      const { nodeId } = await client.send('DOM.querySelector', {
        nodeId: root.nodeId,
        selector: '[data-font-token="' + token + '"]',
      })
      const { fonts } = await client.send('CSS.getPlatformFontsForNode', { nodeId })
      const used = fonts.map((font) => font.familyName)
      assert.ok(
        used.length === 1 && families.includes(used[0]),
        token + ' does not name the font used for Chinese text: ' + used.join(', '),
      )
    }
    console.log('chromium Chinese text uses a font named in both font tokens')
  } finally {
    await page.close()
  }
}

export async function verifyContracts(browser, url, dir) {
  await verifyChineseFonts(browser, url)
  await verifyEnvironment(browser, url)
  await verifyQueryColumns(browser, url)
  await verifyTableCaption(browser, url)
  await verifyChangeValues(browser, url)
  await verifyVerticalStack(browser, url)
  await verifySearchRow(browser, url)
  await verifyQueueFocus(browser, url)
  await verifyCounterexamples(browser, url)
  const checks = [],
    failures = []
  if (dir) mkdirSync(dir, { recursive: true })
  async function one(scene, theme) {
    const plan = resolvePage({
      frame: 'app',
      content: content(scene.id),
      capabilities: { account: true, search: true, project: true, theme: true, notifications: true },
    })
    const data = probeConfig(plan)
    const page = await browser.newPage({ locale: 'zh-CN', colorScheme: theme, reducedMotion: 'reduce' })
    const options = { scene: scene.id, theme }
    const fail = (reason) => failures.push({ ...options, reason })
    const snapshot = (name) =>
      dir
        ? page.screenshot({
            path: join(dir, scene.id + '-' + theme + '-' + options.width + '-' + name + '.png'),
          })
        : undefined
    const record = (name, state) => {
      checks.push({ ...options, name, state })
      if (!state.ok) fail({ name, state })
    }
    page.on('pageerror', (e) => fail(e.message))
    page.setDefaultTimeout(4000)
    try {
      await page.goto(url + '?theme=' + theme + '#/' + scene.path)
      await page.locator('main h1').first().waitFor()
      for (const width of allWidths) {
        options.width = width
        await page.setViewportSize({
          width,
          height: width === 1440 ? 900 : width <= 540 ? 844 : [951, 1024].includes(width) ? 720 : 768,
        })
        await page.evaluate(settle)
        const probes = await page.evaluate(inspectPage, data)
        const sizes = await page.evaluate(measure, {
          shell: data.shell,
          themeRoot: 'html',
          sizes: data.sizes,
        })
        record('page', {
          ok: sizes.theme === theme && !sizes.issues.length && Object.values(probes).every((s) => s.ok),
          sizes,
          probes,
        })
        if ([1440, 390].includes(width)) await snapshot('screen')
        if ([1440, 320].includes(width)) {
          record('account', await accountMenu(page, scene.id === 'home' ? snapshot : undefined))
        }
        if (width === 320 && scene.id === 'home') {
          // Re-enter the desktop shell while the mobile Drawer is open.
          for (const expanded of [false, true]) {
            if (expanded) {
              await page.setViewportSize({ width: 1440, height: 900 })
              await page.locator(data.shell.expand).press('Enter')
              await page.evaluate(settle)
              await page.setViewportSize({ width: 800, height: 760 })
            }
            await page.locator(data.shell.openNav).click()
            await page.locator(data.shell.drawer).waitFor()
            await page.setViewportSize({ width: 801, height: 760 })
            await page.locator(data.shell.drawer).waitFor({ state: 'hidden' })
            await page.evaluate(settle)
            const focus = await page.evaluate(() => document.activeElement.getAttribute('data-kijun-region'))
            record('breakpoint', { expanded, focus, ok: focus === (expanded ? 'collapse' : 'expand') })
            await page.setViewportSize({ width: 320, height: 844 })
          }
        }
        if (width === 1440) {
          await page.locator(data.shell.expand).press('Enter')
          await page.evaluate(settle)
          const expanded = await page.evaluate(inspectExpanded, data)
          record('expanded', {
            ...expanded,
            ok: expanded.ok && expanded.focus && Math.abs(expanded.width - contracts.sizes.expanded) <= 1,
          })
          if (scene.id === 'home') await snapshot('expanded')
          record('resized', await resizeFrame(page, data.shell))
        }
        if (scene.id === 'admin' && [951, 1024].includes(width)) {
          const queue = await queueReturn(page, data.shell, { capture: snapshot })
          // Keys sent before End has finished scrolling carry its remaining distance to the next record.
          record('queue', { ...queue, ok: queue.ok && queue.end.panelTop > 0 })
        }
      }
    } catch (e) {
      fail(e.message.slice(0, 230))
    } finally {
      await page.close()
    }
  }
  // Firefox and WebKit share native top-level focus across pages. Serial
  // keyboard tests avoid a second page stealing the active focus mid-probe.
  const engineLimit = browser.browserType().name() === 'chromium' ? 3 : 1
  const work = scenes.flatMap((scene) => ['light', 'dark'].map((theme) => ({ scene, theme })))
  for (let i = 0; i < work.length; i += engineLimit)
    await Promise.all(work.slice(i, i + engineLimit).map(({ scene, theme }) => one(scene, theme)))
  if (dir)
    writeFileSync(
      join(dir, 'contracts.json'),
      JSON.stringify(
        { engine: browser.browserType().name(), version: browser.version(), checks, failures },
        null,
        2,
      ),
    )
  const views = checks.filter((x) => x.name === 'page')
  console.log(
    browser.browserType().name(),
    views.length,
    'views,',
    checks.length - views.length,
    'interactions,',
    failures.length,
    'failures',
  )
  assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 2)))
  assert.equal(views.length, scenes.length * allWidths.length * 2)
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const engine of process.argv.includes('--all') || process.env.KIJUN_BROWSER_ENGINES === 'all'
    ? [chromium, firefox, webkit]
    : process.argv.includes('--firefox')
      ? [firefox]
      : process.argv.includes('--webkit')
        ? [webkit]
        : [chromium]) {
    const browser = await engine.launch(
      engine === chromium
        ? {
            channel:
              process.env.KIJUN_BROWSER_CHANNEL ??
              (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
                ? 'chrome'
                : undefined),
          }
        : undefined,
    )
    try {
      await verifyContracts(
        browser,
        pathToFileURL(resolve('preview/index.html')).href,
        process.env.KIJUN_CONTRACTS && join(process.env.KIJUN_CONTRACTS, engine.name()),
      )
    } finally {
      await browser.close()
    }
  }
}
