// No package scripts or dependencies are run with release credentials.
import { execFileSync } from 'node:child_process'
import { appendFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { git, json, read, encode, site, sourceRepo, versionFiles } from './release-version.mjs'
import { verifyAssets } from './release-assets.mjs'
import { publish } from './publish-reference.mjs'
import { verifyRun } from './context7-actions.mjs'
import { repo } from '../context7/ci/context7.mjs'

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', timeout: 180000 }).trim()
const api = (path) => JSON.parse(gh('api', 'repos/' + sourceRepo + '/' + path))
const release = (...args) => gh('release', ...args, '--repo', sourceRepo)
const push = (...args) =>
  git('-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', ...args)
const info = (key, value) => appendFileSync(process.env.GITHUB_OUTPUT, key + '=' + value + '\n')

function currentBranch() {
  const main = git(
    'ls-remote',
    '--refs',
    'https://github.com/' + sourceRepo + '.git',
    'refs/heads/main',
  ).split('\t')[0]
  assert.equal(main, process.env.GITHUB_SHA, 'The source branch advanced, stopping the older release')
}
async function publicRun(path, dispatch) {
  assert(!dispatch, 'Only the docs repository can dispatch another index job')
  const url = 'https://api.github.com/repos/' + repo + '/actions/' + path
  for (let i = 0; i < 3; i++) {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) })
    if (response.ok) return response.json()
    if (response.status < 500 || i === 2)
      throw Error('GitHub Actions lookup failed (' + response.status + ')')
    await wait(4000)
  }
}

export function checkRemoteAssets(assets, digests) {
  const names = Object.keys(digests)
  assert.deepEqual(assets.map((a) => a.name).sort(), names.sort(), 'Remote asset list differs')
  for (const a of assets) {
    assert.equal(a.state, 'uploaded')
    assert.equal(a.digest, 'sha256:' + digests[a.name], 'Remote digest mismatch for ' + a.name)
  }
}

async function publishDocs() {
  const version = json('package.json').version
  const contract = verifyAssets(version)
  currentBranch()
  const publication = publish(contract, undefined, true)
  console.log(publication)
  const receipt = await verifyRun(publication, contract.marker, {
    request: publicRun,
    reuseReceipt: true,
    pause: () => wait(10000),
    maxPolls: 90,
  })
  console.log(receipt)
  info('docs', publication.commit)
  info('index', receipt.run)
}

function notes(version, source, doc, marker, index) {
  const lines = read('CHANGELOG.md')
    .split(/^## /m)
    .find((part) => part.startsWith(version + ' · '))
  assert(lines, 'Missing version notes')
  return [
    '## dsh Focus ' + version,
    lines.split('\n').slice(1).join('\n').trim(),
    '',
    '### 安装到 React 19 项目',
    '```sh',
    'npm install https://github.com/' +
      sourceRepo +
      '/releases/download/v' +
      version +
      '/dsh-focus-' +
      version +
      '.tgz',
    '```',
    '在应用入口引入 `@dsh/focus/focus.css`。完整示例见 `focus-react-starter`，项目 Skill 见 `dsh-focus-skill`。',
    '',
    '[Storybook](' +
      site +
      ') · [Context7](https://context7.com/xeonice/dsh-focus-docs) · [文档版本](https://github.com/' +
      repo +
      '/tree/' +
      doc +
      ') · [索引核验](' +
      index +
      ')',
    '',
    '`dsh-focus-offline` 解压后可直接打开 `spec.html`。`dsh-focus-storybook` 为同版静态站点，通过 HTTP 提供文件。下载后可用 `shasum -a 256 -c SHA256SUMS.txt` 核对全部六个文件。',
    '',
    '源提交 `' + source + '` · 版本指纹 `' + marker + '`',
  ].join('\n')
}

function publishSource() {
  const source = process.env.GITHUB_SHA
  const version = json('package.json').version
  const tag = 'v' + version
  const docs = process.env.DOCS_COMMIT
  const index = process.env.INDEX_RUN
  assert.match(docs, /^[0-9a-f]{40}$/)
  assert.match(index, /^https:\/\/github\.com\/Xeonice\/dsh-focus-docs\/actions\/runs\/\d+$/)
  assert.equal(git('rev-parse', 'HEAD'), source)
  currentBranch()
  const { marker, digests } = verifyAssets(version)
  const manifest = { version, source, docs, index, marker, sha256: digests }
  const paths = Object.keys(digests).map((path) => '.release/' + path)
  const note = notes(version, source, docs, marker, index)
  const previous = api('releases?per_page=100').find((r) => r.tag_name === tag)
  if (previous) {
    assert(
      previous.draft && previous.target_commitish === source && previous.body.includes(source),
      'Release version already reserved',
    )
  } else {
    release(
      'create',
      tag,
      '--draft',
      '--target',
      source,
      '--title',
      'dsh Focus ' + tag,
      '--notes',
      note,
      ...paths,
    )
  }
  const draft = api('releases?per_page=100').find((r) => r.tag_name === tag)
  assert(draft?.draft && draft.target_commitish === source, 'Missing draft')
  checkRemoteAssets(draft.assets, digests)
  writeFileSync('release.json', encode(manifest))
  git('add', '--', ...versionFiles, 'release.json')
  git(
    '-c',
    'user.name=github-actions[bot]',
    '-c',
    'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit',
    '-m',
    'Release dsh Focus ' + tag,
  )
  const sha = git('rev-parse', 'HEAD')
  git('tag', tag, sha)
  push('--atomic', 'origin', 'HEAD:refs/heads/main', 'refs/tags/' + tag + ':refs/tags/' + tag)
  assert.equal(api('git/ref/tags/' + tag).object.sha, sha)
  gh(
    'api',
    'repos/' + sourceRepo + '/releases/' + draft.id,
    '-X',
    'PATCH',
    '-F',
    'draft=false',
    '-f',
    'make_latest=true',
  )
  confirmPublished()
}

function confirmPublished() {
  const { version, source, sha256 } = json('release.json')
  const tag = 'v' + version
  assert.equal(git('rev-parse', 'HEAD'), api('git/ref/tags/' + tag).object.sha)
  const found = api('releases?per_page=100').find((r) => r.tag_name === tag)
  assert(found && found.body.includes(source), 'Missing matching release')
  checkRemoteAssets(found.assets, sha256)
  if (found.draft)
    gh(
      'api',
      'repos/' + sourceRepo + '/releases/' + found.id,
      '-X',
      'PATCH',
      '-F',
      'draft=false',
      '-f',
      'make_latest=true',
    )
  const published = api('releases/tags/' + tag)
  assert(!published.draft && !published.prerelease)
  checkRemoteAssets(published.assets, sha256)
  console.log(published.html_url)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        '### dsh Focus ' + tag,
        '',
        '[Release](' +
          published.html_url +
          ') · [Context7 verification](' +
          json('release.json').index +
          ') · [Storybook](' +
          site +
          ')',
        '',
        'Verified all seven release files against their local SHA-256 digests.',
        '',
      ].join('\n'),
    )
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  assert.equal(process.env.GITHUB_ACTIONS, 'true')
  assert.equal(process.env.GITHUB_REPOSITORY, sourceRepo)
  assert.equal(process.env.GITHUB_REPOSITORY_ID, '1508926881')
  assert.equal(process.env.GITHUB_REF, 'refs/heads/main')
  assert(['push', 'workflow_dispatch'].includes(process.env.GITHUB_EVENT_NAME))
  if (process.argv[2] === 'docs') await publishDocs()
  else if (process.argv[2] === 'publish') publishSource()
  else if (process.argv[2] === 'confirm') confirmPublished()
  else throw Error('Expected docs, publish or confirm')
}
