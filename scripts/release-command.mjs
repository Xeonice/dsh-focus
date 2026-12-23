// Publish an already reviewed main commit. Never stage files, edit a tag or force push.
import { execFileSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { git, sourceRepo } from './release-version.mjs'

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' }).trim()
const api = (path, ...args) =>
  JSON.parse(
    gh('api', '-H', 'X-GitHub-Api-Version: 2026-03-10', 'repos/' + sourceRepo + '/actions/' + path, ...args),
  )
async function run() {
  assert.equal(git('branch', '--show-current'), 'main', '请先将评审通过的改动合入 main')
  assert.equal(git('status', '--porcelain'), '', '请先核对并提交改动。发布命令不会自动提交工作区文件')
  assert.match(
    git('remote', 'get-url', '--push', 'origin'),
    /^(?:https:\/\/github\.com\/|git@github\.com:)Xeonice\/dsh-focus(?:\.git)?$/i,
  )
  const sha = git('rev-parse', 'HEAD')
  git('fetch', 'origin', 'main', '--tags')
  const current = git('rev-parse', 'origin/main')
  const push = current !== sha
  if (push) {
    git('merge-base', '--is-ancestor', current, sha)
    git('push', 'origin', 'HEAD:refs/heads/main')
  }
  let id
  for (let i = 0; i < (push ? 24 : 1); i++) {
    if (i) await wait(5000)
    const runs = api('workflows/release.yml/runs?branch=main&head_sha=' + sha).workflow_runs
    id = runs.find(
      (run) => run.head_sha === sha && (push ? run.event === 'push' : run.status !== 'completed'),
    )?.id
    if (id) break
  }
  if (!push && !id)
    id = api('workflows/release.yml/dispatches', '-X', 'POST', '-f', 'ref=main').workflow_run_id
  assert(Number.isSafeInteger(id), '请核对 GitHub Actions 中本次提交的任务')
  const task = api('runs/' + id)
  assert(
    task.head_sha === sha && task.head_branch === 'main' && task.path === '.github/workflows/release.yml',
  )
  console.log(task.html_url)
  execFileSync(
    'gh',
    ['run', 'watch', String(id), '--exit-status', '--interval', '15', '--repo', sourceRepo],
    { stdio: 'inherit' },
  )
  git('fetch', 'origin', 'main', '--tags')
  const live = JSON.parse(git('show', 'origin/main:release.json'))
  assert(
    live.source === sha || git('rev-parse', 'v' + live.version) === sha,
    '该提交未发布，请检查最新远端版本',
  )
  assert.equal(git('rev-parse', 'v' + live.version), git('rev-parse', 'origin/main'))
  if (
    git('status', '--porcelain') === '' &&
    git('rev-parse', 'HEAD') === sha &&
    git('branch', '--show-current') === 'main'
  )
    git('merge', '--ff-only', 'origin/main')
  console.log('https://github.com/' + sourceRepo + '/releases/tag/v' + live.version)
}
try {
  await run()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
