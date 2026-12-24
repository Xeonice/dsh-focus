import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, existsSync } from 'node:fs'
import {
  approvalCases,
  requiredApprovalCases,
  local,
  options,
  serve,
  validate,
} from '../scripts/browser/config.mjs'
import { approvalEvidence, storyIssues } from '../scripts/browser/run.mjs'
import { approvalPlan } from '../scripts/preflight.mjs'
import { checkApprovalConfig } from '../scripts/project-rules.mjs'
import { measure, watchApprovalTarget } from '../scripts/browser/inspect.mjs'
import { chromium } from 'playwright'
import starter from '../examples/kijun.browser.mjs'

const createFolder = (t) => {
  mkdirSync('test-results', { recursive: true })
  const dir = mkdtempSync('test-results/browser-test-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
test('审批计划与真实验收共用场景、布局和中间证据要求', () => {
  for (const [layout, config, count] of [
    ['standalone', {}, 14],
    ['queue', { queue: {} }, 16],
    ['shell', { shell: {} }, 17],
  ]) {
    const plan = approvalPlan(layout)
    assert.equal(plan.executed, false)
    assert.equal(plan.scenarios.length, count)
    assert.deepEqual(plan.requiredScenarios, requiredApprovalCases(config))
    assert.deepEqual(
      plan.requiredAudits,
      plan.requiredScenarios.filter((id) => approvalEvidence(id, [])),
    )
    for (const item of plan.scenarios) {
      assert.ok(item.expect)
      assert.equal(Boolean(item.auditAt), plan.requiredAudits.includes(item.id))
    }
  }
})

test('审批静态预检拒绝错配布局、空实现和循环展开，保留缺项位置', () => {
  const plan = approvalPlan('shell')
  const src = `const keys = {async draft({ check }) { check(true) }}
    const config = {profile: 'page', ready:'main', stories:[], play:[], queue: {}, shell:{rail:'aside'},
      scenarios: {...keys, async retry() {}, async receiptReopen({audit}) { await audit('test') } }}
    export default config`
  const issues = checkApprovalConfig(src, plan)
  const paths = issues.map((x) => x.path)
  for (const field of [
    'profile',
    'stories',
    'play',
    'queue.rows',
    'shell.drawer',
    'checkStory',
    'scenarios.retry',
    'scenarios.receiptReopen',
    'scenarios.darkDrawerAndMenu',
  ])
    assert.ok(paths.includes(field), field)
  assert.ok(!paths.includes('scenarios.draft'))
  assert.equal(issues.find((x) => x.path === 'scenarios.retry').line, 3)
  for (const field of ['shell', 'queue'])
    assert.ok(checkApprovalConfig(src, approvalPlan('standalone')).some((x) => x.path === field))
  assert.throws(() => checkApprovalConfig('const a={...a}; export default a', plan), /无法静态确认/)
  assert.throws(() => checkApprovalConfig('export default {get scenarios(){throw Error()}}', plan), /静态/)
})

test('验收必须包含业务操作、完整 Story ID 和必要的 play，审批逐项检查', () => {
  validate(starter)
  const approval = {
    ...starter,
    profile: 'approval',
    scenarios: Object.fromEntries(requiredApprovalCases(starter).map((key) => [key, () => {}])),
  }
  validate(approval)
  for (const key of requiredApprovalCases(starter)) {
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

test('审批配置按实际队列和壳层检查，旧配置一次列出全部待补场景', () => {
  const shell = Object.fromEntries(
    'rail header queue panel mark expand wordmark openNav drawer'.split(' ').map((k) => [k, '#' + k]),
  )
  const { queue, ...base } = starter
  const cases = (keys) => Object.fromEntries(keys.map((key) => [key, () => {}]))
  const approval = { ...base, profile: 'approval', scenarios: cases(approvalCases) }
  validate(approval)
  const { checkStory, ...noCheck } = approval
  assert.throws(() => validate(noCheck), /checkStory/)
  const added = [
    'receiptReopen',
    'retryConfirmation',
    'rejectReceipt',
    'expiryFilteredApprove',
    'expiryFilteredReject',
    'darkDrawerAndMenu',
  ]
  const legacy = cases(approvalCases.filter((k) => !added.includes(k)))
  assert.equal(Object.keys(legacy).length, 11)
  assert.throws(
    () => validate({ ...approval, shell, scenarios: legacy }),
    (error) => added.every((key) => error.message.includes(key)),
  )
  const queued = { ...approval, queue, scenarios: cases(requiredApprovalCases({ queue })) }
  validate(queued)
  assert.throws(() => validate({ ...queued, shell }), /darkDrawerAndMenu/)
  const full = { ...queued, shell, scenarios: cases(requiredApprovalCases({ shell })) }
  validate(full)
  assert.equal(Object.keys(full.scenarios).length, 17)
  validate({ ...starter, shell })
})

test('审批中间态不能由终态截图、错误主题或尚未移出队列的截图替代', () => {
  const final = { name: 'result' }
  const state = { dark: true, width: 390, dialog: true, menu: true }
  for (const id of ['expiryFilteredApprove', 'expiryFilteredReject']) {
    assert.equal(approvalEvidence(id, [final]), 'missing-expired-dialog-audit')
    const target = { tracked: true, originalVisible: true, rowRemoved: false }
    assert.equal(approvalEvidence(id, [{ state, target }]), 'missing-filtered-expiry')
    target.rowRemoved = true
    assert.equal(approvalEvidence(id, [{ state, target }]), undefined)
    target.originalVisible = false
    assert.equal(approvalEvidence(id, [{ state, target }]), 'approval-target-changed')
  }
  assert.equal(approvalEvidence('receiptReopen', [final]), 'missing-receipt-audit')
  assert.equal(approvalEvidence('retryConfirmation', [final]), 'missing-confirmation-audit')
  assert.equal(approvalEvidence('retryConfirmation', [{ state }]), undefined)
  assert.equal(approvalEvidence('receiptReopen', [{ state }]), undefined)
  for (const s of [
    { ...state, dark: false },
    { ...state, width: 801 },
    { ...state, menu: false },
  ])
    assert.equal(approvalEvidence('darkDrawerAndMenu', [{ state: s }]), 'missing-dark-navigation-audit')
  assert.equal(approvalEvidence('darkDrawerAndMenu', [{ state }]), undefined)
})

async function browserPage(t) {
  const chrome =
    process.platform === 'darwin' &&
    existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
  const browser = await chromium.launch({
    channel: process.env.KIJUN_BROWSER_CHANNEL ?? (chrome ? 'chrome' : undefined),
  })
  t.after(() => browser.close())
  return browser.newPage()
}

test('320px 顶栏即使没有页面横向溢出，也要识别移出屏幕的选择器', async (t) => {
  const page = await browserPage(t)
  await page.setViewportSize({ width: 320, height: 844 })
  const shell = { header: 'header', queue: 'aside', panel: 'section' }
  for (const top of [-10, 8]) {
    await page.setContent(`<style>body{margin:0}header{height:52px}button{position:relative;top:${top}px;height:32px}</style>
      <header><button>选择项目</button></header><main><aside>队列</aside><section>详情</section></main>`)
    const report = await page.evaluate(measure, { shell, themeRoot: 'html' })
    assert.deepEqual(report.issues, top < 0 ? ['shell-header-clipped'] : [])
  }
})

test('同名行到期后即便两个确认键都已禁用，也能从真实弹窗发现换单', async (t) => {
  const page = await browserPage(t)
  for (const action of ['批准', '驳回']) {
    for (const retarget of [true, false]) {
      await page.setContent(`<main>
        <button data-id="R-2" aria-pressed="true">只读访问 · R-2</button>
        <button data-id="R-21" aria-pressed="false">只读访问 · R-21</button>
        <button onclick="document.querySelector('dialog').showModal()">审查</button>
        <dialog>
          <h2>只读访问 · R-2</h2><button>确认${action}</button>
          <button onclick="
            document.querySelector('[data-id]').remove()
            document.querySelector('[data-id]').setAttribute('aria-pressed','true')
            this.previousElementSibling.disabled=true
            ${retarget ? "document.querySelector('h2').textContent='只读访问 · R-21'" : ''}
          ">模拟到期</button>
        </dialog></main>`)
      const read = await page.evaluateHandle(watchApprovalTarget, 'button[data-id]')
      await page.getByRole('button', { name: '审查' }).click()
      await page.getByRole('button', { name: '模拟到期' }).click()
      assert.ok(await page.getByRole('button', { name: '确认' + action }).isDisabled())
      const target = await read.evaluate((get) => get())
      assert.deepEqual(target, { tracked: true, originalVisible: !retarget, rowRemoved: true })
      const id = action === '批准' ? 'expiryFilteredApprove' : 'expiryFilteredReject'
      assert.equal(
        approvalEvidence(id, [{ state: { dialog: true }, target }]),
        retarget ? 'approval-target-changed' : undefined,
      )
      await read.dispose()
    }
  }
})

test('在另一单预留草稿后，跟踪本次打开的申请，自动替换弹窗节点不能重新选单', async (t) => {
  const page = await browserPage(t)
  await page.setContent(`<main>
    <button data-id="A" aria-pressed="false">A</button>
    <button data-id="B" aria-pressed="true">B</button>
    <button onclick="const d=document.querySelector('dialog');d.querySelector('span').textContent=document.querySelector('[aria-pressed=true]').dataset.id;d.showModal()">驳回</button>
    <dialog><span>B</span><textarea></textarea></dialog>
    <script>
      for (const row of document.querySelectorAll('[data-id]')) row.onclick=()=>{
        document.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false')
        row.setAttribute('aria-pressed','true')
      }
    </script>
  </main>`)
  const read = await page.evaluateHandle(watchApprovalTarget, 'button[data-id]')
  const open = page.getByRole('button', { name: '驳回' })
  await open.click()
  await page.getByRole('textbox').fill('仅用于 B')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'A' }).click()
  await open.press('Enter')
  await page.evaluate(() => {
    document.querySelector('[data-id="A"]').remove()
    document.querySelector('[data-id="B"]').setAttribute('aria-pressed', 'true')
  })
  assert.deepEqual(await read.evaluate((get) => get()), {
    tracked: true,
    originalVisible: true,
    rowRemoved: true,
  })
  await page.evaluate(() => document.querySelector('dialog').remove())
  await page.evaluate(() => {
    const d = document.createElement('dialog')
    d.textContent = 'B'
    document.body.append(d)
    d.showModal()
  })
  assert.deepEqual(await read.evaluate((get) => get()), {
    tracked: true,
    originalVisible: false,
    rowRemoved: true,
  })
  await read.dispose()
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
