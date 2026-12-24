// Project-owned tests. Change selectors, fixtures, scenarios and Story IDs together.
// This module runs locally in Node. Only use synthetic data and built application assets.
// For approval writes, run kijun preflight approval --layout shell before coding.
// Match the layout, then add --config kijun.browser.mjs before building. This inbox uses page.

const stories = {
  'workspace-inbox--default': 'run_018',
  'workspace-inbox--dark': 'run_018',
  'workspace-inbox--failed': 'run_016',
  'workspace-inbox--empty': '没有匹配的任务',
}
const selected = (page) => page.getByRole('region', { name: '任务详情' })
const button = (page, name) => page.getByRole('button', { name, exact: true })

// This inbox is read-only. For decision writes use profile 'approval', keep checkStory,
// and read the installed Skill's references/approval.md and references/browser.md.
// Run kijun browser --help --json for the required scenarios by layout.
// Audit both expiryFiltered* dialogs before closing, receiptReopen before resolving,
// retryConfirmation after a proven non-commit without closing the original dialog,
// and darkDrawerAndMenu while the narrow dark navigation menu is open.
export default {
  profile: 'page',
  ready: 'main h1',
  // The example follows prefers-color-scheme and mirrors it in html[data-theme].
  // In a manually themed app, use setTheme(page,mode) to click its theme control.
  queue: { rows: '.inbox-queue button[data-id]', count: 5, statuses: ['待审批', '运行中', '失败', '已完成'] },
  stories: Object.keys(stories),
  play: ['workspace-inbox--default', 'workspace-inbox--empty'],
  async checkStory({ id, page, check }) {
    const scope = id === 'workspace-inbox--empty' ? page : selected(page)
    check(await scope.getByText(stories[id], { exact: true }).isVisible(), '故事未展示指定记录或空态')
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
      await selected(page).getByText('run_017', { exact: true }).waitFor()
      check(
        await rows
          .nth(1)
          .evaluate((el) => el === document.activeElement && el.getAttribute('aria-pressed') === 'true'),
        '焦点、选择和详情未同步',
      )
    },
    async scope({ page, check }) {
      await page.getByRole('combobox', { name: '项目' }).selectOption('auth-service')
      const details = selected(page)
      await details.getByText('run_016', { exact: true }).waitFor()
      check(!(await details.getByText('run_018', { exact: true }).count()), '切换后仍有旧对象')
    },
    async cancel({ page, check, audit }) {
      const trigger = button(page, '审查请求'),
        dialog = page.getByRole('dialog')
      await trigger.click()
      await dialog.getByText(/18 项并发测试/).waitFor()
      await audit('review', 'dialog[open]')
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      check(await trigger.evaluate((el) => el === document.activeElement), '关闭后应回到审查入口')
      await trigger.click()
      await dialog.waitFor()
      await page.mouse.click(1, 1)
      await dialog.waitFor({ state: 'hidden' })
      check(await selected(page).getByText('run_018', { exact: true }).isVisible(), '取消后原请求不应丢失')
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
