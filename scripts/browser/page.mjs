import { contracts, selectorsFor } from './contracts.mjs'
import { settle } from './inspect.mjs'

// Browser-only probes return geometry and booleans, never DOM text or account data.
export function inspectPage({ plan, sizes, shell, historical = false }) {
  const visible = (el) =>
    !!el?.getClientRects().length && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  const all = (selector, inside = document) =>
    inside && selector ? [...inside.querySelectorAll(selector)].filter(visible) : []
  // A missing parent must never silently turn a scoped query into a document query.
  const one = (selector, ...scope) => all(selector, ...scope)[0] ?? null
  const region = (name, inside) => one('[data-kijun-region="' + name + '"]', inside)
  const bounds = (el) => el?.getBoundingClientRect()
  const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 1
  const rect = (el) => {
    if (!el) return null
    const { x, y, width, height } = bounds(el)
    return [x, y, width, height].map((n) => Math.round(n * 10) / 10)
  }
  const count = (name) => all('[data-kijun-region="' + name + '"]').length
  const result = {}
  const add = (id, ok, values) => {
    result[id] = { ok: !!ok, ...values }
  }
  const app = region('app')
  const root = region('content') ?? one('main') ?? document.body
  const header = one(shell.header)
  const mobile = innerWidth <= sizes.mobileMax
  const usable =
    'button:not([disabled]),a[href],input:not([disabled]),[role=button]:not([aria-disabled="true"])'
  const within = (el) => {
    if (!visible(el)) return false
    const r = bounds(el)
    return r.width > 1 && r.height > 1 && r.left >= -1 && r.right <= innerWidth + 1
  }
  if (plan.frame === 'app') {
    const main = region('content')
    const rail = one(shell.rail)
    const requirements = {
      project: 'project',
      notifications: 'notifications',
      search: 'appSearch',
      theme: 'theme',
    }
    const missing = Object.keys(requirements).filter(
      (k) =>
        plan.capabilities[k] &&
        (!mobile || k === 'theme' || (k === 'notifications' && innerWidth > 380)) &&
        !region(requirements[k], app),
    )
    const nav = mobile ? within(one(shell.openNav)) : !!one('nav a[href]', rail)
    const pass =
      count('app') === 1 &&
      document.querySelectorAll('[data-kijun-region="app"]').length === 1 &&
      count('content') === 1 &&
      count('header') === 1 &&
      all('main').length === 1 &&
      app?.contains(header) &&
      app?.contains(main) &&
      within(main) &&
      main.childElementCount > 0 &&
      nav &&
      !missing.length &&
      near(bounds(header)?.y, 0)
    add('app-frame', pass, {
      apps: count('app'),
      main: all('main').length,
      headers: count('header'),
      missing,
      nav,
    })
    if (!mobile) {
      const trigger = one(shell.expand)
      const first = one(usable, header)
      const b = bounds(trigger),
        h = bounds(header)
      const left = b && h ? b.left - h.left : null
      const aligned = b && h && near(b.y + b.height / 2, h.y + h.height / 2)
      add(
        'app-toggle',
        trigger === first &&
          within(trigger) &&
          near(b?.width, sizes.toggle) &&
          near(b?.height, sizes.toggle) &&
          near(left, sizes.inset) &&
          aligned,
        { first: !!trigger && trigger === first, left, button: rect(trigger), aligned: !!aligned },
      )
    }
  } else if (plan.frame === 'standalone') {
    add('app-frame', !app, { apps: count('app') })
  } else {
    add('app-frame', count('app') <= 1, { apps: count('app') })
  }
  if (plan.capabilities.account || region('account')) {
    const parent = region('account') ?? (historical ? header : null)
    const avatar = one('[role="img"][aria-label]', parent)
    const trigger = avatar?.closest('button[aria-haspopup="menu"]')
    const box = bounds(trigger)
    const label = avatar?.getAttribute('aria-label')?.trim()
    const named = !!label && !!trigger?.getAttribute('aria-label')?.includes(label)
    const compact =
      !!avatar &&
      !!trigger &&
      trigger.innerText.trim() === avatar.innerText.trim() &&
      parent.innerText.trim() === avatar.innerText.trim()
    const last =
      plan.frame !== 'app' ||
      (!!header &&
        all(usable, header).at(-1) === trigger &&
        header.contains(trigger) &&
        bounds(header).right - box?.right <= 32)
    const conforms =
      within(trigger) &&
      near(box?.width, sizes.avatar) &&
      near(box?.height, sizes.avatar) &&
      near(bounds(avatar)?.width, sizes.avatar) &&
      near(bounds(avatar)?.height, sizes.avatar) &&
      compact &&
      last &&
      named &&
      trigger.getAttribute('aria-expanded') === 'false' &&
      (historical || count('account') === 1)
    add('account-menu', conforms, {
      avatar: rect(avatar),
      trigger: rect(trigger),
      compact,
      last: !!last,
      named,
    })
  } else if (plan.frame === 'app' && one('[role="img"]', header))
    add('account-menu', false, { undeclared: true })
  const heading = all('h1', root)
  const validTitle = (el, px) =>
    el &&
    heading.length === 1 &&
    heading[0] === el &&
    within(el) &&
    near(parseFloat(getComputedStyle(el).fontSize), px) &&
    el.scrollWidth <= el.clientWidth + 1
  if (plan.content === 'queue' && plan.frame === 'app') {
    const list = one(shell.queue)
    const title = one('h1,h2,[role=heading]', list)
    add('queue-title', validTitle(title, sizes.queueTitle), {
      count: heading.length,
      px: title ? parseFloat(getComputedStyle(title).fontSize) : null,
    })
    if (!historical) {
      const found = !!region('list', list) && !!region('search', list) && !!one('input[type="search"]', list)
      add(
        'queue-return',
        found &&
          count('queue') === 1 &&
          count('panel') === 1 &&
          root.contains(list) &&
          root.contains(one(shell.panel)),
        { found, queues: count('queue'), panels: count('panel') },
      )
    }
  }
  if (plan.content === 'queue' && plan.frame !== 'app') {
    const list = region('queue'),
      panel = region('panel')
    const shape = within(list) && within(panel) && list.parentElement === panel.parentElement
    const width = shape ? list.parentElement.clientWidth : 0
    const stacked = shape && bounds(list).bottom <= bounds(panel).top + 1
    add(
      'embedded-queue',
      shape && stacked === width <= sizes.embeddedMax && (stacked || bounds(panel).width > 170),
      {
        width,
        stacked: !!stacked,
      },
    )
  }
  const head = region('pageHeader', root)
  if (plan.rules['page-heading'] || head) {
    const title = one('h1', head)
    const size = title ? parseFloat(getComputedStyle(title).fontSize) : null
    add(
      'page-heading',
      validTitle(title, sizes.pageTitle) &&
        count('pageHeader') === 1 &&
        (bounds(title).height <= parseFloat(getComputedStyle(title).lineHeight) + 1 ||
          bounds(title).width >= Math.min(1.85 * size, bounds(head).width)),
      { count: heading.length, px: size, width: rect(title)?.[2] },
    )
  }
  if (plan.content === 'records') {
    const records = region('records', root)
    const queue = region('queue', records)
    const rows = all('[aria-pressed]', queue)
    const selected = rows.filter((el) => el.getAttribute('aria-pressed') === 'true')
    const panel = region('panel', records)
    const matched =
      selected.length === 1 && !!panel?.id && selected[0].getAttribute('aria-controls') === panel.id
    add(
      'records-selection',
      count('records') === 1 &&
        !!records &&
        (!rows.length
          ? !queue && !panel && !!records.textContent.trim()
          : matched || (!selected.length && !!region('noSelection', panel))),
      {
        rows: rows.length,
        current: selected.length,
        matched,
      },
    )
  }
  if (plan.content === 'queryTable') {
    const table = region('queryTable', root)
    const input = one('input[type="search"]', table)
    const response = one('table,[role="alert"],[role="status"],[aria-live]', table)
    add('query-state', count('queryTable') === 1 && within(input) && !!response, {
      query: !!input,
      response: !!response,
    })
  }
  if (plan.content === 'detail') {
    const body = region('detailBody', root)
    const link = region('back', body) ?? region('back', head)
    const context = region('context', root)
    add(
      'detail-back',
      count('detail') === 1 &&
        within(body) &&
        within(link) &&
        !!link?.getAttribute('href') &&
        (!context || bounds(region('detail')).width > sizes.contextMax),
      { back: !!link, context: !!context },
    )
  }
  if (plan.content === 'formPreview') {
    const layout = region('formPreview', root)
    const form = one('form', layout),
      preview = region('preview', form),
      submit = one('button[type=submit]', form)
    const controls =
      'input:not([type="hidden"]),textarea,select,[role="combobox"],[role="switch"],[role="radiogroup"],[contenteditable="true"]'
    const fields = all(controls, form).filter((el) => !preview?.contains(el))
    const busy = form?.getAttribute('aria-busy') === 'true'
    const ordered =
      !!preview && !!submit && !!(preview.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING)
    add(
      'form-preview',
      count('formPreview') === 1 &&
        within(preview) &&
        within(submit) &&
        fields.length > 0 &&
        ordered &&
        !all(controls, preview).some(
          (el) => !el.matches(':disabled,[readonly],[aria-readonly=true],[aria-disabled=true]'),
        ) &&
        (!busy || submit.disabled || submit.getAttribute('aria-disabled') === 'true'),
      { fields: fields.length, ordered, busy },
    )
  }
  if (plan.content === 'review') {
    const review = region('review', root),
      body = region('reviewBody', review)
    const empty = region('reviewEmpty', review)
    const hasMenu = all('button[aria-haspopup=menu]', review).some((el) => !body?.contains(el))
    const selected = all('a[aria-current=page]', review).filter((el) => !body?.contains(el)).length
    add(
      'review-focus',
      count('review') === 1 &&
        (empty
          ? !body && !region('decision', review) && within(empty) && !!empty.textContent.trim()
          : within(body) && (hasMenu || selected === 1) && !!body.textContent.trim()),
      { body: !!body, selected, hasMenu, empty: !!empty },
    )
  }
  const evidence = all('[data-kijun-region="evidence"] pre', root)
  if (evidence.length) {
    const bad = evidence.filter(
      (el) =>
        (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) &&
        (el.tabIndex !== 0 || !within(el)),
    )
    // In a desktop queue PageDown scrolls the inspector, not an inner pre.
    // Count real overflow only, leaving horizontal long lines and stacked views alone.
    const scrollsY = (el) =>
      el && el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)
    const nested =
      plan.frame === 'app' && plan.content === 'queue' && innerWidth > sizes.stackMax
        ? evidence.filter((el) => scrollsY(el) && scrollsY(el.closest('[data-kijun-region="panel"]'))).length
        : 0
    add('evidence-region', !bad.length && !nested, {
      count: evidence.length,
      unreachable: bad.length,
      nested,
    })
  }
  const changes = all('[data-kijun-region="changes"] table', root)
  if (changes.length) {
    const rows = changes
      .flatMap((el) => all('tbody tr', el))
      .filter((el) => !(el.cells.length === 1 && el.cells[0].colSpan === 3 && el.textContent.trim()))
    add(
      'change-values',
      rows.every(
        (el) =>
          el.cells.length === 3 &&
          [...el.cells].every(
            (cell) => cell.innerText.trim() || one('[aria-label]:not([aria-label=""])', cell),
          ),
      ),
      { rows: rows.length },
    )
  }
  return result
}

export function inspectExpanded({ shell, sizes }) {
  const find = (sel) => [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length)
  const rail = find(shell.rail),
    mark = find(shell.wordmark)
  const button =
    rail?.querySelector('[data-kijun-region="collapse"]') ??
    [...(rail?.querySelectorAll('button') ?? [])].find((el) =>
      el.getAttribute('aria-label')?.includes('收起'),
    )
  const rect = (el) => el?.getBoundingClientRect()
  const near = (a, b) => Math.abs(a - b) <= 1
  const r = rect(rail),
    b = rect(button),
    m = rect(mark)
  const aligned = !!m && !!b && near(m.top + m.height / 2, b.top + b.height / 2)
  const inset = r && b ? r.right - b.right : null
  return {
    ok:
      !!button &&
      !!mark &&
      rail.contains(mark) &&
      aligned &&
      near(inset, sizes.inset) &&
      near(b.width, sizes.toggle) &&
      near(b.height, sizes.toggle),
    width: r?.width,
    button: b ? [b.width, b.height] : null,
    aligned,
    inset,
    focus: !!button && document.activeElement === button,
  }
}

function pose({ shell }) {
  const list = document.querySelector(shell.queue),
    panel = document.querySelector(shell.panel)
  const header = document.querySelector(shell.header)
  const box = (el) => el?.getBoundingClientRect()
  const heading = list?.querySelector('h1,h2,[role="heading"]'),
    search = list?.querySelector('input[type=search],input')
  const bounds = box(list)
  const shown = (el) =>
    !!el &&
    !!bounds &&
    el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
    box(el).top >= Math.max(bounds.top, 0) - 1 &&
    box(el).bottom <= Math.min(innerHeight, bounds.bottom) + 1
  const focus = document.activeElement
  const row = focus?.matches('button[aria-pressed]')
  const inside = !!list?.contains(focus)
  return {
    heading: box(heading)?.top,
    search: box(search)?.top,
    headVisible: shown(heading),
    searchVisible: shown(search),
    documentTop: document.scrollingElement.scrollTop,
    header: box(header)?.top,
    queueTop: list?.scrollTop,
    panelTop: panel?.scrollTop,
    backInside: inside,
    focusVisible: inside && shown(focus),
    row: !!row,
    pressed: row && focus.getAttribute('aria-pressed') === 'true',
  }
}
async function edge(el, bottom) {
  const node = await el.elementHandle()
  try {
    await el.page().waitForFunction(
      async ({ node, bottom }) => {
        const distance = () =>
          bottom ? node.scrollHeight - node.clientHeight - node.scrollTop : node.scrollTop
        const initial = node.scrollTop
        if (!node.isConnected || distance() > 1 || (bottom && initial <= 0)) return false
        for (let count = 0; count < 3; count++) {
          await new Promise((done) => requestAnimationFrame(done))
          if (node.scrollTop !== initial || distance() > 1) return false
        }
        return true
      },
      { node, bottom },
      { timeout: 3500 },
    )
  } finally {
    await node.dispose()
  }
}
export async function queueReturn(page, shell, { historical = false, capture } = {}) {
  const state = () => page.evaluate(pose, { shell })
  const before = await state()
  const panel = page.locator(shell.panel)
  const body = await panel.evaluate((el) => {
    const pre = [...el.querySelectorAll('pre[tabindex="0"]')].find((x) => x.scrollHeight > x.clientHeight + 1)
    return {
      long: el.scrollHeight > el.clientHeight + 1,
      inner: pre ? [...el.querySelectorAll('pre[tabindex="0"]')].indexOf(pre) : -1,
    }
  })
  if (!body.long && body.inner < 0) return { ok: false, reason: 'no-long-content', before }
  const target = body.long ? panel : panel.locator('pre[tabindex="0"]').nth(body.inner)
  await target.focus()
  if (!(await target.evaluate((el) => document.activeElement === el)))
    return { ok: false, reason: 'unreachable', before }
  await page.keyboard.press('End')
  await edge(target, true)
  const end = await state()
  await page.keyboard.press('Shift+Tab')
  await page.evaluate(settle)
  // A long, nested log can have its own copy button, or another preceding action.
  if (!historical)
    for (let n = 0; n < 24 && (await panel.evaluate((el) => el.contains(document.activeElement))); n++)
      await page.keyboard.press('Shift+Tab')
  await page.evaluate(settle)
  const back = await state()
  if (capture) await capture('returned')
  const visible = [before, end, back].every(
    (read) =>
      read.headVisible &&
      read.searchVisible &&
      Math.abs(read.header - before.header) <= 1 &&
      Math.abs(read.documentTop - before.documentTop) <= 1,
  )
  const observations = { ok: visible && back.focusVisible, before, end, back }
  if (historical) return observations
  const items = page.locator(shell.queue).locator('button[aria-pressed]:enabled')
  if ((await items.count()) < 2) return { ...observations, ok: false, reason: 'no-second-row' }
  const first = items.first(),
    last = items.last()
  await first.focus()
  await page.keyboard.press('End')
  await page.waitForFunction(
    (sel) => {
      const rows = document.querySelectorAll(sel + ' button[aria-pressed]:enabled')
      const last = rows[rows.length - 1]
      return last === document.activeElement && last?.getAttribute('aria-pressed') === 'true'
    },
    shell.queue,
    { timeout: 3000 },
  )
  await page.evaluate(settle)
  observations.last = await state()
  await last.press('Home')
  await page.waitForFunction(
    (sel) => {
      const first = document.querySelector(sel + ' button[aria-pressed]:enabled')
      return first === document.activeElement && first?.getAttribute('aria-pressed') === 'true'
    },
    shell.queue,
    { timeout: 3000 },
  )
  await page.evaluate(settle)
  observations.first = await state()
  observations.ok =
    observations.ok &&
    [observations.last, observations.first].every(
      (state) => state.headVisible && state.searchVisible && state.focusVisible && state.pressed,
    ) &&
    observations.first.panelTop <= 1
  if (capture) await capture('selected')
  return observations
}

export async function accountMenu(page, capture) {
  const account = page.locator('[data-kijun-region="account"]')
  const trigger = account.locator('button[aria-haspopup=menu]')
  const menu = account.getByRole('menu')
  await trigger.press('Enter')
  await menu.waitFor()
  await page.evaluate(settle)
  const info = await account.evaluate((el, expected) => {
    const identity = el.querySelector('[data-kijun-region="identity"]')
    const avatar = el.querySelector('[role=img]')
    const name = avatar?.getAttribute('aria-label')
    const rect = identity?.getBoundingClientRect()
    const menu = el.querySelector('[role=menu]')?.getBoundingClientRect()
    const trigger = el.querySelector('button[aria-haspopup=menu]')?.getBoundingClientRect()
    return {
      identity: !!name && !!identity?.innerText.includes(name),
      focused: !!el.querySelector('[role=menu]')?.contains(document.activeElement),
      width: menu?.width,
      aligned:
        !!menu &&
        !!trigger &&
        menu.left >= 7 &&
        menu.right <= innerWidth - 7 &&
        Math.abs(menu.width - Math.min(innerWidth - 16, expected)) <= 1 &&
        trigger.right >= menu.left &&
        trigger.left <= menu.right,
      visible:
        !!rect &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.left >= -1 &&
        rect.right <= innerWidth + 1 &&
        rect.bottom <= innerHeight + 1,
    }
  }, contracts.sizes.accountMenu)
  if (capture) await capture('account')
  await page.keyboard.press('Escape')
  await menu.waitFor({ state: 'hidden' })
  const restored = await trigger.evaluate((el) => el === document.activeElement)
  await trigger.click()
  await menu.waitFor()
  const point = await account.evaluate((el) =>
    [
      [2, innerHeight - 3],
      [2, 3],
      [innerWidth - 3, innerHeight - 3],
    ].find(([x, y]) => !el.contains(document.elementFromPoint(x, y))),
  )
  if (point) await page.mouse.click(...point)
  await menu.waitFor({ state: 'hidden' })
  return {
    ok: !!point && restored && info.identity && info.focused && info.visible && info.aligned,
    restored,
    ...info,
  }
}

export async function resizeFrame(page, shell) {
  const handle = page.locator(shell.rail).getByRole('separator')
  const config = { shell, sizes: contracts.sizes }
  const spans = []
  for (const [key, width] of [
    ['End', contracts.sizes.railMax],
    ['Home', contracts.sizes.railMin],
    ['Enter', contracts.sizes.expanded],
  ]) {
    await handle.press(key)
    await page.evaluate(settle)
    const metrics = await page.evaluate(inspectExpanded, config)
    spans.push({
      ...metrics,
      expected: width,
      ok:
        metrics.ok &&
        Math.abs(metrics.width - width) <= 1 &&
        Number(await handle.getAttribute('aria-valuenow')) === width,
    })
  }
  await page.locator('[data-kijun-region="collapse"]').press('Enter')
  await page.evaluate(settle)
  const focus = await page.locator(shell.expand).evaluate((el) => el === el.ownerDocument.activeElement)
  return { ok: focus && spans.every((x) => x.ok), focus, spans }
}

export const probeConfig = (plan) => ({ plan, shell: selectorsFor(plan), sizes: contracts.sizes })
