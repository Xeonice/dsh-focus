import { readFileSync, writeFileSync, renameSync, copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// After the original downloaded inbox has passed, make a separate application
// using only files and Storybook snippets from that installed package.
export function verifyApplication(folder, cli, npm) {
  const from = (...path) => join(folder, ...path)
  const examples = from('node_modules/@douglas-agent/kijun/examples/application')
  renameSync(from('src'), from('original-inbox'))
  mkdirSync(from('src'))
  copyFileSync(from('original-inbox', 'styles.d.ts'), from('src', 'styles.d.ts'))
  for (const file of ['Application.stories.tsx', 'main.tsx', 'root.css']) {
    copyFileSync(join(examples, file), from('src', file))
  }
  copyFileSync(join(examples, 'kijun.application.mjs'), from('kijun.application.mjs'))
  const original = cli('show', 'kijun-appshell--default')
  const source = original.selected.storyExample
  assert.match(source, /export default function Example/)
  assert.match(source, /import '@douglas-agent\/kijun\/kijun.css'/)
  writeFileSync(from('src/Application.tsx'), source)
  const config = JSON.parse(readFileSync(from('kijun.json')))
  config.pages = {
    home: {
      entry: 'src/Application.tsx',
      root: 'src/main.tsx',
      frame: 'app',
      content: 'queue',
      capabilities: { account: true, project: true },
      config: 'kijun.application.mjs',
    },
  }
  writeFileSync(from('kijun.json'), JSON.stringify(config, null, 2))
  const plan = cli('preflight', 'ui', '--page', 'home', '--project')
  assert.ok(plan.ok)
  assert.equal(plan.executed, false)
  assert.equal(plan.page.frame, 'app')
  assert.ok(plan.project.browserReview.targets.some((t) => t.target === 'account-menu'))
  // Each copied story is compiled in the consumer's type environment. Stories
  // are samples, not additional roots that can satisfy application checks.
  const files = from('src/__fixtures__')
  mkdirSync(files)
  const components = [
    'AppShell',
    'AccountMenu',
    'QueuePage',
    'PageHeader',
    'RecordBrowser',
    'QueryTable',
    'EvidenceBlock',
    'ChangeSummary',
    'DetailLayout',
    'FormPreviewLayout',
    'ReviewLayout',
  ]
  let copies = 0
  for (const name of components) {
    const entry = cli('show', name)
    assert.equal(entry.kind, 'react')
    assert.ok(Object.keys(entry.checks).length)
    for (const story of entry.stories) {
      const sample = cli('show', story.id).selected.storyExample
      assert.match(sample, /@douglas-agent\/kijun/)
      writeFileSync(join(files, story.id + '.tsx'), sample)
      copies++
    }
  }
  assert.ok(copies >= components.length)
  cli('check', 'src')
  npm('run', 'typecheck')
  npm('run', 'build')
  npm('run', 'build:storybook')
  mkdirSync(from('test-results'), { recursive: true })
  const paths = () => readdirSync(from('test-results')).filter((n) => n.startsWith('kijun-browser-'))
  const before = new Set(paths())
  npm('run', 'test:browser', '--', '--page', 'home')
  const after = paths().filter((n) => !before.has(n))
  assert.equal(after.length, 1)
  const report = JSON.parse(readFileSync(from('test-results', after[0], 'report.json')))
  assert.ok(report.ok)
  for (const { name } of report.engines) {
    const screens = report.checks.filter((r) => r.engine === name && r.kind === 'screen')
    assert.equal(screens.length, 20)
    const details = screens.flatMap((r) => r.probes)
    for (const [id, state, count] of [
      ['account-menu', 'opened', 4],
      ['app-toggle', 'resized', 2],
      ['queue-return', 'end', 4],
      ['app-frame', 'breakpoint', 2],
    ]) {
      assert.equal(details.filter((r) => r.id === id && r.state === state && r.ok).length, count)
    }
  }
  console.log(
    'Kijun · installed AppShell, registered home, ' +
      copies +
      ' copied examples · ' +
      report.passed +
      ' browser checks',
  )
}
