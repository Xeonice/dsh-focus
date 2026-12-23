// Exercise the actual project ZIP outside this repository, with its own module resolution.
import { unzipSync } from 'fflate'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, mkdtempSync, rmSync, writeFileSync, readdirSync } from 'node:fs'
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
      execFileSync(process.execPath, ['node_modules/@douglas-agent/kijun/scripts/design.mjs', ...args, '--json'], opts),
    )
  assert.deepEqual(cli('init', 'src', '--dry-run').changes, [])
  assert.deepEqual(cli('skill', '--dry-run').changes, [])
  const check = cli('check', 'src')
  assert.equal(check.version, pkg.version)
  assert.ok(check.ok && check.components.includes('Queue') && check.components.includes('Dialog'))
  npm('run', 'verify')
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
} catch (error) {
  if (error.stdout) console.error(error.stdout)
  if (error.stderr) console.error(error.stderr)
  throw error
} finally {
  rmSync(folder, { recursive: true, force: true })
}
