// Follow-up diagnostic, outside the 17 frozen criteria. Must never update a sealed draft.
import { chromium, firefox, webkit } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { settle } from '../../scripts/browser/inspect.mjs'
import assert from 'node:assert/strict'

const [labArg, label = 'final', group = 'queue-return'] = process.argv.slice(2)
assert([label, group].every((name) => /^[a-zA-Z0-9_-]+$/.test(name)))
const lab = resolve(labArg),
  scores = join(lab, 'evaluations', label)
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const plan = read(join(lab, 'plan/protocol.json'))
assert(read(join(scores, 'summary.json')).finished)
const out = join(lab, group)
mkdirSync(out)
const result = {}

function observe({ shell }) {
  const queue = document.querySelector(shell.queue)
  const top = queue.getBoundingClientRect().top
  const rect = (el) => el.getBoundingClientRect()
  const heading = queue.querySelector('h1,h2,[role=heading]')
  const input = queue.querySelector('input')
  return {
    heading: Math.round(rect(heading).y),
    headVisible: rect(heading).y >= top - 1,
    search: input ? Math.round(rect(input).y) : null,
    searchVisible: !!input && rect(input).top >= top - 1,
    queueTop: queue.scrollTop,
    focus: document.activeElement.getAttribute('data-id') || document.activeElement.tagName,
    panelTop: document.querySelector(shell.panel).scrollTop,
  }
}
for (const [engine, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch({ ...(engine === 'chromium' ? { channel: 'chrome' } : {}) })
  try {
    for (const k of plan.replicas) {
      for (let n = engine === 'chromium' ? 1 : plan.rounds; n <= plan.rounds; n++) {
        const d = join(scores, k, 'R' + n)
        const key = k + 'R' + n + '-' + engine
        const probe = (result[key] = {})
        const p = await browser.newPage({
          viewport: { width: 1440, height: 900 },
          colorScheme: 'light',
          locale: 'zh-CN',
        })
        p.setDefaultTimeout(3500)
        try {
          const s = read(join(d, 'measured.json')).selectors
          await p.goto(pathToFileURL(join(d, 'page.html')).href)
          const panel = p.locator(s.shell.panel).first()
          await panel.waitFor()
          await p.evaluate(settle)
          probe.before = await p.evaluate(observe, s)
          await panel.focus()
          await p.keyboard.press('End')
          await p.waitForFunction((s) => {
            const e = document.querySelector(s)
            return e.scrollHeight - e.scrollTop - e.clientHeight <= 1
          }, s.shell.panel)
          await p.keyboard.press('Shift+Tab')
          await p.evaluate(settle)
          probe.back = await p.evaluate(observe, s)
          await p.keyboard.press('ArrowUp')
          await p.evaluate(settle)
          probe.change = await p.evaluate(observe, s)
          probe.image = key + '.png'
          await p.screenshot({ path: join(out, probe.image) })
          console.log(
            key,
            probe.before.heading,
            probe.back.focus,
            probe.back.heading,
            probe.change.searchVisible,
          )
        } catch (e) {
          probe.error = String(e.message).slice(0, 300)
        } finally {
          await p.close()
        }
      }
    }
  } finally {
    await browser.close()
  }
}
writeFileSync(join(out, 'observations.json'), JSON.stringify(result, null, 2) + '\n')
