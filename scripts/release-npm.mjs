// No install, rebuild, project lifecycle scripts or registry secrets in the OIDC job.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { git, json, sourceRepo, site } from './release-version.mjs'

const registry = 'https://registry.npmjs.org/'
const name = '@douglas-agent/kijun'
const pkgURL = registry + name.replace('/', '%2f')
const digest = (bytes, kind) => createHash(kind).update(bytes)
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

export function verifyJob(env, release, head, parent, tag) {
  assert.equal(env.GITHUB_ACTIONS, 'true')
  assert.equal(env.GITHUB_REPOSITORY_ID, '1508926881')
  assert.equal(env.GITHUB_REPOSITORY, sourceRepo)
  assert.equal(env.GITHUB_REF, 'refs/heads/main')
  assert.equal(env.GITHUB_WORKFLOW_REF, sourceRepo + '/.github/workflows/release.yml@refs/heads/main')
  assert(['push', 'workflow_dispatch'].includes(env.GITHUB_EVENT_NAME))
  assert.equal(env.RELEASE_VERSION, release.version)
  assert.equal(head, tag, 'Only publish the verified release tag')
  assert.equal(parent, release.source)
  assert([parent, head].includes(env.GITHUB_SHA), 'Workflow does not match the signed-off source or release')
  assert(env.ACTIONS_ID_TOKEN_REQUEST_URL && env.ACTIONS_ID_TOKEN_REQUEST_TOKEN, 'GitHub OIDC is required')
  assert(!env.NODE_AUTH_TOKEN && !env.NPM_TOKEN, 'Registry tokens are not accepted')
}

export function verifyPackage(release, pkg, bytes) {
  assert.match(release.version, semver)
  const version = release.version
  const archive = 'kijun-' + version + '.tgz'
  assert.equal(digest(bytes, 'sha256').digest('hex'), release.sha256[archive], 'Release archive mismatch')
  assert.equal(pkg.name, name)
  assert.equal(pkg.version, version)
  assert(!pkg.private)
  assert.equal(pkg.repository.url, 'git+https://github.com/' + sourceRepo + '.git')
  assert.equal(pkg.homepage, site + '/')
  assert.deepEqual(pkg.publishConfig, { registry, access: 'public' })
  return {
    version,
    archive,
    tarball: registry + name + '/-/' + archive,
    integrity: 'sha512-' + digest(bytes, 'sha512').digest('base64'),
  }
}

export function checkRegistry(metadata, file) {
  assert.equal(metadata.name, name)
  const current = metadata['dist-tags']?.latest
  assert.match(current, semver)
  const a = current.split('.').map(Number)
  const b = file.version.split('.').map(Number)
  const first = a.findIndex((v, i) => v !== b[i])
  assert(first === -1 || a[first] < b[first], 'Refusing to downgrade latest')
  const version = metadata.versions?.[file.version]
  if (version) {
    assert.equal(version.name, name)
    assert.equal(version.version, file.version)
    assert.equal(version.dist.integrity, file.integrity, 'Published version has different bytes')
    assert.equal(version.dist.tarball, file.tarball)
    const provenance = version.dist.attestations?.provenance
    return current === file.version && provenance?.predicateType === 'https://slsa.dev/provenance/v1'
      ? 'verified'
      : 'pending'
  }
  assert(first >= 0, 'Refusing to overwrite latest')
  return 'missing'
}

async function download(url) {
  const response = await fetch(url, {
    headers: { 'cache-control': 'no-cache' },
    signal: AbortSignal.timeout(30000),
    redirect: 'error',
  })
  if ([404, 408, 429, 500, 502, 503, 504].includes(response.status))
    throw Object.assign(new Error('npm registry HTTP ' + response.status), { retry: true })
  assert(response.ok, 'npm registry HTTP ' + response.status)
  return response
}

export async function deliver(
  file,
  {
    metadata = async () => (await download(pkgURL)).json(),
    readTarball = async () => Buffer.from(await (await download(file.tarball)).arrayBuffer()),
    publish = () =>
      execFileSync(
        'npm',
        [
          'publish',
          '.release/' + file.archive,
          '--ignore-scripts',
          '--provenance',
          '--access=public',
          '--tag=latest',
          '--registry=' + registry,
        ],
        { stdio: 'inherit' },
      ),
    delay = wait,
  } = {},
) {
  // An existing version is immutable. Retrying after a registry timeout never overwrites or retags it.
  const state = checkRegistry(await metadata(), file)
  if (state === 'missing') await publish()
  // npm may acknowledge a publish several minutes before the version and its attestation propagate.
  for (let attempt = 0; attempt < 50; attempt++) {
    if (attempt) await delay(Math.min(attempt * 5000, 15000))
    try {
      if (checkRegistry(await metadata(), file) !== 'verified') continue
      const integrity = 'sha512-' + digest(await readTarball(), 'sha512').digest('base64')
      assert.equal(integrity, file.integrity, 'The registry does not serve the sealed archive')
      return state === 'missing' ? 'Published' : 'Confirmed'
    } catch (err) {
      if (!err.retry && err.name !== 'TimeoutError') throw err
    }
  }
  throw Error(
    'No matching latest version with npm provenance. Retry the npm job after checking the registry.',
  )
}

async function run() {
  const release = json('release.json')
  assert.match(release.version, semver)
  verifyJob(
    process.env,
    release,
    git('rev-parse', 'HEAD'),
    git('rev-parse', 'HEAD^'),
    git('rev-parse', 'refs/tags/v' + release.version + '^{commit}'),
  )
  const path = '.release/kijun-' + release.version + '.tgz'
  const pkg = json('package.json')
  const bytes = readFileSync(path)
  const file = verifyPackage(release, pkg, bytes)
  const packed = JSON.parse(
    execFileSync('tar', ['-xOzf', path, 'package/package.json'], { encoding: 'utf8' }),
  )
  verifyPackage(release, packed, bytes)
  const result = await deliver(file)
  const url = 'https://www.npmjs.com/package/' + name + '/v/' + file.version
  const summary =
    result + ' [' + name + '@' + file.version + '](' + url + ') · latest · provenance · ' + file.integrity
  console.log(summary)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await run()
