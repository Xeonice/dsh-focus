// Maintainer-only workflow. A submission is data, never code, a command, or a patch.
import { createHash } from 'node:crypto'
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  lstatSync,
  readdirSync,
  renameSync,
  realpathSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readReport, supported } from './integration.mjs'
import { loadIndex } from './design-data.mjs'
const hash = (input) => createHash('sha256').update(input).digest('hex')
const summary = ({ id, status, report, target, fix }) => ({
  id,
  status,
  version: report.version,
  reference: report.reference,
  target: target?.file,
  fix,
})
function source(file, regression = false) {
  const eligible = regression
    ? /^(?:tests\/test-[\w-]+\.mjs|scripts\/test-[\w-]+\.mjs|stories\/[\w/-]+\.stories\.tsx)$/
    : /^(?:(?:tokens|src|stories|docs|context7|skills|\.storybook|scripts)\/[\w./-]+|component-manifest\.json|DESIGN\.md|AGENTS\.md)$/
  if (
    !file ||
    !eligible.test(file) ||
    file.includes('..') ||
    file.includes('generated/') ||
    realpathSync(file) !== resolve(file) ||
    !lstatSync(file).isFile()
  )
    throw Error('请提供仓库内的规范源文件或自动化回归用例。')
  return { file, hash: hash(readFileSync(file)) }
}
const versionParts = (v) => v.split('.').map(Number)
const older = (a, b) => {
  const av = versionParts(a),
    bv = versionParts(b)
  const i = av.findIndex((n, i) => n !== bv[i])
  return i !== -1 && av[i] < bv[i]
}

export async function workflow(
  [cmd, key, arg, test],
  {
    dir = '.focus-feedback',
    runChecks = () => execFileSync('npm', ['run', 'verify'], { stdio: 'inherit' }),
    release = async () => (await import('./context7-sync.mjs')).plan(),
    confirm = async (marker) =>
      (await (await import('./context7-sync.mjs')).refreshIndex(marker, { statusOnly: true })).indexed,
  } = {},
) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (!lstatSync(dir).isDirectory()) throw Error('不能通过链接写入反馈目录')
  function lookup(id) {
    if (!/^[a-f0-9]{12}$/.test(id)) throw Error('请使用 feedback list 返回的编号')
    const file = join(dir, id + '.json')
    if (!lstatSync(file).isFile()) throw Error('无效的反馈记录')
    return JSON.parse(readFileSync(file, 'utf8'))
  }
  function save(row, status) {
    row.status = status
    row.history.push({ status, at: new Date().toISOString() })
    const tmp = join(dir, row.id + '.' + process.pid + '.tmp')
    writeFileSync(tmp, JSON.stringify(row, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
    renameSync(tmp, join(dir, row.id + '.json'))
    return summary(row)
  }
  if (cmd === 'list')
    return readdirSync(dir)
      .filter((f) => /^[a-f0-9]{12}\.json$/.test(f))
      .map((f) => summary(lookup(f.slice(0, 12))))
  const { db } = await loadIndex()
  if (cmd === 'import' && key) {
    const report = readReport(key)
    if (older(db.version, report.version)) throw Error('来源版本较新，请先更新维护仓库。')
    const reference = arg || report.reference
    if (!supported(db, reference) || (arg && !older(report.version, db.version)))
      throw Error('当前版本找不到反馈引用，旧版请在文件路径后提供对应的新引用。')
    const id = hash(JSON.stringify(report, Object.keys(report).sort())).slice(0, 12)
    if (lstatSync(join(dir, id + '.json'), { throwIfNoEntry: false })) return summary(lookup(id))
    return save({ id, report, reference, history: [] }, 'received')
  }
  if (!key || !['accept', 'defer', 'verify', 'close'].includes(cmd))
    throw Error(
      '用法 feedback import <文件> [新版引用] | list | accept <编号> <源文件> | defer <编号> | verify <编号> <引用> <回归用例路径> | close <编号>',
    )
  const row = lookup(key)
  if (row.id !== key || row.status === 'closed') throw Error('反馈编号无效或已关闭。')
  if (cmd === 'defer' && ['received', 'accepted'].includes(row.status)) return save(row, 'deferred')
  if (cmd === 'accept' && ['received', 'deferred'].includes(row.status)) {
    row.target = source(arg)
    return save(row, 'accepted')
  }
  if (cmd === 'verify' && ['accepted', 'verified'].includes(row.status)) {
    const change = source(row.target.file)
    if (change.hash === row.target.hash) throw Error('尚未修改受理时登记的规范源文件。')
    const regression = source(test, true)
    // The check command is constant. Never interpolate submissions or execute a supplied test path.
    await runChecks()
    const { db: next } = await loadIndex()
    if (!supported(next, arg)) throw Error('回填引用未进入本次构建。')
    if (source(change.file).hash !== change.hash || source(test, true).hash !== regression.hash)
      throw Error('验证中源文件发生变化，请重新检查。')
    const { version, marker } = await release()
    if (version !== next.version || older(version, row.report.version)) throw Error('请核对回填版本。')
    row.fix = { reference: arg, version, marker, change, regression }
    return save(row, 'verified')
  }
  if (cmd === 'close' && row.status === 'verified') {
    const { marker, change, regression } = row.fix
    if (
      (await release()).marker !== marker ||
      source(change.file).hash !== change.hash ||
      source(regression.file, true).hash !== regression.hash
    )
      throw Error('发布内容已变更，请重新验证。')
    if (!(await confirm(marker))) throw Error('尚未检索到对应的发布版本。')
    return save(row, 'closed')
  }
  throw Error('当前状态不允许执行该操作。')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    console.log(JSON.stringify(await workflow(process.argv.slice(2)), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
