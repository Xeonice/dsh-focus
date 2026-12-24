import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, existsSync } from 'node:fs'
import { approvalCases, local, options, serve, validate } from '../scripts/browser/config.mjs'
import { storyIssues } from '../scripts/browser/run.mjs'
import starter from '../examples/kijun.browser.mjs'

const createFolder = (t) => {
  mkdirSync('test-results', { recursive: true })
  const dir = mkdtempSync('test-results/browser-test-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
test('验收必须包含业务操作、完整 Story ID 和必要的 play，审批逐项检查', () => {
  validate(starter)
  const approval = {
    ...starter,
    profile: 'approval',
    scenarios: Object.fromEntries(approvalCases.map((key) => [key, () => {}])),
  }
  validate(approval)
  for (const key of approvalCases) {
    const scenarios = { ...approval.scenarios }
    delete scenarios[key]
    assert.throws(() => validate({ ...approval, scenarios }), new RegExp(key))
  }
  for (const change of [
    { profile: 'skip' },
    { stories: [] },
    { play: [] },
    { play: ['missing--default'] },
    { ready: '' },
    { queue: { rows: 'button', statuses: [] } },
    { shell: {} },
    { clock: '2026-01-02' },
    { clock: 'invalidZ' },
    { url: 'https://example.invalid' },
    { scenarios: {} },
    { scenarios: { '../a': () => {} } },
    { setTheme: true },
    { checkStory: false },
    { stories: ['../x--y'] },
  ])
    assert.throws(() => validate({ ...starter, ...change }), /配置错误/)
  assert.deepEqual(options(['--engine', 'all', '--record', '--config', 'custom.mjs']), {
    config: 'custom.mjs',
    engine: 'all',
    record: true,
  })
  for (const args of [
    ['--engine', 'none'],
    ['--config'],
    ['--skip'],
    ['--record', '--record'],
    ['--init', '--record'],
  ])
    assert.throws(() => options(args))
})

test('成功事件不能覆盖交互异常，缺失、错配和未完成的 play 均拒绝通过', () => {
  const id = 'approval--default'
  const success = { event: 'storyFinished', id, status: 'success' }
  const base = { matches: true, hasPlay: true, phase: 'finished', events: [success] }
  const check = (extra) => storyIssues({ ...base, ...extra }, id, true)
  assert.deepEqual(check({}), [])
  assert.deepEqual(check({ events: [{ event: 'playFunctionThrewException' }, success] }), [
    'playFunctionThrewException',
  ])
  assert.deepEqual(check({ hasPlay: false }), ['missing-play'])
  for (const extra of [
    { matches: false },
    { phase: 'aborted' },
    { error: true },
    { events: [] },
    { events: [{ ...success, id: 'other--id' }] },
    { events: [{ ...success, status: 'error' }] },
    { events: [success, { event: 'unhandledErrorsWhilePlaying' }] },
  ])
    assert.ok(check(extra).length)
})

test('仅服务项目的静态产物，禁止越界、链接、隐藏项和写入', async (t) => {
  const dir = createFolder(t)
  const root = join(dir, 'dist')
  mkdirSync(root)
  writeFileSync(join(root, 'index.html'), 'local')
  writeFileSync(join(root, '.private'), 'hidden')
  writeFileSync(join(dir, 'private'), 'secret')
  symlinkSync('../private', join(root, 'link'))
  assert.throws(() => local(join(root, 'link')))
  for (const arg of ['.', '..', '/tmp', 'node_modules', 'no-such-file']) assert.throws(() => local(arg, true))
  const server = await serve(local(root, true))
  t.after(server.close)
  assert.equal(await (await fetch(server.url)).text(), 'local')
  for (const path of ['/link', '/.private', '/%2e%2e%2fprivate', '/node_modules/module.js', '/%ZZ']) {
    const response = await fetch(server.url + path)
    assert.equal(response.status, 404)
  }
  assert.equal((await fetch(server.url, { method: 'POST' })).status, 404)
})

test('浏览器实测拒绝同色文字、无语义名称、缺断言、跨域请求和伪成功故事', (t) => {
  const folder = createFolder(t)
  const write = (name, body) => writeFileSync(join(folder, name), body)
  mkdirSync(join(folder, 'dist'))
  mkdirSync(join(folder, 'storybook-static'))
  write(
    'dist/index.html',
    `<!doctype html><html lang="zh"><title>模拟</title>
  <style>body{background:white;color:black}button{background:black;color:white}button span{color:black}</style>
  <main><h1>审查</h1><div aria-label="无语义标签"><button><span>项目</span></button></div></main>
  <script>document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'</script></html>`,
  )
  write(
    'storybook-static/index.json',
    JSON.stringify({ entries: { 'sample--broken': { type: 'story' }, 'sample--static': { type: 'story' } } }),
  )
  write(
    'storybook-static/iframe.html',
    `<!doctype html><html lang="zh"><title>故事</title><div id="storybook-root">审批</div>
  <script>
    const id=new URLSearchParams(location.search).get('id'), callbacks={}
    window.__STORYBOOK_ADDONS_CHANNEL__={on:(name,listener)=>{callbacks[name]=listener}}
    const story={id},render={phase:'playing',story}
    window.__STORYBOOK_PREVIEW__={currentRender:render}
    if(id==='sample--broken')story.playFunction=()=>{}
    const timer=setInterval(()=>{
      if(!callbacks.storyFinished)return
      clearInterval(timer)
      if(story.playFunction)callbacks.playFunctionThrewException({id})
      callbacks.storyFinished({storyId:id,status:'success'})
      render.phase='finished'
    },10)
  </script></html>`,
  )
  write(
    'kijun.browser.mjs',
    `
    export default {profile:'page',ready:'h1',
      stories:['sample--broken','sample--static','sample--missing'],play:['sample--broken','sample--static'],
      scenarios:{
        async reveal({audit,check}){await audit('drawer','button');check(true)},
        async noCheck(){},
        async unsafe({check,page}){
          await page.evaluate(()=>fetch('https://example.invalid/blocked').catch(()=>null))
          check(false,'<script>alert(1)</script>')
        }
      }
    }
  `,
  )
  const cli = (env = {}) =>
    spawnSync(
      process.execPath,
      [resolve('scripts/design.mjs'), 'browser', '--engine', 'chromium', '--json'],
      {
        cwd: folder,
        encoding: 'utf8',
        timeout: 120000,
        env: { ...process.env, ...env },
      },
    )
  const result = cli()
  assert.equal(result.status, 1, result.stderr || result.error?.message || result.stdout.slice(0, 500))
  const report = JSON.parse(result.stdout)
  assert.equal(report.ok, false)
  const row = (id) => report.checks.find((r) => r.id === id)
  const issue = (id, code) =>
    assert.ok(row(id).issues.includes(code), id + ' ' + JSON.stringify(row(id).issues))
  issue('1440-light', 'screen:generic-name')
  issue('reveal', 'drawer:text-contrast')
  assert.equal(row('reveal').captures[0].text.minimum, 1)
  issue('unsafe', 'blocked-network')
  issue('noCheck', 'missing-assertion')
  issue('sample--broken', 'playFunctionThrewException')
  issue('sample--static', 'missing-play')
  issue('sample--missing', 'missing-story')
  const read = (name) => readFileSync(join(folder, report.folder, name), 'utf8')
  assert.deepEqual(JSON.parse(read('report.json')), report)
  const html = read('report.html')
  assert.doesNotMatch(html, /<script>/)
  assert.match(html, /&lt;script&gt;/)
  for (const { captures } of report.checks)
    for (const { file } of captures) {
      assert.ok(html.includes(file))
      assert.ok(existsSync(join(folder, report.folder, file)))
    }
  const missing = cli({ KIJUN_BROWSER_CHANNEL: 'no-such-browser' })
  assert.equal(missing.status, 2)
  const failure = JSON.parse(missing.stdout)
  assert.ok(!failure.ok && failure.engines[0].error)
})
