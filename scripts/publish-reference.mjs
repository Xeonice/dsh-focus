import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, isAbsolute, resolve } from 'node:path'
import assert from 'node:assert/strict'
import { allowed, repo } from '../context7/ci/context7.mjs'

const url = 'https://github.com/' + repo + '.git'
const tagPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
function checkTarget(useDeployKey) {
  // GitHub-hosted runners share the unauthenticated API quota. Use the job's
  // short-lived token for metadata, then strip it from the docs SSH process.
  if (useDeployKey) assert(process.env.GH_TOKEN, 'Missing GitHub Actions token')
  const r = JSON.parse(
    execFileSync('gh', ['api', '--hostname', 'github.com', 'repos/' + repo], {
      encoding: 'utf8',
      timeout: 30000,
    }),
  )
  if (
    r.id !== 1508804852 ||
    r.full_name !== repo ||
    r.visibility !== 'public' ||
    r.default_branch !== 'main' ||
    (!useDeployKey && !r.permissions?.push) ||
    r.archived
  )
    throw Error('请核对公开文档仓库的身份、可见性、默认分支和写权限。')
}
function newer(tag, prev) {
  const a = tag.slice(1).split('.').map(Number)
  const b = prev.slice(1).split('.').map(Number)
  const i = a.findIndex((n, i) => n !== b[i])
  return i !== -1 && a[i] > b[i]
}

// A local bare repository is supported for tests. Production has one fixed GitHub destination.
// No files or refs from the product worktree are read by git.
export function publish({ files, version }, local, useDeployKey = false) {
  if (local !== undefined && !isAbsolute(local)) throw Error('本地演练需要绝对路径')
  const dest = local ?? (useDeployKey ? 'git@github.com:' + repo + '.git' : url)
  const tag = 'v' + version
  assert.match(tag, tagPattern)
  for (const path of Object.keys(files)) assert.match(path, allowed)
  assert(files['reference/release.md'] && files['context7.json'])
  assert(files['.github/workflows/context7.yml'] && files['.github/context7.mjs'])
  if (!local) checkTarget(useDeployKey)
  const cwd = mkdtempSync(join(tmpdir(), 'kijun-reference-'))
  const env = Object.fromEntries(
    ['HOME', 'PATH', 'TMPDIR', 'GH_CONFIG_DIR', 'GH_TOKEN', 'GITHUB_TOKEN', 'XDG_CONFIG_HOME', 'LANG']
      .filter((k) => process.env[k])
      .map((k) => [k, process.env[k]]),
  )
  Object.assign(env, {
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
    GH_HOST: 'github.com',
  })
  if (useDeployKey) {
    assert(process.env.SSH_AUTH_SOCK && !local)
    env.SSH_AUTH_SOCK = process.env.SSH_AUTH_SOCK
    env.GIT_SSH_COMMAND =
      'ssh -F /dev/null -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=' +
      resolve('.github/github_known_hosts')
    delete env.GH_TOKEN
    delete env.GITHUB_TOKEN
  }
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'core.hooksPath=/dev/null',
        '-c',
        'user.name=Kijun',
        '-c',
        'user.email=13403586+Xeonice@users.noreply.github.com',
        '-c',
        'credential.helper=',
        '-c',
        'credential.helper=!gh auth git-credential',
        ...args,
      ],
      { encoding: 'utf8', cwd, env, timeout: 90000 },
    ).trim()
  const refs = () =>
    new Map(
      git('ls-remote', '--refs', dest)
        .split('\n')
        .filter(Boolean)
        .map((row) => row.split('\t').reverse()),
    )
  try {
    git('init', '-q', '--initial-branch=main')
    const current = refs()
    const main = current.get('refs/heads/main')
    if (!main && current.size) throw Error('已有其他远端分支，拒绝初始化。')
    if (main) {
      git('fetch', '--quiet', '--no-tags', dest, 'refs/heads/main')
      assert.equal(git('rev-parse', 'FETCH_HEAD'), main, '远端版本已改变，请重试')
      for (const entry of git('ls-tree', '-r', '--full-tree', 'FETCH_HEAD').split('\n')) {
        const [meta, path] = entry.split('\t')
        // The last v2 tree had the Skill at a different path. Only accept it in that exact commit.
        const previousSkill =
          main === '78a5defe276c524b6a1820bb8fc97408fec51a85' &&
          ['skills/dsh-focus/SKILL.md', 'skills/dsh-focus/agents/openai.yaml'].includes(path)
        // v3.2.0 was the last export with a domain checklist. Permit removal
        // only from that published tree. It is not an allowed output path.
        const retiredReference =
          main === 'c90dd6818f3aef6bb9eee7d3fa111bc4da52aa5e' &&
          path === 'skills/kijun-design/references/approval.md'
        if (!meta.startsWith('100644 blob ') || (!allowed.test(path) && !previousSkill && !retiredReference))
          throw Error('远端存在手工文件，停止覆盖。')
      }
      const previous = [...current]
        .filter(([ref, id]) => id === main && ref.startsWith('refs/tags/v'))
        .map(([ref]) => ref.slice(10))
      if (previous.length !== 1 || !tagPattern.test(previous[0]))
        throw Error('远端不是已知的文档版本，停止覆盖。')
      if (previous[0] !== tag && !newer(tag, previous[0])) throw Error('禁止回退公开版本。')
      git('update-ref', 'HEAD', main)
    }
    // Create the index from this export only. Obsolete component docs disappear on a version bump.
    for (const [file, body] of Object.entries(files)) {
      mkdirSync(join(cwd, dirname(file)), { recursive: true })
      writeFileSync(join(cwd, file), body, { flag: 'wx' })
    }
    git('add', '--force', '--', ...Object.keys(files))
    const tree = git('write-tree')
    const existing = current.get('refs/tags/' + tag)
    if (existing) {
      if (existing !== main || tree !== git('rev-parse', 'HEAD^{tree}'))
        throw Error('这个版本已发布且内容不同。请先升级组件库版本。')
      return { commit: main, tag, changed: false }
    }
    git('commit', '-q', '-m', 'Publish Kijun ' + tag)
    git('tag', tag)
    const commit = git('rev-parse', 'HEAD')
    git('push', '--quiet', '--atomic', dest, 'refs/heads/main:refs/heads/main', 'refs/tags/' + tag)
    const after = refs()
    for (const ref of ['refs/heads/main', 'refs/tags/' + tag])
      assert.equal(after.get(ref), commit, '远端引用不一致')
    return { commit, tag, changed: true }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
