import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { refreshIndex as query } from '../context7/ci/context7.mjs'
import { verifyRun } from './context7-actions.mjs'
import { archive, artifact, library, publicSource, repo } from './context7.mjs'
import { publish } from './publish-reference.mjs'

// Only maintainer commands read this dedicated credential. Never export it to npm, Git, or a build.
export function releaseKey(env = process.env, platform = process.platform, exec = execFileSync) {
  if (env.CONTEXT7_API_KEY !== undefined) return env.CONTEXT7_API_KEY.trim()
  if (platform !== 'darwin' || env.CI) return ''
  try {
    return exec(
      '/usr/bin/security',
      ['find-generic-password', '-s', 'com.dsh.focus.context7', '-a', repo, '-w'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 },
    ).trim()
  } catch {
    return ''
  }
}
export function refreshIndex(marker, options = {}) {
  const key = options.key ?? (options.fetcher ? '' : releaseKey())
  return query(marker, { ...options, key })
}

export async function plan() {
  const source = await publicSource()
  const path = 'storybook-static/bundle/' + artifact(source.version)
  // The regenerated set must exactly match the reviewed archive. Never publish a directory recursively.
  if (!Buffer.from(archive(source.files)).equals(readFileSync(path)))
    throw Error('导出内容与构建归档不符，请重新构建并复核。')
  return source
}

async function run(command) {
  if (!['plan', 'publish', 'status', 'sync'].includes(command))
    throw Error('需要 plan、publish、status 或 sync')
  const source = await plan()
  const { version, marker, counts, files } = source
  console.log({ repo, library, version, marker, counts, files: Object.keys(files).length })
  if (command === 'plan') return
  if (command === 'status') {
    const result = await refreshIndex(marker, { statusOnly: true })
    console.log(result)
    if (!result.indexed) throw Error('尚未在 Context7 检索到当前版本。稍后运行 npm run context7:status。')
    return
  }
  const publication = publish(source)
  console.log(publication)
  if (command === 'publish') {
    console.log(
      publication.changed ? '已推送，远端任务将异步核验 Context7。' : '公开资料无变化，未触发推送。',
    )
    return
  }
  console.log(await verifyRun(publication, marker))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    await run(process.argv[2])
  } catch (error) {
    const key = process.env.CONTEXT7_API_KEY
    const message = error instanceof SyntaxError ? 'Context7 响应格式异常' : error.message
    console.error(key ? message.replaceAll(key, '[redacted]') : message)
    process.exitCode = 1
  }
}
