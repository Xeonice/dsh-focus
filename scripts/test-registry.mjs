// Exercise the documented npm installation without a repository checkout, cache or user credentials.
import assert from 'node:assert/strict'
import { skillFiles } from './skill-files.mjs'
import { copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { json, read } from './release-version.mjs'
import { verifyPackage } from './release-npm.mjs'

const registry = 'https://registry.npmjs.org/'
const pkg = json('package.json')
const release = json('release.json')
const lock = json('package-lock.json')
const app = mkdtempSync(join(tmpdir(), 'kijun-registry-'))
const inside = (path) => join(app, path)
const bin = inside('node_modules/.bin/kijun')
const command = (file, ...args) =>
  execFileSync(file, args, {
    cwd: app,
    encoding: 'utf8',
    timeout: 180000,
    env: {
      PATH: process.env.PATH,
      HOME: app,
      npm_config_userconfig: '/dev/null',
      npm_config_cache: inside('.npm'),
    },
  })
const cli = (...args) => JSON.parse(command(bin, ...args, '--json'))

try {
  assert.equal(pkg.name, '@douglas-agent/kijun')
  assert.equal(pkg.version, release.version)
  writeFileSync(
    inside('package.json'),
    JSON.stringify({ name: 'kijun-consumer', private: true, type: 'module' }),
  )
  command(
    'npm',
    'install',
    '--save-exact',
    pkg.name + '@' + pkg.version,
    ...['react', 'react-dom'].map((peer) => peer + '@' + lock.packages['node_modules/' + peer].version),
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--registry=' + registry,
  )
  const location = 'node_modules/' + pkg.name
  const installed = json(inside('package-lock.json')).packages[location]
  assert.equal(json(inside('package.json')).dependencies[pkg.name], pkg.version)
  assert.equal(installed.version, pkg.version)
  const url = registry + pkg.name + '/-/kijun-' + pkg.version + '.tgz'
  assert.equal(installed.resolved, url)
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) })
  assert(response.ok, 'Cannot download public npm archive')
  const file = verifyPackage(
    release,
    json(inside(location + '/package.json')),
    Buffer.from(await response.arrayBuffer()),
  )
  assert.equal(installed.integrity, file.integrity)

  writeFileSync(
    inside('render.mjs'),
    `
    import assert from 'node:assert/strict'
    import { readFileSync } from 'node:fs'
    import { createElement as h } from 'react'
    import { renderToStaticMarkup } from 'react-dom/server'
    import { Button, KijunMark, Theme } from '@douglas-agent/kijun'
    const render = (mode) => renderToStaticMarkup(h(Theme, { mode },
      h(KijunMark, { label: 'Kijun', variant: 'wordmark' }), h(Button, null, '保存')))
    for (const mode of ['light', 'dark']) {
      const html = render(mode)
      assert(html.includes('data-kijun-logo="wordmark"') && html.includes('aria-label="Kijun"'))
      assert(html.includes('<button') && html.includes('保存'))
    }
    const css = new URL(import.meta.resolve('@douglas-agent/kijun/kijun.css'))
    assert(readFileSync(css, 'utf8').includes('--ah-text-primary'))
  `,
  )
  command(process.execPath, 'render.mjs')
  mkdirSync(inside('src'))
  for (const name of ['TaskInbox.tsx', 'task-inbox.css'])
    copyFileSync(inside(location + '/examples/' + name), inside('src/' + name))
  assert.equal(cli('init', 'src').version, pkg.version)
  assert.equal(cli('skill').changes.length, skillFiles.length)
  for (const file of skillFiles)
    assert.equal(read(inside('.agents/skills/kijun-design/' + file)), read('skills/kijun-design/' + file))
  assert.ok(cli('browser', '--help').usage.includes('kijun browser'))
  const plan = cli('preflight', 'ui', '--layout', 'shell')
  assert.equal(plan.version, pkg.version)
  assert.equal(plan.executed, false)
  assert.equal(plan.scope, 'ui')
  assert.ok(plan.references.includes('kijun-drawer--navigation'))
  assert.ok(plan.selectors.includes('shell.drawer'))
  assert.equal(cli('show', 'kijun-kijunmark--lockup').version, pkg.version)
  assert.equal(cli('show', 'kijun-dialog--draft').version, pkg.version)
  const report = cli('check')
  assert(
    report.ok &&
      report.components.includes('Button') &&
      report.stories.Queue.includes('kijun-queue--keyboard'),
  )
  console.log(
    'Verified anonymous npm installation, archive integrity, rendering and project rules',
    pkg.name,
    pkg.version,
  )
} finally {
  rmSync(app, { recursive: true, force: true })
}
