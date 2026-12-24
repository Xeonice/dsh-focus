import { lstatSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { skillFiles } from './skill-files.mjs'
import { template, validateFeedback } from '../src/guide/feedback-schema.ts'

export function installSkill(args) {
  if (args.length && !(args.length === 1 && args[0] === '--dry-run'))
    throw Error('用法 kijun skill [--dry-run]')
  const root = '.agents/skills/kijun-design'
  const dirs = ['.agents', '.agents/skills', root, root + '/agents', root + '/references']
  for (const dir of dirs) {
    const stat = lstatSync(dir, { throwIfNoEntry: false })
    if (stat && !stat.isDirectory()) throw Error('请检查目标目录，不能经链接写入 ' + dir)
  }
  const pending = []
  for (const file of skillFiles) {
    const path = root + '/' + file
    const text = readFileSync(new URL('../skills/kijun-design/' + file, import.meta.url), 'utf8')
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat) pending.push({ path, text })
    else if (!stat.isFile() || stat.nlink !== 1 || readFileSync(path, 'utf8') !== text)
      throw Error('保留已有 Skill。请与包内 skills/kijun-design/ 对比后合并 ' + path)
  }
  const dryRun = args.includes('--dry-run')
  if (!dryRun && pending.length) {
    for (const dir of dirs) mkdirSync(dir, { recursive: true })
    for (const { path, text } of pending) writeFileSync(path, text, { flag: 'wx' })
  }
  return { root, dryRun, changes: pending.map((p) => p.path) }
}

export function supported(db, ref) {
  return db.entries.some((e) => e.id === ref) || db.references.some((e) => e.route === ref)
}

export function readReport(file) {
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.size > 32000) throw Error('请选择小于 32 KB 的反馈 JSON 文件。')
  let data
  try {
    data = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    throw Error('反馈文件不是有效的 JSON。')
  }
  return validateFeedback(data)
}

export function localCommand(db, command, args) {
  if (command === 'skill') return { version: db.version, ...installSkill(args) }
  if (args[0] === '--check' && args.length === 2) {
    const { reference, version } = readReport(args[1])
    if (version !== db.version) throw Error('请用与反馈相同版本的包校验。')
    if (!supported(db, reference)) throw Error('反馈引用不属于这个版本。')
    return { ok: true, reference, version }
  }
  if (args.length !== 1 || !supported(db, args[0]))
    throw Error('用法 kijun feedback <Story ID 或规范路径> 或 feedback --check <文件路径>')
  return template(db.version, args[0])
}
