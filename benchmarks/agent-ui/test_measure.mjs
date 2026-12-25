import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inspectSource } from './diagnostics.mjs'
import { selectors, visualRules } from './measure.mjs'

test('reads static selectors without executing consumer code', () => {
  const value = selectors(
    'const shell={queue:".q",panel:"article"};throw Error("do not execute");export default { shell, get themeRoot(){throw Error("run")} }',
  )
  assert.equal(value.shell.queue, '.q')
  assert.equal(value.themeRoot, '[data-theme]')
})
test('font size observation is excluded from the fixed score', () => {
  const m = {
    queue: { rows: 1, labels: 1 },
    theme: 'dark',
    css: { bg: 'rgb(3, 3, 3)', fg: 'rgb(244, 244, 244)', headings: { queue: { px: 32 } } },
    axe: { violations: [] },
    contrast: { failures: [] },
    issues: [],
  }
  assert.deepEqual(visualRules(m, 'dark', 1440), { V1: [], V4: [], V5: [] })
  m.issues = ['shell-panel-x', 'page-overflow']
  m.axe.violations = ['low']
  assert.deepEqual(visualRules(m, 'dark', 951), {
    V2: ['shell-panel-x'],
    V4: ['page-overflow'],
    V5: ['contrast'],
  })
  assert(visualRules(m, 'light', 390).V3.includes('unreachable-navigation'))
})
test('generic naming warning stays conservative', () => {
  const tags = inspectSource(
    'x.tsx',
    'const ui=<><span aria-label="foo"/><div role="group" aria-label="set"/><pre aria-label="log"/><div aria-hidden="true" aria-label="text"/><div {...x} aria-label="test"/></>',
  )
  assert.deepEqual(
    tags.map((t) => t.key),
    ['generic-name', 'generic-name'],
  )
})
test('detects immediate reads but accepts waiting for a scroll condition', () => {
  const before = "async function run(){await page.keyboard.press('End');"
  const after = 'const y=await panel.evaluate(el=>el.scrollTop)}'
  assert.equal(inspectSource('check.mjs', before + after)[0].key, 'scroll-race')
  assert.equal(
    inspectSource('check.mjs', before + 'await page.waitForFunction(()=>ready());' + after).length,
    0,
  )
})
test('heading diagnostic depends on the actual imported component plus queue style', () => {
  const code =
    'import {Typography as T} from "@douglas-agent/kijun";const title=<T as="h1" className="queue">部署记录</T>'
  const css = '.queue {font-size:var(--ah-type-list)}'
  assert.equal(inspectSource('x.tsx', code, css)[0].key, 'heading-size')
  assert.equal(
    inspectSource('x.tsx', code.replace('T as="h1"', 'h1').replace('</T>', '</h1>'), css).length,
    0,
  )
})
