import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, readFileSync, writeFileSync, symlinkSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { localCommand } from '../scripts/integration.mjs'
import { workflow } from '../scripts/feedback.mjs'
import { loadIndex } from '../scripts/design-data.mjs'
const { db } = await loadIndex()
const temp = (t) => {
  const path = mkdtempSync(join(tmpdir(), 'kijun-report-'))
  t.after(() => rmSync(path, { force: true, recursive: true }))
  return path
}
const draft = {
  ...localCommand(db, 'feedback', ['kijun-dialog--typed']),
  steps: '输入后取消',
  actual: '原因被清空',
  expected: '保留未发送内容',
  impact: '审查变更',
}
test('feedback uses an exact component, page or chapter and blocks invalid or sensitive fields', (t) => {
  const path = join(temp(t), 'input.json')
  const check = (input) => {
    writeFileSync(path, JSON.stringify(input))
    return localCommand(db, 'feedback', ['--check', path])
  }
  for (const ref of ['kijun--home', 'admin--routes', 'docs/10', 'design/approvals', 'kijun-dialog--draft']) {
    assert.equal(localCommand(db, 'feedback', [ref]).reference, ref)
    assert(check({ ...draft, reference: ref }).ok)
  }
  assert.throws(() => localCommand(db, 'feedback', ['unknown']))
  for (const change of [
    { version: '0.0.1' },
    { steps: '' },
    { reference: 'not-a-story' },
    { theme: 'other' },
    { category: 'other' },
    { actual: 'user@example.invalid' },
    { steps: 'https://app.invalid' },
    { secret: 'literal' },
    { actual: 'Bearer demo' },
    { expected: '-'.repeat(601) },
    { impact: 'token=example-1234567' },
    { actual: ['value'] },
    { actual: '\u202e' },
  ])
    assert.throws(() => check({ ...draft, ...change }))
  assert.throws(() => check({ ...draft, actual: '-'.repeat(32100) }), /32 KB/)
})
test('an external Skill never writes through links or overwrites an existing customization', (t) => {
  const root = temp(t)
  const cli = () =>
    spawnSync(process.execPath, [resolve('scripts/design.mjs'), 'skill'], { cwd: root, encoding: 'utf8' })
  const link = join(root, '.agents')
  symlinkSync(temp(t), link, 'dir')
  assert.notEqual(cli().status, 0)
  rmSync(link)
  assert.equal(cli().status, 0)
  const local = join(root, '.agents/skills/kijun-design/SKILL.md')
  writeFileSync(local, 'preserve me')
  assert.notEqual(cli().status, 0)
  assert.equal(readFileSync(local, 'utf8'), 'preserve me')
})
test('acceptance, a source change, regression checks and actual release confirmation are distinct states', async (t) => {
  const dir = temp(t),
    file = join(dir, 'draft.json')
  const options = {
    dir,
    release: async () => ({ version: db.version, marker: 'published' }),
    confirm: async () => false,
    runChecks: () => {},
  }
  const run = (...args) => workflow(args, options)
  writeFileSync(file, JSON.stringify(draft))
  const row = await run('import', file)
  assert.equal((await run('import', file)).id, row.id)
  assert.equal((await run('list')).length, 1)
  assert.equal((await run('defer', row.id)).status, 'deferred')
  await assert.rejects(run('accept', row.id, '../example'))
  assert.equal((await run('accept', row.id, 'src/system/core.tsx')).status, 'accepted')
  const verify = () => run('verify', row.id, 'kijun-dialog--draft', 'stories/components/Dialog.stories.tsx')
  await assert.rejects(verify(), /尚未修改/)
  await assert.rejects(run('close', row.id))
  // Simulate a previous revision in the isolated ledger, never touch real component sources.
  const ledger = join(dir, row.id + '.json')
  const saved = JSON.parse(readFileSync(ledger))
  saved.target.hash = 'previous-revision'
  writeFileSync(ledger, JSON.stringify(saved))
  options.runChecks = () => {
    throw Error('regression failure')
  }
  await assert.rejects(verify(), /regression failure/)
  assert.equal((await run('list'))[0].status, 'accepted')
  options.runChecks = () => {}
  await assert.rejects(run('verify', row.id, 'not-a-story', 'tests/test-feedback.mjs'), /未进入/)
  assert.equal((await verify()).status, 'verified')
  await assert.rejects(run('close', row.id), /尚未检索/)
  options.confirm = async (marker) => marker === 'published'
  assert.equal((await run('close', row.id)).status, 'closed')
  assert.equal((await run('import', file)).status, 'closed')
  await assert.rejects(run('accept', row.id, 'src/system/core.tsx'))
})
