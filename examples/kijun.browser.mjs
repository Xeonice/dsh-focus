// Project-owned tests. Change selectors, fixtures, scenarios and Story IDs together.
// This module runs locally in Node. Only use synthetic data and built application assets.
// This inbox uses the queue layout. Check the UI before building with
// kijun preflight ui --layout queue --project --config kijun.browser.mjs

const stories = [
  'workspace-inbox--default',
  'workspace-inbox--dark',
  'workspace-inbox--failed',
  'workspace-inbox--empty',
]
const button = (page, name) => page.getByRole('button', { name, exact: true })

// These names and selectors belong to the starter. Choose the interactions your UI uses.
export default {
  profile: 'page',
  ready: 'main h1',
  // The example follows prefers-color-scheme and mirrors it in html[data-theme].
  // In a manually themed app, use setTheme(page,mode) to click its theme control.
  queue: { rows: '.inbox-queue button[data-id]', statuses: ['待审批', '运行中', '失败', '已完成'] },
  stories,
  play: ['workspace-inbox--default', 'workspace-inbox--empty'],
  async checkStory({ id, page, check }) {
    check(
      (await page.locator('html').getAttribute('data-theme')) ===
        (id === 'workspace-inbox--dark' ? 'dark' : 'light'),
      '故事主题不符',
    )
  },
  scenarios: {
    async keyboard({ page, check }) {
      const rows = page.getByRole('group', { name: '任务队列' }).getByRole('button')
      await rows.first().press('ArrowDown')
      check(
        await rows
          .nth(1)
          .evaluate((el) => el === document.activeElement && el.getAttribute('aria-pressed') === 'true'),
        '方向键切换时焦点和选中态未同步',
      )
    },
    async theme({ page, check, audit }) {
      const toggle = button(page, '切换到深色')
      await toggle.press('Enter')
      await page.locator('html[data-theme="dark"]').waitFor()
      const light = button(page, '切换到浅色')
      check(await light.evaluate((el) => el === document.activeElement), '切换主题后焦点丢失')
      await audit('dark')
      await light.press('Space')
      await page.locator('html[data-theme="light"]').waitFor()
      check(await toggle.isVisible(), '切回浅色时按钮名称未更新')
    },
    async cancel({ page, check, audit }) {
      const trigger = button(page, '审查请求'),
        dialog = page.getByRole('dialog')
      await trigger.click()
      await dialog.waitFor()
      check(await dialog.evaluate((el) => el.contains(document.activeElement)), '打开后焦点未移入弹层')
      await audit('review', 'dialog[open]')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      check(await trigger.evaluate((el) => el === document.activeElement), '关闭后应回到审查入口')
      await trigger.click()
      await dialog.waitFor()
      await page.mouse.click(1, 1)
      await dialog.waitFor({ state: 'hidden' })
      check(await trigger.evaluate((el) => el === document.activeElement), '蒙层关闭后焦点丢失')
      await trigger.press('Enter')
      await dialog.waitFor()
      check(await dialog.evaluate((el) => el.contains(document.activeElement)), '键盘打开后焦点应移入弹层')
      await button(page, '返回收件箱').click()
      await dialog.waitFor({ state: 'hidden' })
      check(await trigger.evaluate((el) => el === document.activeElement), '返回收件箱后焦点丢失')
    },
  },
}
