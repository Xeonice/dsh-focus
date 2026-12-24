import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { checkRegistry, deliver, verifyJob, verifyPackage } from '../scripts/release-npm.mjs'

const name = '@douglas-agent/kijun'
const version = '3.0.1'
const base = '3.0.0'
const registry = 'https://registry.npmjs.org/'
const bytes = Buffer.from('published component archive')
const release = {
  version,
  source: 'a'.repeat(40),
  sha256: { 'kijun-3.0.1.tgz': createHash('sha256').update(bytes).digest('hex') },
}
const pkg = {
  version,
  name,
  repository: { url: 'git+https://github.com/Xeonice/kijun.git' },
  homepage: 'https://kijun.douglasdong.com/',
  publishConfig: { registry, access: 'public' },
}
const file = verifyPackage(release, pkg, bytes)
const published = {
  name,
  version,
  dist: {
    tarball: registry + name + '/-/kijun-' + version + '.tgz',
    integrity: 'sha512-' + createHash('sha512').update(bytes).digest('base64'),
    attestations: { provenance: { predicateType: 'https://slsa.dev/provenance/v1' } },
  },
}
const metadata = (current = version, entry = published) => ({
  name,
  'dist-tags': { latest: current },
  versions: { [version]: entry },
})
const missing = metadata(base, null)
const ok = metadata()
const noProof = metadata(version, { ...published, dist: { ...published.dist, attestations: undefined } })

test('OIDC is limited to a main-branch run for the exact repository, source and immutable tag', () => {
  const tag = 'b'.repeat(40)
  const env = {
    GITHUB_ACTIONS: 'true',
    GITHUB_REPOSITORY_ID: '1508926881',
    GITHUB_REPOSITORY: 'Xeonice/kijun',
    GITHUB_REF: 'refs/heads/main',
    GITHUB_WORKFLOW_REF: 'Xeonice/kijun/.github/workflows/release.yml@refs/heads/main',
    GITHUB_EVENT_NAME: 'push',
    RELEASE_VERSION: version,
    GITHUB_SHA: release.source,
    ACTIONS_ID_TOKEN_REQUEST_URL: 'request',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'ephemeral',
  }
  const check = (patch, head = tag, parent = release.source) =>
    verifyJob({ ...env, ...patch }, release, head, parent, tag)
  check({})
  check({ GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_SHA: tag })
  for (const patch of [
    { GITHUB_ACTIONS: '' },
    { GITHUB_REPOSITORY_ID: '0' },
    { GITHUB_REPOSITORY: 'fork/kijun' },
    { GITHUB_REF: 'refs/heads/other' },
    { GITHUB_WORKFLOW_REF: 'other' },
    { GITHUB_EVENT_NAME: 'pull_request' },
    { RELEASE_VERSION: base },
    { GITHUB_SHA: 'other' },
    { ACTIONS_ID_TOKEN_REQUEST_URL: '' },
    { ACTIONS_ID_TOKEN_REQUEST_TOKEN: '' },
    { NPM_TOKEN: 'present' },
    { NODE_AUTH_TOKEN: 'present' },
  ])
    assert.throws(() => check(patch))
  assert.throws(() => check({}, 'other'))
  assert.throws(() => check({}, tag, 'other'))
})

test('both manifests and the tarball must match the official public release', () => {
  assert.equal(file.archive, 'kijun-3.0.1.tgz')
  assert.equal(file.integrity, published.dist.integrity)
  assert.equal(file.tarball, published.dist.tarball)
  for (const patch of [
    { private: true },
    { name: 'other' },
    { version: base },
    { repository: { url: 'unrelated' } },
    { homepage: 'other' },
    { publishConfig: { registry, access: 'restricted' } },
  ])
    assert.throws(() => verifyPackage(release, { ...pkg, ...patch }, bytes))
  assert.throws(() => verifyPackage(release, pkg, Buffer.from('wrong')), /archive mismatch/)
  assert.throws(() => verifyPackage({ ...release, version: '0.1.2-beta' }, pkg, bytes))
})

test('registry cannot be downgraded, retagged or replaced with different bytes', () => {
  assert.equal(checkRegistry(missing, file), 'missing')
  assert.equal(checkRegistry(ok, file), 'verified')
  assert.equal(checkRegistry(noProof, file), 'pending')
  assert.equal(checkRegistry(metadata(base), file), 'pending')
  for (const latest of ['3.0.2', '3.10.0', '10.0.0']) {
    assert.throws(() => checkRegistry(metadata(latest, null), file), /downgrade/)
    assert.throws(() => checkRegistry(metadata(latest), file), /downgrade/)
  }
  assert.throws(() => checkRegistry(metadata(version, null), file), /overwrite/)
  assert.throws(() => checkRegistry({ ...ok, name: 'fork' }, file))
  for (const patch of [{ integrity: 'mismatch' }, { tarball: 'https://example.org/archive' }])
    assert.throws(() =>
      checkRegistry(metadata(version, { ...published, dist: { ...published.dist, ...patch } }), file),
    )
})

test('publish once, wait for propagation and provenance, and verify a retry without republishing', async () => {
  let publishes = 0
  let downloads = 0
  const steps = [missing, missing, noProof, ok, ok]
  const io = {
    metadata: async () => steps.shift() ?? ok,
    publish: async () => {
      publishes++
    },
    readTarball: async () => {
      if (++downloads === 1) throw Object.assign(Error('Delayed tarball'), { retry: true })
      return bytes
    },
    delay: async () => {},
  }
  assert.equal(await deliver(file, io), 'Published')
  assert.equal(await deliver(file, io), 'Confirmed')
  await assert.rejects(deliver(file, { ...io, metadata: async () => noProof }), /provenance/)
  await assert.rejects(
    deliver(file, { ...io, readTarball: async () => Buffer.from('wrong') }),
    /sealed archive/,
  )
  await assert.rejects(
    deliver(file, {
      ...io,
      metadata: async () => {
        throw Error('unavailable')
      },
    }),
    /unavailable/,
  )
  assert.equal(publishes, 1)
})

test('slow registry visibility does not trigger a second publish', async () => {
  let elapsed = 0
  let publishedCount = 0
  const result = await deliver(file, {
    metadata: async () => (elapsed < 240000 ? missing : ok),
    publish: async () => {
      publishedCount++
    },
    delay: async (milliseconds) => {
      elapsed += milliseconds
    },
    readTarball: async () => bytes,
  })
  assert.equal(result, 'Published')
  assert.equal(publishedCount, 1)
})

test('only the isolated release job can mint an npm token, and no build runs in that job', () => {
  const yaml = readFileSync('.github/workflows/release.yml', 'utf8')
  const [early, tail] = yaml.split('\n  npm:\n')
  const [job, consumer] = tail.split('\n  consumer:\n')
  assert.doesNotMatch(early + consumer, /id-token: write/)
  assert.doesNotMatch(yaml, /NODE_AUTH_TOKEN|NPM_TOKEN|registry-url:|pull_request_target/)
  assert.match(job, /needs: \[verify, publish\]/)
  assert.match(
    job,
    /github\.repository_id == '1508926881'.*github\.ref == 'refs\/heads\/main'.*'push'.*'workflow_dispatch'/,
  )
  assert.match(job, /environment:\s+name: npm/)
  assert.match(job, /permissions:\s+contents: read\s+id-token: write/)
  assert.match(job, /ref: refs\/tags\/v\$\{\{ needs\.verify\.outputs\.version \}\}/)
  assert.match(job, /gh release download "v\$RELEASE_VERSION".*--pattern "kijun-\$RELEASE_VERSION\.tgz"/)
  assert.match(job, /node scripts\/release-npm\.mjs/)
  assert.doesNotMatch(job + consumer, /secrets\.|contents: write|npm (?:ci|install)|npx /)
  assert.match(consumer, /needs: \[verify, npm\]/)
  assert.match(consumer, /node scripts\/test-registry\.mjs/)
})
