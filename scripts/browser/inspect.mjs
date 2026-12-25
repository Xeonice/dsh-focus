// Each function is serialized by Playwright. Keep browser functions free of Node closures.
export async function settle() {
  await document.fonts.ready
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  const active = () =>
    document
      .getAnimations()
      .filter(
        (a) =>
          (a.playState === 'running' || a.pending) && Number.isFinite(a.effect?.getComputedTiming().endTime),
      )
  // A theme can update data-theme a frame before a child's transition starts.
  await frame()
  for (let quiet = 0; quiet < 2;) {
    quiet = active().length ? 0 : quiet + 1
    await frame()
  }
}

// Wait until a scroll animation has reached the start or end and stayed there. Playwright's
// waitForFunction accepts the promise of an async condition as success, so it cannot do this.
export async function restAtEdge(node, bottom) {
  const deadline = performance.now() + 3500
  for (let still = 0, last; still < 3;) {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    const top = node.scrollTop
    const left = bottom ? node.scrollHeight - node.clientHeight - top : top
    still = top === last && left <= 1 && (!bottom || top > 0) ? still + 1 : 0
    last = top
    if (performance.now() > deadline)
      throw Error('Scrolling stopped ' + Math.round(left) + 'px from the ' + (bottom ? 'end' : 'start'))
  }
}

// An effect that updates state after every render never lets the page rest. React warns about it only
// in development builds, after 50 renders in a row, so a production page spins without any message.
// Count the same chain through the DevTools hook. It grows when nothing but the effects of one render,
// or promises they resolved, scheduled the next. Input, timers and animation frames start it over.
// A click that leads to such promises loops inside one microtask queue and freezes the page, which can
// no longer be asked for its counts. Report the chain over the console as soon as it passes the limit.
export function watchRenders({ longest, signal }) {
  if (window.__REACT_DEVTOOLS_GLOBAL_HOOK__) return
  const seen = (window.__kijunRenders = { commits: 0, chain: 0 })
  let chains = new WeakMap()
  const restart = () => {
    chains = new WeakMap()
  }
  for (const name of ['requestAnimationFrame', 'setTimeout', 'setInterval']) {
    const schedule = window[name]
    const watched = (callback) =>
      function (...args) {
        restart()
        return callback.apply(this, args)
      }
    window[name] = (callback, ...rest) =>
      schedule.call(window, typeof callback === 'function' ? watched(callback) : callback, ...rest)
  }
  for (const type of ['keydown', 'input', 'click', 'pointermove', 'wheel'])
    window.addEventListener(type, restart, { capture: true, passive: true })
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    onCommitFiberRoot(id, root) {
      seen.commits++
      const last = chains.get(root)
      // Without effects after the last render, nothing links it to this one.
      // Work this render already left behind, such as a deferred value, does not count either.
      chains.set(root, { length: last?.effects ? last.length : 0, pending: root.pendingLanes })
    },
    onPostCommitFiberRoot(id, root) {
      const chain = chains.get(root)
      if (!chain) return
      chain.effects = true
      const follow = (turns) => {
        if (chains.get(root) !== chain) return
        if (root.pendingLanes & ~chain.pending) {
          seen.chain = Math.max(seen.chain, ++chain.length)
          if (chain.length === longest + 1) console.debug(signal + JSON.stringify(seen))
        } else if (turns) queueMicrotask(() => follow(turns - 1))
        else chain.length = 0
      }
      follow(20)
    },
  }
}

export function measure({ shell, queue, themeRoot, sizes }) {
  const issues = []
  const root = document.querySelector(themeRoot)
  const result = { width: innerWidth, theme: root?.getAttribute('data-theme'), issues }
  if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('page-overflow')
  if (queue) {
    const rows = [...document.querySelectorAll(queue.rows)]
    if (!rows.length) issues.push('queue-rows')
    const words = (queue.statuses ?? []).slice().sort((a, b) => b.length - a.length)
    const failures = []
    let labels = 0
    for (const [index, row] of rows.entries()) {
      if (!words.length) break
      const bounds = row.getBoundingClientRect()
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
      let status
      while (walker.nextNode()) {
        const node = walker.currentNode
        const word = words.find((w) => node.data.includes(w))
        if (!word) continue
        const start = node.data.lastIndexOf(word)
        const range = document.createRange()
        range.setStart(node, start)
        range.setEnd(node, start + word.length)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0)
        if (
          !rects.length ||
          !node.parentElement.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        )
          continue
        status = rects.every(
          (r) =>
            Math.abs(r.top - rects[0].top) <= 1 &&
            r.height > 2 &&
            r.left >= bounds.left - 1 &&
            r.right <= bounds.right + 1 &&
            r.top >= bounds.top - 1 &&
            r.bottom <= bounds.bottom + 1,
        )
      }
      // The caller supplies text samples for measuring wrapping. An unmatched
      // label is outside this measurement, never a data or state violation.
      if (status !== undefined) labels++
      if (status === false) failures.push({ index, reason: 'split-or-clipped' })
    }
    result.queue = { rows: rows.length, labels, failures }
    if (failures.length) issues.push('queue-status')
  }
  if (shell) {
    const metrics = {}
    const box = (name) => {
      const els = [...document.querySelectorAll(shell[name])].filter((el) => el.getClientRects().length)
      if (els.length !== 1) {
        issues.push('shell-' + name + '-missing')
        return {}
      }
      const { width, height, x, y } = els[0].getBoundingClientRect()
      return (metrics[name] = { width, height, x, y })
    }
    const near = (value, n, code) => {
      if (!Number.isFinite(value) || Math.abs(value - n) > 1) issues.push('shell-' + code)
    }
    const header = box('header'),
      panel = shell.panel ? box('panel') : undefined,
      list = shell.queue ? box('queue') : undefined
    near(
      header.height,
      innerWidth <= (sizes?.mobileMax ?? 800) ? (sizes?.mobileHeader ?? 52) : (sizes?.header ?? 56),
      'header-height',
    )
    // A wrapped selector can extend above a perfectly sized header without
    // changing the document width. Inspect the visible controls themselves.
    const controls = document.querySelectorAll(
      ':is(' + shell.header + ') :is(button, a[href], input, select, [role="combobox"])',
    )
    if (
      [...controls].some((el) => {
        if (el.closest('dialog, [role="menu"], [role="listbox"], [hidden], [inert]')) return false
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false
        const rect = el.getBoundingClientRect()
        return (
          rect.width > 1 &&
          rect.height > 1 &&
          (rect.top < Math.max(0, header.y) - 1 ||
            rect.bottom > header.y + header.height + 1 ||
            rect.left < -1 ||
            rect.right > innerWidth + 1)
        )
      })
    )
      issues.push('shell-header-clipped')
    if (innerWidth > (sizes?.mobileMax ?? 800)) {
      const rail = box('rail'),
        mark = box('mark')
      near(rail.width, sizes?.rail ?? 60, 'rail-width')
      near(mark.width, 24, 'mark-width')
      near(mark.height, 21, 'mark-height')
    }
    if (!panel || !list) {
      result.shell = metrics
      return result
    }
    if (innerWidth > (sizes?.stackMax ?? 950)) {
      const target = Math.min(370, Math.max(300, innerWidth * 0.24))
      near(list.width, target, 'queue-width')
      near(list.x, sizes?.rail ?? 60, 'queue-x')
      near(panel.x, (sizes?.rail ?? 60) + 1 + target, 'panel-x')
      near(panel.y, (sizes?.header ?? 56) + 1, 'panel-y')
      near(panel.x + panel.width, innerWidth - (sizes?.inset ?? 12), 'right')
      near(panel.y + panel.height, innerHeight - (sizes?.inset ?? 12), 'bottom')
      if (document.documentElement.scrollHeight > innerHeight + 1) issues.push('shell-document-scroll')
    } else {
      if (list.y + list.height > panel.y + 1) issues.push('shell-stack')
      if (list.height > (innerWidth <= 540 ? 341 : 397)) issues.push('shell-queue-height')
    }
    result.shell = metrics
  }
  return result
}

// axe can report identical foreground and background as incomplete, e.g. a text
// node inside a layout component inside a selected button. Inspect that text too.
export function readTextContrast(selector) {
  const roots = [...document.querySelectorAll(selector)].filter((el) => el.getClientRects().length)
  const failures = [],
    unresolved = []
  const parse = (value) => {
    if (!/^rgba?\(/.test(value)) return null
    const [r, g, b, a = 1] = value.match(/[\d.]+/g).map(Number)
    return [r, g, b, a]
  }
  const composite = (fg, bg) => fg.slice(0, 3).map((v, i) => v * fg[3] + (1 - fg[3]) * bg[i])
  const lum = (c) =>
    c
      .map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
  let count = 0,
    minimum = null
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode,
        el = node.parentElement
      if (
        !node.data.trim() ||
        el.closest('svg,style,script,[hidden],[inert],button:disabled,[aria-disabled=true]')
      )
        continue
      const range = document.createRange()
      range.selectNodeContents(node)
      if (
        ![...range.getClientRects()].some((r) => r.width > 1 && r.height > 1) ||
        !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
      )
        continue
      const style = getComputedStyle(el)
      if (
        style.clipPath === 'inset(50%)' ||
        (el.offsetWidth <= 1 && el.offsetHeight <= 1 && style.overflow === 'hidden')
      )
        continue
      const run = ++count,
        layers = []
      let solid = false
      for (let n = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n),
          c = parse(cs.backgroundColor)
        if (!c || cs.backgroundImage !== 'none' || Number(cs.opacity) !== 1 || cs.mixBlendMode !== 'normal')
          break
        layers.push(c)
        if (c[3] === 1) {
          solid = true
          break
        }
        if (n.matches('dialog[open],:popover-open')) break
      }
      const color = parse(style.color)
      if (!solid || !color) {
        unresolved.push(run)
        continue
      }
      const bg = layers.reverse().reduce((base, layer) => composite(layer, base), [255, 255, 255])
      const [lo, hi] = [lum(bg), lum(composite(color, bg))].sort((a, b) => a - b)
      const ratio = (hi + 0.05) / (lo + 0.05),
        size = parseFloat(style.fontSize)
      const required = size >= 24 || (size >= 18.67 && Number(style.fontWeight) >= 700) ? 3 : 4.5
      const observed = Number(ratio.toFixed(3))
      minimum = minimum === null ? observed : Math.min(minimum, observed)
      if (ratio < required) failures.push({ run, tag: el.tagName, observed, required })
    }
  }
  return { count, minimum, failures, unresolved }
}

export function watchStory() {
  const log = (window.__kijunEvents = [])
  const poll = setInterval(() => {
    const channel = window.__STORYBOOK_ADDONS_CHANNEL__ || window.__STORYBOOK_PREVIEW__?.channel
    if (!channel?.on) return
    clearInterval(poll)
    for (const event of [
      'storyFinished',
      'playFunctionThrewException',
      'storyThrewException',
      'unhandledErrorsWhilePlaying',
      'storyErrored',
    ]) {
      channel.on(event, (entry) =>
        log.push({ event, id: entry?.storyId || entry?.id, status: entry?.status }),
      )
    }
  }, 1)
}

// Generic div/span names can be ignored even when axe puts them in "incomplete".
// Keep just the counts. Screenshots are already available to locate the affected area.
// Audit focus at a screenshot boundary. Do not serialize DOM, names or model data.
export function focusIssues() {
  const issues = []
  const visible = (el) =>
    el.getClientRects().length && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  const current = document.activeElement
  if (
    current &&
    current !== document.body &&
    (current.matches(':disabled') || current.closest('[aria-hidden="true"],[hidden],[inert]'))
  )
    issues.push('hidden-focus')
  const modals = [
    ...document.querySelectorAll(
      'dialog:modal,[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]',
    ),
  ].filter(visible)
  if (modals.length && !modals.some((el) => el.contains(current))) issues.push('modal-focus')
  if (
    [...document.querySelectorAll('[tabindex]')].some(
      (el) => el.tabIndex > 0 && !el.matches(':disabled') && !el.closest('[inert]') && visible(el),
    )
  )
    issues.push('tab-order')
  return issues
}

export function genericNames() {
  const nodes = document.querySelectorAll(':is(div,span,pre):is([aria-label],[aria-labelledby])')
  return [...nodes].filter((el) => {
    const role = el.getAttribute('role')?.trim()
    return (
      (!role || role === 'generic') &&
      !el.isContentEditable &&
      !el.closest('[hidden],[aria-hidden=true],[inert]') &&
      el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
      (el.getAttribute('aria-label')?.trim() || el.getAttribute('aria-labelledby')?.trim())
    )
  }).length
}

export function storyState(id) {
  const render = window.__STORYBOOK_PREVIEW__?.currentRender
  const events = window.__kijunEvents
  return {
    matches: render?.story?.id === id,
    hasPlay: typeof render?.story?.playFunction === 'function',
    phase: render?.phase,
    events,
    error:
      document.body.classList.contains('sb-show-errordisplay') ||
      document.body.classList.contains('sb-show-nopreview'),
  }
}
