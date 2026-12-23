// This file runs before npm ci and again in a clean checkout in the release job.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

export const sourceRepo = 'Xeonice/kijun'
export const site = 'https://kijun.douglasdong.com'
export const read = (path) => readFileSync(path, 'utf8')
export const json = (path) => JSON.parse(read(path))
export const encode = (obj) => JSON.stringify(obj, null, 2) + '\n'
export const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

export function nextVersion(current, previous, publishedHead) {
  assert.match(current, semver)
  if (!previous) return current
  assert.match(previous, semver)
  const a = current.split('.').map(Number)
  const b = previous.split('.').map(Number)
  assert([...a, ...b].every((n) => Number.isSafeInteger(n) && n < Number.MAX_SAFE_INTEGER))
  const i = a.findIndex((v, index) => v !== b[index])
  if (i < 0) return publishedHead ? current : [a[0], a[1], a[2] + 1].join('.')
  if (a[i] < b[i]) throw Error('The version cannot move backwards')
  return current
}

export const versionFiles = [
  'package.json',
  'package-lock.json',
  'component-manifest.json',
  'README.md',
  'DESIGN.md',
  'docs/08-adoption-and-governance.md',
  'docs/10-agent-implementation.md',
  'CHANGELOG.md',
]
export function setVersion(from, to, date, startDir = '.') {
  assert.match(from, semver)
  assert.match(to, semver)
  const content = Object.fromEntries(versionFiles.map((p) => [p, read(resolve(startDir, p))]))
  const lock = JSON.parse(content['package-lock.json'])
  const pkg = JSON.parse(content['package.json'])
  const manifest = JSON.parse(content['component-manifest.json'])
  assert.equal(pkg.name, '@douglas-agent/kijun')
  for (const obj of [pkg, lock, lock.packages[''], manifest]) {
    assert.equal(obj.version, from, 'Version drift between package, lock and component manifest')
    obj.version = to
  }
  if (from === to) return
  const key = new RegExp('(?<![0-9.])' + from.replaceAll('.', '\\.') + '(?![0-9])', 'g')
  for (const p of versionFiles) {
    if (p === 'CHANGELOG.md') {
      const entry =
        '## ' +
        to +
        ' · ' +
        date +
        '\n\n- [查看相对于 ' +
        from +
        ' 的源码变更](https://github.com/' +
        sourceRepo +
        '/compare/v' +
        from +
        '...v' +
        to +
        ')。同版安装包、示例和规范可从 GitHub Releases 下载。\n\n'
      content[p] = content[p].replace(/^## /m, entry + '## ')
    } else if (p === 'package.json') content[p] = encode(pkg)
    else if (p === 'component-manifest.json') content[p] = encode(manifest)
    else if (p === 'package-lock.json') content[p] = encode(lock)
    else content[p] = content[p].replace(key, to)
    assert(content[p].includes(to), 'No version reference in ' + p)
  }
  for (const path of versionFiles) writeFileSync(resolve(startDir, path), content[path])
}

export function prepare() {
  const sha = git('rev-parse', 'HEAD')
  if (process.env.GITHUB_ACTIONS === 'true') assert.equal(sha, process.env.GITHUB_SHA)
  const previous = existsSync('release.json') ? json('release.json') : null
  const current = json('package.json').version
  const isTagged =
    !!previous &&
    git('tag', '--points-at', sha)
      .split('\n')
      .includes('v' + current)
  const version = nextVersion(current, previous?.version, isTagged)
  const day = new Date((Number(git('show', '-s', '--format=%ct', sha)) + 8 * 3600) * 1000)
    .toISOString()
    .slice(0, 10)
  setVersion(current, version, day)
  return { sha, version, skip: isTagged && version === previous.version }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const info = prepare()
  console.log(info)
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, 'version=' + info.version + '\nskip=' + info.skip + '\n')
}
