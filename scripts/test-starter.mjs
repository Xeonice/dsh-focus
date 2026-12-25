// Exercise the actual project ZIP outside this repository, with its own module resolution.
import { verifyApplication } from './test-application.mjs'
import { unzipSync } from 'fflate'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname, sep } from 'node:path'
import assert from 'node:assert/strict'
import pkg from '../package.json' with { type: 'json' }

const base = 'storybook-static/bundle/'
const zip = 'kijun-react-starter-' + pkg.version + '.zip'
const archive = 'kijun-' + pkg.version + '.tgz'
const entries = unzipSync(readFileSync(base + zip))
const folder = mkdtempSync(join(tmpdir(), 'kijun-install-'))
const output = process.env.KIJUN_SHOTS ? resolve(process.env.KIJUN_SHOTS) : join(folder, 'artifacts')
const opts = { cwd: folder, encoding: 'utf8', env: { ...process.env, KIJUN_SHOTS: output } }
try {
  for (const [name, bytes] of Object.entries(entries)) {
    const dest = resolve(folder, name)
    assert.ok(dest.startsWith(folder + sep) && !name.includes('node_modules'), name)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, bytes, { flag: 'wx' })
  }
  assert.ok(readFileSync(base + archive).equals(entries['vendor/' + archive]))
  const npm = (...args) => execFileSync('npm', args, opts)
  npm('ci', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund')
  const cli = (...args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ['node_modules/@douglas-agent/kijun/scripts/design.mjs', ...args, '--json'],
        opts,
      ),
    )
  assert.deepEqual(cli('init', 'src', '--dry-run').changes, [])
  assert.deepEqual(cli('skill', '--dry-run').changes, [])
  const check = cli('check', 'src')
  assert.equal(check.version, pkg.version)
  assert.ok(check.ok && check.components.includes('Queue') && check.components.includes('Dialog'))
  assert.equal(check.browserReview.executed, false)
  assert.ok(check.browserReview.targets.length)
  assert.ok(readFileSync('examples/kijun.browser.mjs').equals(entries['kijun.browser.mjs']))
  const early = cli('preflight', 'ui', '--layout', 'queue', '--project', '--config', 'kijun.browser.mjs')
  assert.equal(early.executed, false)
  assert.deepEqual(early.project, check)
  assert.deepEqual(early.warnings, [])
  assert.ok(early.ok)
  npm('run', 'verify')
  // A config that matched nothing would pass as well, so prove that both hook rules stop the run.
  const broken = join(folder, 'src/Broken.tsx')
  writeFileSync(
    broken,
    `import { useEffect, useState } from 'react'
export function Broken({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  useEffect(() => onOpen(id), [id])
  if (!id) return null
  const [note] = useState('')
  return <p>{note}</p>
}
`,
  )
  // Oxlint picks its text format from the environment, so read the JSON one.
  const lint = spawnSync('npm', ['run', '--silent', 'lint', '--', '--format=json'], opts)
  rmSync(broken)
  assert.equal(lint.status, 1, lint.stdout + lint.stderr)
  assert.deepEqual(
    JSON.parse(lint.stdout)
      .diagnostics.map((item) => item.filename + ' ' + item.code)
      .sort(),
    ['src/Broken.tsx react-hooks(exhaustive-deps)', 'src/Broken.tsx react-hooks(rules-of-hooks)'],
  )
  const evidence = join(folder, 'test-results')
  const reports = readdirSync(evidence).filter((name) => name.startsWith('kijun-browser-'))
  assert.equal(reports.length, 1)
  const reportDir = join(evidence, reports[0])
  const report = JSON.parse(readFileSync(join(reportDir, 'report.json')))
  assert.equal(report.ok, true)
  assert.equal(report.scope, 'ui')
  assert.deepEqual(report.warnings, [])
  assert.equal(report.packageVersion, pkg.version)
  assert.equal(report.version, pkg.version)
  assert.ok(existsSync(join(reportDir, 'report.html')))
  if (process.env.KIJUN_BROWSER_ENGINES === 'all')
    assert.deepEqual(
      report.engines.map((e) => e.name),
      ['chromium', 'firefox', 'webkit'],
    )
  for (const { name } of report.engines) {
    const checks = report.checks.filter((row) => row.engine === name)
    assert.equal(checks.filter((r) => r.measurement?.queue.labels > 0).length, 20)
    assert.equal(checks.filter((r) => r.kind === 'scenario' && r.assertions > 0).length, 3)
    assert.equal(checks.filter((r) => r.kind === 'story' && r.assertions > 0).length, 4)
    assert.equal(checks.filter((r) => r.story?.hasPlay).length, 2)
    for (const row of checks) {
      assert.ok(row.captures.length > 0)
      for (const { file } of row.captures) assert.ok(existsSync(join(reportDir, file)))
    }
  }
  console.log(
    'Kijun · starter browser checks · ' +
      report.passed +
      ' passed · ' +
      report.manual.length +
      ' axe groups to review',
  )
  const files = readdirSync(output)
  for (const label of ['default', 'dark', 'empty', 'failed'])
    assert.ok(files.includes('story-' + label + '.png'))
  for (const width of [320, 390, 1024, 1440])
    for (const mode of ['light', 'dark'])
      for (const state of ['', '-dialog', '-empty'])
        assert.ok(files.includes(width + '-' + mode + state + '.png'))
  console.log(
    'Kijun · installed starter ZIP · ' +
      check.components.length +
      ' public components · typecheck, app, 4 project stories and 8 viewport/theme combinations passed',
  )
  verifyApplication(folder, cli, npm)
} catch (error) {
  if (error.stdout) console.error(error.stdout)
  if (error.stderr) console.error(error.stderr)
  throw error
} finally {
  // Keep failed runs too when a maintainer requested evidence outside the temporary installation.
  const evidence = join(folder, 'test-results')
  if (process.env.KIJUN_SHOTS && existsSync(evidence)) {
    for (const name of readdirSync(evidence).filter((file) => file.startsWith('kijun-browser-')))
      cpSync(join(evidence, name), join(output, name), { recursive: true, force: false, errorOnExist: true })
  }
  rmSync(folder, { recursive: true, force: true })
}
