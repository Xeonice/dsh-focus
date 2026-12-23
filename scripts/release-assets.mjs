import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { readFileSync, writeFileSync, readdirSync, copyFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { allowed, verifyFiles } from '../context7/ci/context7.mjs'
import { read, json, encode, sourceRepo, site } from './release-version.mjs'

export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export function assets(version) {
  assert.match(version, /^\d+\.\d+\.\d+$/)
  return [
    'kijun-' + version + '.tgz',
    'kijun-skill-' + version + '.zip',
    'kijun-react-starter-' + version + '.zip',
    'kijun-context7-' + version + '.zip',
    'kijun-offline-' + version + '.zip',
    'kijun-storybook-' + version + '.zip',
  ]
}

function checksums(dir, names) {
  return Object.fromEntries(names.map((n) => [n, hash(readFileSync(join(dir, n)))]))
}
const sums = (digests) =>
  Object.entries(digests)
    .map(([name, digest]) => digest + '  ' + name + '\n')
    .join('')

export function verifyAssets(version, dir = '.release') {
  const names = assets(version)
  assert.deepEqual(readdirSync(dir).sort(), [...names, 'SHA256SUMS.txt'].sort())
  const digests = checksums(dir, names)
  assert.equal(read(join(dir, 'SHA256SUMS.txt')), sums(digests))
  const unzip = (...args) => execFileSync('unzip', args, { maxBuffer: 32 * 1024 * 1024 })
  const archive = join(dir, names[3])
  const paths = unzip('-Z1', archive).toString().trimEnd().split('\n')
  assert.equal(new Set(paths).size, paths.length)
  const files = {}
  for (const name of paths) {
    assert(allowed.test(name), 'Unexpected public entry')
    files[name] = unzip('-p', archive, name).toString()
  }
  assert.equal(files['.github/context7.mjs'], read('context7/ci/context7.mjs'))
  assert.equal(files['.github/workflows/context7.yml'], read('context7/ci/context7.yml'))
  const contract = verifyFiles(files)
  assert.equal(contract.version, version)
  const pkg = JSON.parse(
    execFileSync('tar', ['-xOzf', join(dir, names[0]), 'package/package.json'], { encoding: 'utf8' }),
  )
  assert.equal(pkg.name, '@douglas-agent/kijun')
  assert.equal(pkg.version, version)
  assert(!pkg.private)
  assert.equal(pkg.repository.url, 'git+https://github.com/' + sourceRepo + '.git')
  assert.equal(pkg.homepage, site + '/')
  assert.deepEqual(pkg.publishConfig, { access: 'public', registry: 'https://registry.npmjs.org/' })
  assert.equal(hash(unzip('-p', join(dir, names[2]), 'vendor/' + names[0])), digests[names[0]])
  for (const name of names.slice(0, 4))
    assert.equal(hash(unzip('-p', join(dir, names[5]), 'bundle/' + name)), digests[name])
  assert.deepEqual(JSON.parse(unzip('-p', join(dir, names[5]), 'kijun-release.json')), contract)
  assert.equal(
    hash(unzip('-p', join(dir, names[4]), 'spec.html')),
    hash(unzip('-p', join(dir, names[5]), 'bundle/preview/spec.html')),
  )
  return { ...contract, files, digests: { ...digests, ...checksums(dir, ['SHA256SUMS.txt']) } }
}

async function build() {
  const { plan } = await import('./context7-sync.mjs')
  const { archive } = await import('./context7.mjs')
  const { version, marker } = await plan()
  const names = assets(version)
  mkdirSync('.release', { recursive: true })
  for (const name of names.slice(0, 4))
    copyFileSync(join('storybook-static/bundle', name), join('.release', name))
  const standalone = Object.fromEntries(['index.html', 'spec.html'].map((p) => [p, read('preview/' + p)]))
  writeFileSync(join('.release', names[4]), archive(standalone))
  writeFileSync('storybook-static/kijun-release.json', encode({ version, marker }))
  const { zipSync } = await import('fflate')
  const files = {}
  for (const item of readdirSync('storybook-static', { withFileTypes: true, recursive: true })) {
    if (item.isDirectory()) continue
    assert(item.isFile(), 'Unexpected symlink in Storybook')
    const file = join(item.parentPath, item.name)
    const path = file.slice('storybook-static/'.length)
    assert(!/(^|\/)\.|[\r\n\\]/.test(path), 'Unexpected path in Storybook')
    const data = readFileSync(file)
    if (!/\.(?:zip|tgz|woff2?|png|jpe?g|gif|webp|ico|avif)$/i.test(path)) {
      assert(
        !/\/Users\/\w+\/|\/home\/runner\/work\/|\/var\/folders\/|(?:gh[pousr]_|github_pat_|ctx7sk-)\w{12,}|-----BEGIN (?:OPENSSH )?PRIVATE KEY-----/.test(
          data.toString(),
        ),
        'Private data in ' + path,
      )
    }
    files[path] = data
  }
  const ordered = Object.fromEntries(
    Object.keys(files)
      .sort()
      .map((k) => [k, files[k]]),
  )
  writeFileSync(join('.release', names[5]), zipSync(ordered, { level: 6, mtime: new Date(2020, 0, 1) }))
  writeFileSync('.release/SHA256SUMS.txt', sums(checksums('.release', names)))
  const verified = verifyAssets(version)
  console.log('Verified public assets', verified.version, Object.keys(verified.digests))
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await build()
