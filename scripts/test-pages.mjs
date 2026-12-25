// Exercise the seams between pages, Storybook arguments and real browser events.
// CSF play functions cover individual examples. These tests use browser input,
// session history, native dialog backdrops, touch and the shared demo ledger.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runBrowserChecks } from './test-interactions.mjs'

const role = (node, type, name) => node.getByRole(type, { name, exact: true })
const button = (node, name) => role(node, 'button', name)
const focused = async (node) => {
  await node.and(node.page().locator(':focus')).waitFor({ state: 'attached' })
}
async function actor(page, name) {
  await page.getByRole('button', { name: /切换身份/ }).click()
  await page.getByRole('menuitemradio', { name: new RegExp(name) }).click()
  await page.getByRole('button', { name: new RegExp(name + '，切换身份') }).waitFor()
}
export async function verifyPages(browser, origin, output = '') {
  const dir = output && resolve(output)
  if (dir) mkdirSync(dir, { recursive: true })
  const run = dir && mkdtempSync(join(dir, 'pages-'))
  const errors = []
  let tests = 0
  async function scenario(name, task, width = 1366, height = 828, touch = false) {
    const size = { width, height }
    const context = await browser.newContext({
      viewport: size,
      locale: 'zh-CN',
      hasTouch: touch,
      ...(run ? { recordVideo: { dir: run, size } } : {}),
    })
    const page = await context.newPage()
    const video = page.video()
    page.setDefaultTimeout(7000)
    page.on('pageerror', (e) => errors.push([name, e.message]))
    const dialog = page.getByRole('dialog')
    const main = page.getByRole('main')
    const observe = async () => {
      if (run) await page.waitForTimeout(550)
    }
    const story = async (id, theme = 'light', args = '') => {
      await page.goto(
        origin +
          'iframe.html?viewMode=story&id=' +
          id +
          '&globals=theme:' +
          theme +
          (args ? '&args=' + args : ''),
      )
      await page
        .locator('#storybook-root')
        .getByRole(/^kijun-[a-z0-9]/.test(id) ? 'button' : 'main')
        .first()
        .waitFor()
      await observe()
    }
    const app = async (route) => {
      await page.goto(origin + 'bundle/preview/index.html?theme=dark#/' + route)
      await main.waitFor()
      await observe()
    }
    const mask = async (x = 6) => {
      const box = await dialog.boundingBox()
      assert.ok(
        box && (box.x > x || x >= box.x + box.width),
        'A visible strip of backdrop must remain available',
      )
      if (touch) await page.touchscreen.tap(x, Math.round(height / 2))
      else await page.mouse.click(x, Math.round(height / 2))
    }
    try {
      await task({ page, main, dialog, observe, story, app, mask })
      await observe()
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        ),
        name + ' overflowed',
      )
      tests++
    } catch (e) {
      throw new Error(name + ': ' + e.message, { cause: e })
    } finally {
      await context.close()
      if (run && video) {
        await video.saveAs(join(run, name + '.webm'))
        await video.delete()
      }
    }
  }

  for (const width of [951, 1024]) {
    await scenario(
      'panel-scroll-' + width,
      async ({ page, app, story }) => {
        for (const open of [() => app('admin'), () => story('admin--admin')]) {
          await open()
          const panel = page.locator('#inspector')
          await panel.waitFor()
          await page.evaluate(() => document.fonts.ready)
          const geometry = () =>
            page.evaluate(() => [
              document.scrollingElement.scrollTop,
              document.querySelector('.top').getBoundingClientRect().top,
              document.querySelector('.queue-search input').getBoundingClientRect().top,
            ])
          const project = page.locator('.top .ah-project-name')
          assert.ok(
            await project.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
            '默认项目名不应被截断',
          )
          const start = await geometry()
          assert.ok(await panel.evaluate((el) => el.scrollHeight > el.clientHeight + 1))
          // Smooth keyboard scrolling can still consume the next key at the
          // first near-end reading. Confirm a stable edge on successive paints.
          const atEdge = (bottom) =>
            page.waitForFunction(async (end) => {
              const el = document.querySelector('#inspector')
              const edge = () => end ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop
              const initial = el.scrollTop
              if (edge() > 1 || (end && initial <= 0)) return false
              for (let i = 0; i < 3; i++) {
                await new Promise((resolve) => requestAnimationFrame(resolve))
                if (el.scrollTop !== initial || edge() > 1) return false
              }
              return true
            }, bottom)
          await panel.focus()
          await focused(panel)
          await page.keyboard.press('End')
          await atEdge(true)
          assert.deepEqual(await geometry(), start, '滚动面板时顶栏和搜索应留在原位')
          await page.keyboard.press('Home')
          await atEdge(false)
          await panel.hover({ position: { x: 44, y: 153 } })
          await page.mouse.wheel(0, 540)
          await atEdge(true)
          assert.deepEqual(await geometry(), start, '滚轮应由面板承接')
        }
      },
      width,
      720,
    )
  }

  await scenario('directory-history', async ({ page, main, app, observe }) => {
    for (const [path, query, label, detail] of [
      ['tasks', 'payments', '同步账单对账结果', '查看执行详情'],
      ['routes', 'payments', 'payments-review', '查看路由详情'],
      ['audit', 'auth-eval', '更新延迟阈值', '查看审计详情'],
    ]) {
      await app(path + '?q=' + query)
      const input = main.getByRole('searchbox', { name: /搜索/ })
      const choice = main.getByRole('button', { name: new RegExp(label) })
      await choice.click()
      await observe()
      assert.equal(await input.inputValue(), query)
      assert.doesNotMatch(page.url(), /[?&]q=/)
      await role(main, 'link', detail).click()
      await input.waitFor({ state: 'hidden' })
      assert.doesNotMatch(page.url(), /[?&]q=/)
      await observe()
      await page.goBack()
      await choice.waitFor()
      assert.equal(await input.inputValue(), query)
      assert.equal(await choice.getAttribute('aria-pressed'), 'true')
      await observe()
      await actor(page, 'Jun')
      assert.equal(await input.inputValue(), '')
      await actor(page, 'Douglas')
    }
  })

  await scenario('draft-and-review', async ({ page, main, app, observe, dialog, mask }) => {
    await app('agents')
    const review = main.locator('a[href*="new?agent=1"]').first()
    await review.click()
    const agent = role(main, 'combobox', '智能体')
    await agent.selectOption('0')
    const sandboxMode = role(main, 'radio', '沙箱写入')
    await sandboxMode.check()
    assert.equal(await sandboxMode.isChecked(), true)
    const goal = main.getByRole('textbox').first()
    await goal.fill('检查新的计费文档差异')
    await observe()
    await button(main, '丢弃草稿').click()
    await focused(button(dialog, '取消'))
    await mask()
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await goal.inputValue(), '检查新的计费文档差异')
    await role(role(page, 'navigation', '主导航'), 'link', '智能体，主导航').click()
    await review.click()
    await agent.waitFor()
    assert.equal(await agent.inputValue(), '1')
    assert.equal(await goal.inputValue(), '检查新的计费文档差异')
    await main.getByText(/只读方式挂载/).waitFor()
    await observe()
    for (const name of ['生成执行计划', '确认并启动', '模拟推进', '验收并完成']) {
      await button(main, name).click()
      await observe()
    }
    await main.getByText('验收完成', { exact: true }).first().waitFor()
    assert.equal(await button(main, '验收并完成').count(), 0)
  })

  await scenario('grant-and-execute', async ({ page, main, dialog, story, mask, observe }) => {
    await story('kijun--approvals')
    const approve = button(main, '批准一次')
    await approve.click()
    await dialog.getByRole('textbox').fill('pg-prod-01')
    await mask()
    await focused(approve)
    await approve.click()
    assert.equal(await dialog.getByRole('textbox').inputValue(), '')
    const yes = button(dialog, '批准一次')
    assert.ok(await yes.isDisabled())
    await dialog.getByRole('textbox').fill('pg-prod-01')
    await yes.click()
    await main
      .getByText(/操作尚未执行/)
      .first()
      .waitFor()
    await role(main, 'link', '打开任务').click()
    await actor(page, 'Min')
    await main.getByText(/仅本次授权人 Douglas/).waitFor()
    assert.equal(await button(main, '模拟执行一次').count(), 0)
    await observe()
    await actor(page, 'Douglas')
    const execute = button(main, '模拟执行一次')
    await execute.click()
    const info = await dialog.innerText()
    for (const text of ['PROD', 'payments-api', 'apr_312', 'pg-prod-01', 'Douglas', 'CREATE'])
      assert.ok(info.includes(text), text)
    await observe()
    await button(dialog, '模拟执行一次').click()
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await execute.count(), 0)
    await main
      .getByText(/授权已消耗|唯一索引已创建/)
      .first()
      .waitFor()
  })

  await scenario('publish-and-audit', async ({ page, main, story, dialog, observe }) => {
    await story('admin--edit', 'dark')
    const environment = main.getByText('PROD', {exact:true}).first()
    await environment.waitFor()
    assert.ok(await environment.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), '表单中的环境标记必须完整可见')
    const weight = role(main, 'spinbutton', '主集群权重')
    const submit = button(main, '提交审核')
    await weight.fill('75')
    assert.ok(await submit.isDisabled())
    await weight.fill('35')
    await submit.click()
    const summary = await dialog.innerText()
    for (const detail of ['auth-service', '65%', '35%', 'v12', '缩短登录等待时间'])
      assert.ok(summary.includes(detail), detail)
    await observe()
    await button(dialog, '提交申请').click()
    await button(main, '撤回申请').waitFor()
    assert.equal(await button(main, '批准并发布').count(), 0)
    await actor(page, 'Min')
    await button(main, '批准并发布').click()
    const typed = dialog.getByRole('textbox')
    const publish = button(dialog, '批准并发布')
    await typed.fill('payments-review')
    assert.ok(await publish.isDisabled())
    await typed.fill('auth-eval')
    await observe()
    await publish.click()
    const receipt = role(main, 'region', '处理结果')
    await focused(receipt)
    assert.match(await receipt.innerText(), /v13 已生效/)
    await role(receipt, 'link', '审计详情').click()
    await main.getByRole('heading', { name: '发布路由配置' }).first().waitFor()
    await observe()
    await main.locator('a[href*="act_817"]').first().click()
    await main.getByRole('heading', { name: '延迟过高，自动分流' }).first().waitFor()
    assert.match(await main.innerText(), /v12/)
  })

  await scenario('backdrop-preference', async ({ page, main, dialog, app, story, mask, observe }) => {
    for (const standalone of [false, true]) {
      if (standalone) await app('changes/chg_204')
      else await story('admin--changes')
      const settings = button(page, '设置')
      await settings.click()
      const label = dialog.getByText('点击蒙层关闭弹窗', { exact: true })
      const toggle = role(dialog, 'switch', '点击蒙层关闭弹窗')
      assert.ok(await toggle.isChecked())
      await label.click()
      await mask()
      assert.equal(await toggle.isChecked(), false)
      await observe()
      assert.ok(await dialog.isVisible())
      await page.keyboard.press('Escape')
      await focused(settings)
      if (standalone) await page.reload()
      await button(main, '拒绝').click()
      const note = dialog.getByRole('textbox')
      await button(dialog, '取消').focus()
      await page.keyboard.press('Tab')
      await focused(button(dialog, '关闭'))
      await page.keyboard.press('Shift+Tab')
      await focused(button(dialog, '取消'))
      await note.fill('请补充流量影响面')
      await mask()
      await focused(note)
      await page.keyboard.type('!')
      assert.equal(await note.inputValue(), '请补充流量影响面!')
      await observe()
      await button(dialog, '取消').click()
      await settings.click()
      await label.click()
      await mask()
      await focused(settings)
      await button(main, '拒绝').click()
      await note.fill('保留跨边界选择的内容')
      const box = await note.boundingBox()
      const x = box.x + 8,
        y = box.y + 16
      for (const [from, to] of [
        [x, 6],
        [6, x],
      ]) {
        await page.mouse.move(from, y)
        await page.mouse.down()
        await page.mouse.move(to, y, { steps: 12 })
        await page.mouse.up()
        assert.equal(await note.inputValue(), '保留跨边界选择的内容')
      }
      await observe()
      await mask()
      await focused(button(main, '拒绝'))
      await button(main, '拒绝').click()
      assert.equal(await note.inputValue(), '')
      await page.keyboard.press('Escape')
    }
  })

  await scenario('modal-lock', async ({ page, story, mask, dialog, observe }) => {
    await story('kijun-dialog--typed', 'dark', 'dismissOnBackdrop:!false')
    const trigger = button(page, '中止任务')
    await trigger.click()
    const field = dialog.getByRole('textbox')
    await field.fill('web-console')
    await button(dialog, '确认中止').focus()
    await page.keyboard.press('Tab')
    await focused(button(dialog, '关闭'))
    await page.keyboard.press('Shift+Tab')
    await focused(button(dialog, '确认中止'))
    await field.focus()
    await mask()
    await focused(field)
    await observe()
    await button(dialog, '关闭').click()
    await focused(trigger)
    await story('kijun-dialog--busy')
    await button(page, '提交审核').click()
    await button(dialog, '提交申请').click()
    await mask()
    await page.keyboard.press('Escape')
    assert.equal(await dialog.getAttribute('aria-busy'), 'true')
    assert.ok(await button(dialog, '关闭').isDisabled())
    await page.getByText('变更已提交', { exact: true }).waitFor()
    await focused(button(page, '提交审核'))
    await story('kijun-drawer--default', 'dark', 'busy:!true')
    await button(page, '查看任务详情').click()
    await focused(dialog.locator('h2'))
    for (const key of ['Tab', 'Shift+Tab']) {
      await page.keyboard.press(key)
      await focused(dialog.locator('h2'))
    }
    await mask()
    await page.keyboard.press('Escape')
    assert.equal(await dialog.getAttribute('aria-busy'), 'true')
    assert.ok(await button(dialog, '关闭').isDisabled())
  })

  await scenario(
    'mobile-drawers',
    async ({ page, dialog, story, mask, observe }) => {
      for (const [id, trigger, x] of [
        ['default', '查看任务详情', 8],
        ['alternative', '打开任务目录', 312],
      ]) {
        for (const canDismiss of [true, false]) {
          await story(
            'kijun-drawer--' + id,
            canDismiss ? 'dark' : 'light',
            canDismiss ? '' : 'dismissOnBackdrop:!false',
          )
          const start = button(page, trigger)
          await start.tap()
          await focused(dialog.locator('h2'))
          assert.ok((await dialog.boundingBox()).width <= 288)
          await observe()
          await mask(x)
          if (!canDismiss) {
            await focused(dialog.locator('h2'))
            await page.keyboard.press('Escape')
          }
          await dialog.waitFor({ state: 'hidden' })
          await focused(start)
        }
      }
    },
    320,
    640,
    true,
  )

  await scenario(
    'mobile-navigation-and-chart',
    async ({ page, main, dialog, story, observe }) => {
      await story('kijun--usage', 'dark')
      const open = button(page, '打开导航')
      await open.tap()
      const first = dialog.getByRole('button').first()
      const last = dialog.getByRole('button').last()
      await first.focus()
      await page.keyboard.press('Shift+Tab')
      await focused(last)
      await page.keyboard.press('Tab')
      await focused(first)
      await observe()
      await page.keyboard.press('Escape')
      await focused(open)
      for (const enabled of [false, true]) {
        await open.tap()
        await button(dialog, '设置').tap()
        await dialog.getByText('点击蒙层关闭弹窗', { exact: true }).tap()
        await page.keyboard.press('Escape')
        await open.tap()
        await button(dialog, '关闭导航').waitFor()
        await page.touchscreen.tap(312, 165)
        if (!enabled) {
          await focused(first)
          await page.keyboard.press('Escape')
        }
        await focused(open)
      }
      await main.getByRole('button', { name: /时间范围/ }).tap()
      await page.getByRole('menuitemradio', { name: /过去 30 天/ }).tap()
      const chart = main.getByRole('slider')
      await chart.and(page.locator('[aria-valuemax="180"]')).waitFor()
      assert.ok(
        await main.locator('.app-usage-top strong').evaluateAll(
          (nodes) =>
            nodes.length === 3 &&
            nodes.every((n) => {
              const text = document.createRange()
              text.selectNodeContents(n)
              return text.getBoundingClientRect().right <= n.parentElement.getBoundingClientRect().right - 1
            }),
        ),
        'Metrics must fit within their own columns',
      )
      const bars = chart.locator('i')
      assert.equal(await bars.count(), 180)
      assert.ok(await bars.evaluateAll((items) => items.every((el) => el.getBoundingClientRect().width > 0)))
      await chart.tap()
      const pos = Number(await chart.getAttribute('aria-valuenow'))
      assert.ok(pos >= 88 && pos <= 93)
      await chart.press('ArrowLeft')
      assert.equal(await chart.getAttribute('aria-valuenow'), String(pos - 1))
      await chart.press('Home')
      assert.equal(await chart.getAttribute('aria-valuenow'), '1')
      await observe()
      await chart.press('End')
      assert.equal(await chart.getAttribute('aria-valuenow'), '180')
      assert.match(await chart.getAttribute('aria-valuetext'), /Tokens/)
    },
    320,
    640,
    true,
  )

  await scenario(
    'short-screen',
    async ({ page, main, dialog, story, mask, observe }) => {
      await story('admin--changes', 'dark', 'dismissOnBackdrop:!false')
      await button(main, '拒绝').tap()
      const area = dialog.getByRole('textbox')
      await area.focus()
      await area.fill('请核对主集群可用容量。')
      await mask()
      await focused(area)
      assert.ok(
        await area.evaluate((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect()
          return [top + 1, bottom - 1].every((y) =>
            el.contains(document.elementFromPoint((left + right) / 2, y)),
          )
        }),
        'Both ends of the note must remain visible',
      )
      await observe()
      await page.keyboard.press('Escape')
      await focused(button(main, '拒绝'))
    },
    320,
    320,
    true,
  )

  await scenario('resubmit-after-rejection', async ({ page, app, main, dialog, observe }) => {
    await app('add?example=1')
    const name = role(main, 'textbox', '路由名')
    await name.fill('console-summary')
    await button(main, '提交审核').click()
    await button(dialog, '提交申请').click()
    await button(main, '撤回申请').waitFor()
    const settings = button(main, '查看设置')
    const message = main.getByText('你是申请人。', { exact: false })
    const text = await message.boundingBox()
    const action = await settings.boundingBox()
    assert.ok(text && action)
    assert.ok(
      Math.max(action.x - text.x - text.width, action.y - text.y - text.height) >= 8,
      'The notice must separate its settings action from the explanation',
    )
    await settings.press('Enter')
    await role(dialog, 'heading', '工作区设置').waitFor()
    await page.keyboard.press('Escape')
    await focused(settings)
    const first = page.url()
    await actor(page, 'Min')
    await button(main, '拒绝').click()
    await dialog.getByRole('textbox').fill('补充影响范围后重新申请')
    await button(dialog, '拒绝变更').click()
    await focused(role(main, 'region', '处理结果'))
    const retry = role(main, 'link', '重新申请新增路由')
    assert.equal(await retry.count(), 0)
    await actor(page, 'Douglas')
    await retry.click()
    await name.waitFor()
    const retryAddress = page.url()
    assert.match(retryAddress, /retry=chg_/)
    assert.equal(await name.inputValue(), 'console-summary')
    await observe()
    await actor(page, 'Min')
    await page.goto(retryAddress)
    await main.getByText('当前范围内找不到这条记录', { exact: true }).waitFor()
    assert.equal(await name.count(), 0)
    await actor(page, 'Douglas')
    await page.goto(retryAddress)
    await button(main, '提交审核').click()
    await button(dialog, '提交申请').click()
    await button(main, '撤回申请').waitFor()
    assert.notEqual(page.url(), first)
    assert.equal(await button(main, '批准并发布').count(), 0)
  })

  assert.deepEqual(errors, [])
  console.log('Kijun · ' + tests + ' page and backdrop paths verified', run ? '· ' + run : '')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await runBrowserChecks(verifyPages)
