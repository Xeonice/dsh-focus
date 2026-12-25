// Copy this trusted example into the consuming project. Keep frame and
// content in sync with kijun.json. The component library owns shell selectors.
export default {
  profile: 'page',
  frame: 'app',
  content: 'queue',
  ready: 'main input[type=search]',
  stories: ['workspace-application--home'],
  play: ['workspace-application--home'],
  scenarios: {
    async selectTask({ page, check }) {
      const group = page.getByRole('group', { name: '任务队列' })
      const rows = group.getByRole('button')
      const panel = page.getByRole('region', { name: '任务详情' })
      // In the desktop queue the panel alone must reach the last line.
      await rows.last().focus()
      await page.keyboard.press('Tab')
      check(await panel.evaluate((el) => el === document.activeElement), 'Tab 未进入可滚动的详情')
      await page.keyboard.press('End')
      await page.waitForFunction(() => {
        const el = document.querySelector('[data-kijun-region="panel"]')
        return el && el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop <= 1
      })
      check(
        await panel.evaluate((el) => {
          const log = el.querySelector('pre')
          if (!log || log.scrollHeight > log.clientHeight + 1) return false
          const outer = el.getBoundingClientRect()
          const end = log.getBoundingClientRect().bottom
          return end > outer.top && end <= outer.bottom + 1
        }),
        '滚动详情后，日志末行仍藏在第二个纵向滚动区',
      )
      await page.keyboard.press('Shift+Tab')
      check(await group.evaluate((el) => el.contains(document.activeElement)), '焦点未返回任务队列')
      await rows.first().press('ArrowDown')
      check(
        await rows
          .nth(1)
          .evaluate(
            (node) => node === document.activeElement && node.getAttribute('aria-pressed') === 'true',
          ),
        '下一条没有同时取得焦点与选中态',
      )
    },
  },
}
