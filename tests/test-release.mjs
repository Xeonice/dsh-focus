import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { zipSync, strToU8 } from 'fflate'
import { json, read, nextVersion, setVersion, site, versionFiles } from '../scripts/release-version.mjs'
import { assets, hash } from '../scripts/release-assets.mjs'
import { checkRemoteAssets } from '../scripts/release-publish.mjs'
import { archiveFor, install } from '../scripts/host-storybook.mjs'
import { verifyRun } from '../scripts/context7-actions.mjs'
import { localGuideLinks } from '../scripts/guide.mjs'

function temp(t) {
  const base = mkdtempSync(join(tmpdir(), 'kijun-release-test-'))
  t.after(() => rmSync(base, { recursive: true, force: true }))
  return base
}
test('source release defaults to patch, respects a chosen version and leaves an existing tag alone', () => {
  assert.equal(nextVersion('2.3.3', undefined, false), '2.3.3')
  assert.equal(nextVersion('2.3.9', '2.3.9', false), '2.3.10')
  assert.equal(nextVersion('2.3.9', '2.3.9', true), '2.3.9')
  assert.equal(nextVersion('2.10.0', '2.9.9', false), '2.10.0')
  for (const v of ['2.3.2', '2.03.4', '3.0', '3.1.1+alpha', 'v2.5.0', '../a'])
    assert.throws(() => nextVersion(v, '2.3.3', false))
})
test('the source commit and the package reference the same release, including the GitHub tarball URL', (t) => {
  const base = temp(t)
  for (const path of versionFiles) {
    mkdirSync(dirname(join(base, path)), { recursive: true })
    copyFileSync(path, join(base, path))
  }
  const current = json('package.json').version
  const next = nextVersion(current, current, false)
  const lock = json('package-lock.json')
  setVersion(current, next, '2026-01-01', base)
  assert.equal(json(join(base, 'package.json')).version, next)
  for (const page of ['README.md', 'docs/08-adoption-and-governance.md', 'docs/10-agent-implementation.md']) {
    assert(read(join(base, page)).includes('npm install --save-exact @douglas-agent/kijun@' + next))
  }
  assert.equal(json(join(base, 'component-manifest.json')).version, next)
  const changed = json(join(base, 'package-lock.json'))
  lock.version = lock.packages[''].version = next
  assert.deepEqual(changed, lock)
  assert(read(join(base, 'README.md')).includes('/releases/download/v' + next + '/kijun-' + next + '.tgz'))
  assert(read(join(base, 'CHANGELOG.md')).includes('## ' + next + ' · 2026-01-01'))
  for (const path of versionFiles.filter((x) => x.endsWith('.md') && x !== 'CHANGELOG.md')) {
    assert(!read(join(base, path)).includes(current), path)
  }
})
test('published files require exact names, upload states and server-side digests', () => {
  const digests = Object.fromEntries([...assets('2.3.3'), 'SHA256SUMS.txt'].map((n) => [n, hash(n)]))
  const remote = Object.entries(digests).map(([name, h]) => ({
    name,
    state: 'uploaded',
    digest: 'sha256:' + h,
  }))
  checkRemoteAssets(remote, digests)
  assert.throws(() => checkRemoteAssets(remote.slice(1), digests))
  assert.throws(() => checkRemoteAssets([...remote, { ...remote[0] }], digests))
  assert.throws(() => checkRemoteAssets([{ ...remote[0], digest: 'mismatch' }, ...remote.slice(1)], digests))
  assert.throws(() => checkRemoteAssets([{ ...remote[0], state: 'open' }, ...remote.slice(1)], digests))
})
test('legacy host forwards deep links without redirecting production or previews', () => {
  const [rule] = json('vercel.json').redirects
  assert.equal(rule.source, '/:path*')
  assert.equal(rule.destination, site + '/:path*')
  assert.equal(rule.has[0].type, 'host')
  const host = new RegExp(rule.has[0].value)
  assert(host.test('dsh-focus.vercel.app'))
  for (const other of [new URL(site).host, 'preview-dsh-focus.vercel.app', 'dsh-focus.vercel.app.invalid'])
    assert(!host.test(other))
})

test('hosting serves only the checksummed Storybook from this version of the source repository', async (t) => {
  const root = temp(t)
  const meta = { version: '2.0.3', marker: 'test' }
  const html = strToU8('<!doctype html>hello')
  const bytes = zipSync({
    'index.html': html,
    'iframe.html': html,
    'kijun-release.json': strToU8(JSON.stringify(meta)),
  })
  const release = { ...meta, sha256: { 'kijun-storybook-2.0.3.zip': hash(bytes) } }
  const download = async (url) => {
    assert.equal(url, 'https://github.com/Xeonice/kijun/releases/download/v2.0.3/kijun-storybook-2.0.3.zip')
    return new Response(bytes)
  }
  await install(release, root, download)
  assert.deepEqual(readFileSync(join(root, 'index.html')), Buffer.from(html))
  await assert.rejects(
    install(release, root, async () => new Response('corrupt')),
    /Unverified/,
  )
  await assert.rejects(install({ ...release, marker: 'other' }, root, download))
  assert.throws(() => archiveFor({ ...release, version: '../other' }))
})
test('CI retries can use the exact successful docs receipt without cross-repo workflow dispatch access', async () => {
  const commit = 'a'.repeat(40)
  const marker = 'KIJUN_RELEASE_2_3_3_123456789abcdef0'
  const run = {
    id: 74,
    head_sha: commit,
    path: '.github/workflows/context7.yml',
    head_branch: 'main',
    event: 'push',
    status: 'completed',
    conclusion: 'success',
  }
  const responses = [
    { workflow_runs: [run] },
    run,
    { jobs: [{ conclusion: 'success', steps: [{ name: 'Verify ' + marker, conclusion: 'success' }] }] },
  ]
  const request = async (_, dispatch) => {
    assert(!dispatch)
    return responses.shift()
  }
  const self = await verifyRun({ commit, changed: false }, marker, {
    request,
    reuseReceipt: true,
    log: () => {},
  })
  assert(self.indexed)
  responses.push({ workflow_runs: [] })
  await assert.rejects(
    verifyRun({ commit, changed: false }, marker, { request, reuseReceipt: true }),
    /未找到/,
  )
})
test('release permissions stay outside PR validation and only one step receives the docs key', () => {
  const yaml = read('.github/workflows/release.yml')
  const [ci, publish] = yaml.split('\n  npm:\n')[0].split('\n  publish:\n')
  assert.doesNotMatch(ci, /pull_request_target|secrets\.|contents: write|id-token: write/)
  assert.match(ci, /npm run verify[\s\S]*npm run test:parity/)
  assert.match(ci, /include-hidden-files: true/)
  assert.deepEqual(
    ci
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('.release/')),
    ['.release/*.zip', '.release/*.tgz', '.release/SHA256SUMS.txt'],
  )
  assert.match(publish, /github\.repository_id == '1508926881'.*github\.ref == 'refs\/heads\/main'/)
  assert.match(publish, /actions: read/)
  assert.match(publish, /id: reference\s+env:\s+GH_TOKEN: \$\{\{ github\.token \}\}\s+DOCS_DEPLOY_KEY:/)
  assert.match(publish, /environment:\s+name: publish/)
  assert.doesNotMatch(publish, /id-token: write|npm (?:ci|install)|npx /)
  assert.equal(yaml.match(/secrets\.DOCS_DEPLOY_KEY/g).length, 1)
  assert.doesNotMatch(yaml, /secrets\.CONTEXT7_API_KEY|secrets\.GH_TOKEN/)
  for (const m of yaml.matchAll(/\buses:\s*(\S+)/g)) assert.match(m[1], /^actions\/[\w-]+@[a-f0-9]{40}$/)
})

test('public Markdown links stay inside the matching local guide, including nested chapters', () => {
  const page = 'preview/spec.html#/components/Button'
  const index = 'dist/agent-index.json'
  const url = 'https://kijun.douglasdong.com/bundle/'
  const links = '[Button](' + url + page + ') [Index](' + url + index + ')'
  for (const [file, prefix] of [
    ['README.md', ''],
    ['docs/04-core-components.md', '../'],
  ]) {
    assert.equal(
      localGuideLinks(file, links),
      '[Button](' + prefix + page + ') [Index](' + prefix + index + ')',
    )
  }
  const external = '[Source](https://github.com/Xeonice/kijun) [Site](https://kijun.douglasdong.com/)'
  assert.equal(localGuideLinks('docs/case.md', external), external)
})
