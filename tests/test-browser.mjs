import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, existsSync } from 'node:fs'
import { local, options, serve, validate, shellSelectors } from '../scripts/browser/config.mjs'
import { storyIssues } from '../scripts/browser/run.mjs'
import { uiPlan, checkUIConfig } from '../scripts/preflight.mjs'
import { measure, focusIssues } from '../scripts/browser/inspect.mjs'
import { chromium } from 'playwright'
import { build } from 'esbuild'
import starter from '../examples/kijun.browser.mjs'

const createFolder = (t) => {
  mkdirSync('test-results', { recursive: true })
  const dir = mkdtempSync('test-results/browser-test-')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
test('各布局的计划只关心基础视觉与交互，所需选择器和实际静态检查一致', () => {
  for (const layout of ['standalone', 'queue', 'shell']) {
    const plan = uiPlan(layout)
    assert.equal(plan.executed, false)
    assert.equal(plan.scope, 'ui')
    assert.ok(plan.visual.length && plan.interaction.length)
    assert.equal(plan.selectors.includes('queue.rows'), layout === 'queue')
    assert.equal(plan.references.includes('kijun-drawer--navigation'), layout === 'shell')
    assert.doesNotMatch(
      JSON.stringify(plan),
      /approval|审批|回执|工单|expiry|selfApproval|requiredScenarios/i,
    )
    const shell = Object.fromEntries(shellSelectors.map((key) => [key, '.' + key]))
    const selectors =
      layout === 'queue' ? { queue: { rows: 'main li' } } : layout === 'shell' ? { shell } : {}
    const source = `const cases = {async navigate({page,check}) { check(await page.locator('main').isVisible()) }}
      const ids = {'sample--one':1, 'sample--two':2}
      const base = {profile:'page', ready:'main', stories:Object.keys(ids), play:['sample--one']}
      export default {...base,...${JSON.stringify(selectors)},scenarios: {...cases}}`
    assert.deepEqual(checkUIConfig(source, layout), { issues: [], warnings: [] })
    const old = checkUIConfig(source.replace("'page'", "'approval'"), layout)
    assert.deepEqual(old.issues, [])
    assert.match(old.warnings.join(), /通用 UI/)
  }
  assert.throws(() => uiPlan('invented'))
})

test('静态预检拒绝空实现、错配布局、未知声明和无效故事，不执行动态配置', () => {
  const src = `const base = {profile:'page', ready:'main',stories:['a--story','a--story'],play:['other--case']}
    const config = {...base, queue: {}, shell:{rail:'aside'}, checkStory: null, typo: true,
      scenarios: { async blank() {}, async skip({audit}) { await audit('test') } }}
    export default config`
  const { issues } = checkUIConfig(src, 'shell')
  const paths = issues.map((x) => x.path)
  for (const field of [
    'typo',
    'stories',
    'play',
    'queue.rows',
    'shell.drawer',
    'checkStory',
    'scenarios.blank',
    'scenarios.skip',
  ])
    assert.ok(paths.includes(field), field)
  assert.equal(issues.find((x) => x.path === 'scenarios.blank').line, 3)
  for (const field of ['shell', 'queue'])
    assert.ok(checkUIConfig(src, 'standalone').issues.some((x) => x.path === field))
  for (const source of [
    'const a={...a};export default a',
    'export default {get scenarios(){throw Error()}}',
    'const a=[...a];export default {stories:a}',
    'export default {stories:build()}',
  ])
    assert.throws(() => checkUIConfig(source, 'standalone'), /静态/)
  const scenario = (body) =>
    checkUIConfig(
      `export default {profile:'page',ready:'main',stories:['sample--one'],play:['sample--one'],scenarios:{ async focus({page,check:assert}){ ${body} }}}`,
      'standalone',
    ).issues
  for (const code of ['await page.title()', 'assert(true)', 'assert(false, "失败")', 'assert()'])
    assert.equal(scenario(code)[0].path, 'scenarios.focus')
  for (const code of ['await inspect(page, assert)', 'assert(await page.isVisible("main"))'])
    assert.deepEqual(scenario(code), [])
  const starterSource = readFileSync('examples/kijun.browser.mjs', 'utf8')
  assert.deepEqual(checkUIConfig(starterSource, 'queue'), { issues: [], warnings: [] })
  const withoutRows = starterSource.replace(/queue: [^\n]+/, '')
  assert.ok(checkUIConfig(withoutRows, 'queue').issues.some((i) => i.path === 'queue.rows'))
})

test('浏览器配置保留项目的自定义断言，不预设场景或必选 checkStory', () => {
  validate(starter)
  const { checkStory, ...plain } = starter
  validate({ ...plain, profile: 'approval', scenarios: { anyName: () => {} } })
  validate({ ...plain, queue: { rows: '.item' } })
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

test('浏览器只核对标签排版，不按队列编号或数据数量判定', async (t) => {
  const page = await browserPage(t)
  await page.setContent('<main><button>北区</button><button>南区</button></main>')
  const queue = { rows: 'main button', count: 42 }
  const inspect = () => page.evaluate(measure, { queue, themeRoot: 'html' })
  assert.deepEqual((await inspect()).issues, [])
  queue.statuses = ['华北']
  assert.deepEqual((await inspect()).issues, [])
  assert.equal((await inspect()).queue.labels, 0)
  queue.statuses = ['北区', '南区']
  assert.deepEqual((await inspect()).issues, [])
  assert.equal((await inspect()).queue.labels, 2)
  await page.addStyleTag({ content: 'button{width:16px;overflow:hidden}' })
  assert.deepEqual((await inspect()).issues, ['queue-status'])
})

test('运行时检测焦点落在隐藏区、弹层外和正数 tabIndex，不采集内容', async (t) => {
  const page = await browserPage(t)
  await page.setContent(`<button id="opener" tabindex="3">外部</button>
    <div role="dialog" aria-modal="true"><button>内部</button></div>`)
  await page.locator('#opener').focus()
  assert.deepEqual(await page.evaluate(focusIssues), ['modal-focus', 'tab-order'])
  await page.locator('#opener').evaluate((el) => (el.tabIndex = 0))
  await page.locator('div button').focus()
  assert.deepEqual(await page.evaluate(focusIssues), [])
  await page.locator('div').evaluate((el) => el.setAttribute('aria-hidden', 'true'))
  assert.deepEqual(await page.evaluate(focusIssues), ['hidden-focus'])
})

test('Dialog 与 Drawer 在子树更新后保留有效焦点，控件失效时回到标题，关闭后还焦', async (t) => {
  const page = await browserPage(t)
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: 'tsx',
      contents: `import { useState } from 'react'
        import { createRoot } from 'react-dom/client'
        import { Button, Dialog, Drawer } from './dist/index.mjs'
        function Content() {
          const [state, change] = useState('')
          window.update = change
          return <div data-state={state}>
            <div hidden={state==='hide'} aria-hidden={state==='aria' || undefined} inert={state==='inert'}>
              {state!=='remove' && <Button id="target" disabled={state==='disable'} loading={state==='loading'}>操作</Button>}
            </div>
            <Button id="other">另一项</Button>
          </div>
        }
        function Sample({ type }) {
          const [open, set] = useState(false)
          return <><Button aria-haspopup="dialog" onClick={()=>set(true)}>{type}</Button>
            {type==='Dialog' ? <Dialog title={type} open={open} onClose={()=>set(false)}><Content/></Dialog>
              : <Drawer title={type} open={open} onChange={set}><Content/></Drawer>}
          </>
        }
        createRoot(document.getElementById('root')).render(<><Sample type="Dialog"/><Sample type="Drawer"/></>)`,
    },
    jsx: 'automatic',
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  page.setDefaultTimeout(5000)
  await page.setContent('<div id="root"></div>')
  await page.addStyleTag({ path: 'dist/kijun.css' })
  await page.addScriptTag({ content: outputFiles[0].text })
  for (const type of ['Dialog', 'Drawer']) {
    for (const state of ['disable', 'hide', 'remove', 'inert', 'aria', 'loading', 'moved']) {
      const opener = page.getByRole('button', { name: type })
      await opener.press('Enter')
      await page.locator('#target').focus()
      if (state === 'moved') await page.locator('#other').focus()
      await page.evaluate((state) => window.update(state), state)
      await page.locator('[data-state="' + state + '"]').waitFor()
      const expected = state === 'loading' ? '#target' : state === 'moved' ? '#other' : 'dialog h2'
      assert.equal(
        await page.locator(expected).evaluate((n) => n === document.activeElement),
        true,
        type + ' ' + state,
      )
      assert.deepEqual(await page.evaluate(focusIssues), [])
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      assert.equal(await opener.evaluate((n) => n === document.activeElement), true)
    }
  }
})

test('成功事件不能覆盖交互异常，缺失、错配和未完成的 play 均拒绝通过', () => {
  const id = 'demo--default'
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
    export default {profile:'approval',ready:'h1',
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
  assert.equal(report.scope, 'ui')
  assert.equal(report.profile, 'page')
  assert.match(report.warnings.join(), /通用 UI/)
  assert.ok(!('untrackedTargets' in report || 'requiredScenarios' in report))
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
