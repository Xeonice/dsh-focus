// Shared by the docs producer and the dependency-free GitHub Actions runner.
// Only the public release contract, never the React package, is read here.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

export const repo = 'Xeonice/kijun-docs'
export const library = '/' + repo.toLowerCase()
export const allowed =
  /^(?:context7\.json|README\.md|reference\/(?:[A-Z]\w*|release|foundations|workflows)\.md|skills\/kijun-design\/(?:SKILL\.md|agents\/openai\.yaml|references\/(?:preflight|browser)\.md)|\.github\/(?:context7\.mjs|workflows\/context7\.yml))$/

export function fingerprint(version, files) {
  const entries = Object.entries(files)
    .filter(
      ([path]) => path !== 'README.md' && path !== 'reference/release.md' && !path.startsWith('.github/'),
    )
    .sort(([a], [b]) => (a < b ? -1 : 1))
  const digest = createHash('sha256').update(JSON.stringify(entries)).digest('hex')
  return 'KIJUN_RELEASE_' + version.replaceAll('.', '_') + '_' + digest.slice(0, 16)
}

export function verifyFiles(files) {
  if (Object.keys(files).some((name) => !allowed.test(name))) throw Error('Unexpected public file')
  const version = files['README.md']?.match(/^# Kijun · (\d+\.\d+\.\d+)\n/)?.[1]
  if (!version || JSON.stringify(JSON.parse(files['context7.json']).folders) !== '["reference"]')
    throw Error('Invalid version or index scope')
  const marker = fingerprint(version, files)
  const tokens = files['reference/release.md']?.match(/\bKIJUN_RELEASE_\w+\b/g)
  if (tokens?.length !== 1 || tokens[0] !== marker) throw Error('Release fingerprint mismatch')
  return { version, marker }
}

export function verifyHead(sha, version, refs) {
  if (!/^[a-f0-9]{40}$/.test(sha) || refs['refs/heads/main'] !== sha || refs['refs/tags/v' + version] !== sha)
    throw Error('This commit must be both the current main and the published release tag')
}

const repoUrl = 'https://github.com/' + repo
const api = 'https://context7.com/api/'
const add = 'https://context7.com/add-library'
const search = new URL('v2/context', api)
search.search = new URLSearchParams({
  libraryId: library,
  query: 'Kijun release fingerprint kijunReleaseFingerprint',
  type: 'json',
  fast: 'true',
})
export async function refreshIndex(
  marker,
  { key, fetcher = fetch, pause = wait, statusOnly = false, attempts = 12 } = {},
) {
  if (!key?.trim()) throw Error('缺少 CONTEXT7_API_KEY。请检查 context7 环境凭据。')
  // Only a constant public query and a fixed library identifier can leave this process.
  const headers = { Authorization: 'Bearer ' + key.trim() }
  async function request(path, init) {
    const r = await fetcher(path, { ...init, redirect: 'error', signal: AbortSignal.timeout(20000) })
    if (r.status === 404 && path === search.href) {
      // A newly registered public repository can be visible before its snippets are searchable.
      const problem = await r.json().catch(() => null)
      return problem?.error === 'no_snippets_found' ? 'processing' : null
    }
    if (r.status === 404) throw Error('未找到公开库。请先登录 ' + add + ' 添加 ' + repoUrl)
    if (r.status === 429) throw Error('Context7 限流，请稍后运行 context7:status 核对，再决定是否重试。')
    if (!r.ok) {
      // Do not echo response bodies, owner details or credentials in CI logs.
      const problem = await r.json().catch(() => null)
      if (r.status === 403 && problem?.error === 'write_access_required' && path === api + 'v2/add/repo/github')
        throw Error(
          'Context7 HTTP 403 (write_access_required)。请登录 ' +
            add +
            '，登记公开仓库 ' +
            repoUrl +
            '，收录后重跑 Sync Context7。已有库的日常刷新使用原有流程。',
        )
      const reason =
        typeof problem?.error === 'string' && /^[a-z][a-z_-]{1,64}$/.test(problem.error)
          ? ' (' + problem.error + ')'
          : ''
      throw Error('Context7 HTTP ' + r.status + reason + '。请检查库 ID、授权与刷新额度。')
    }
    return r
  }
  async function indexed() {
    const response = await request(search.href, { headers })
    if (!response) return null
    if (response === 'processing' || response.status === 202) return 'processing'
    const data = await response.json()
    if (data.libraryId?.toLowerCase() !== library) throw Error('Context7 返回的库与目标不符。')
    return Boolean(
      data.codeSnippets?.some((s) =>
        s.codeList?.some(
          (item) =>
            typeof item.code === 'string' && item.code.match(/\bKIJUN_RELEASE_\w+\b/g)?.includes(marker),
        ),
      ),
    )
  }
  const initial = await indexed()
  if (initial === true) return { indexed: true, requested: false, marker }
  if (statusOnly) return { indexed: false, requested: false, marker }
  const requested = initial !== 'processing'
  if (requested) {
    const first = initial === null
    const response = await request(api + (first ? 'v2/add/repo/github' : 'v1/refresh'), {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(
        // The unversioned public ID refreshes the tracked default branch.
        // For this library an explicit "main" produced HTTP 400 branch-not-found.
        first ? { docsRepoUrl: repoUrl } : { libraryName: library },
      ),
    })
    if (first) {
      const added = await response.json()
      if (added.libraryName?.toLowerCase() !== library) throw Error('新收录的库 ID 与目标不符。')
    }
    if (fetcher === fetch)
      console.log('Context7 已接受' + (first ? '收录' : '刷新') + '请求，正在核对检索结果。')
  }
  for (let i = 0; i < attempts; i++) {
    await pause(Math.min(5000 * (i + 1), 30000))
    if ((await indexed()) === true) return { indexed: true, requested, marker }
  }
  return { indexed: false, requested, marker }
}

function verifyCheckout() {
  const git = (...args) =>
    execFileSync('git', args, {
      encoding: 'utf8',
      timeout: 30000,
      env: { PATH: process.env.PATH, GIT_TERMINAL_PROMPT: '0' },
    }).trim()
  const sha = git('rev-parse', 'HEAD')
  if (
    process.env.GITHUB_SHA !== sha ||
    process.env.GITHUB_REF !== 'refs/heads/main' ||
    process.env.GITHUB_REPOSITORY !== repo
  )
    throw Error('Unexpected checkout')
  const files = {}
  for (const entry of git('ls-tree', '-r', '--full-tree', 'HEAD').split('\n')) {
    const [info, path] = entry.split('\t')
    if (!info.startsWith('100644 blob ') || !allowed.test(path)) throw Error('Unexpected release tree')
    files[path] = readFileSync(path, 'utf8')
  }
  const { version, marker } = verifyFiles(files)
  const refs = git('ls-remote', '--refs', repoUrl + '.git', 'refs/heads/main', 'refs/tags/v' + version)
  verifyHead(sha, version, Object.fromEntries(refs.split('\n').map((row) => row.split('\t').reverse())))
  appendFileSync(process.env.GITHUB_OUTPUT, 'marker=' + marker + '\n')
  console.log({ version, sha, marker })
}

async function run() {
  if (process.argv[2] === 'verify') return verifyCheckout()
  const marker = process.env.EXPECTED_MARKER
  if (process.argv[2] !== 'sync' || !/^KIJUN_RELEASE_\d+_\d+_\d+_[a-f0-9]{16}$/.test(marker))
    throw Error('Missing verified fingerprint')
  const result = await refreshIndex(marker, { key: process.env.CONTEXT7_API_KEY })
  console.log(result)
  if (!result.indexed) throw Error('Context7 did not return the exact release fingerprint in time')
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      '### Context7 · ' + library,
      '',
      'Verified `' + marker + '` in a live query.',
      '',
      result.requested ? 'Requested a new index.' : 'Verified without requesting another refresh.',
      '',
    ].join('\n'),
  )
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    await run()
  } catch (error) {
    const key = process.env.CONTEXT7_API_KEY
    const message = error instanceof SyntaxError ? 'Unexpected response format' : error.message
    console.error(key ? message.replaceAll(key, '[redacted]') : message)
    process.exitCode = 1
  }
}
