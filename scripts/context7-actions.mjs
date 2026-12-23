import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { repo } from '../context7/ci/context7.mjs'

const workflow = '.github/workflows/context7.yml'
const dashboard = 'https://github.com/' + repo + '/actions/workflows/context7.yml'

function github(path, dispatch = false) {
  const args = [
    'api',
    '--hostname',
    'github.com',
    '-H',
    'X-GitHub-Api-Version: 2026-03-10',
    'repos/' + repo + '/actions/' + path,
  ]
  if (dispatch) args.push('--method', 'POST', '-f', 'ref=main')
  const env = { ...process.env }
  delete env.CONTEXT7_API_KEY
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', timeout: 30000, env }))
}

// A successful workflow alone is insufficient. A skipped job can also be green.
export async function verifyRun(
  { commit, changed },
  marker,
  { request = github, pause = wait, maxPolls = 200, log = console.log, reuseReceipt = false } = {},
) {
  assert.match(commit, /^[a-f0-9]{40}$/)
  assert.match(marker, /^DSH_FOCUS_RELEASE_\d+_\d+_\d+_[a-f0-9]{16}$/)
  const matches = (r) =>
    r.head_sha === commit &&
    r.path === workflow &&
    r.head_branch === 'main' &&
    ['push', 'workflow_dispatch'].includes(r.event)
  let id
  // Find the actual push run even when GitHub registers it a few seconds late.
  for (let i = 0; i < (changed ? 24 : 1); i++) {
    if (i) await pause(5000)
    const runs = await request('runs?head_sha=' + commit + '&branch=main&per_page=30')
    const run = runs.workflow_runs.find(
      (r) => matches(r) && (changed ? r.event === 'push' : reuseReceipt || r.status !== 'completed'),
    )
    if (run) {
      id = run.id
      break
    }
  }
  if (!id && !changed && !reuseReceipt) {
    // A retry without a new Git ref generates no push event. Ask CI to check live state.
    const ack = await request('workflows/context7.yml/dispatches', true)
    id = ack.workflow_run_id
  }
  if (!Number.isSafeInteger(id) || id < 1) throw Error('未找到本次提交的远端任务。请检查 ' + dashboard)
  const url = 'https://github.com/' + repo + '/actions/runs/' + id
  log('Context7 · GitHub Actions · ' + url)
  for (let i = 0; i < maxPolls; i++) {
    if (i) await pause(5000)
    const run = await request('runs/' + id)
    if (!matches(run) || run.id !== id) throw Error('远端任务与本次发布不符。' + url)
    if (run.status !== 'completed') continue
    if (run.conclusion !== 'success') throw Error('远端同步未通过。' + url)
    const { jobs } = await request('runs/' + id + '/jobs?filter=latest')
    if (
      !jobs.some(
        (job) =>
          job.conclusion === 'success' &&
          job.steps?.some((step) => step.name === 'Verify ' + marker && step.conclusion === 'success'),
      )
    )
      throw Error('远端任务未验证本次版本指纹。' + url)
    return { indexed: true, marker, run: url }
  }
  throw Error('等待远端任务超时。请检查 ' + url)
}
