import type { StatusTone } from '@douglas-agent/kijun'
export const toneOf = (state: string) =>
  ['failed', '失败', '超出预算', 'budget_exceeded', '拒绝', '已拒绝'].includes(state)
    ? 'bad'
    : [
          'degraded',
          '降级',
          'waiting_approval',
          'waiting_input',
          'pending',
          '待审批',
          '待审核',
          '待处理',
          '待执行',
          '待验收',
          '待确认',
          '待补充',
          'paused',
        ].includes(state)
      ? 'wait'
      : ['approved', '已批准', '已生效', 'succeeded', 'healthy', '正常', '已完成'].includes(state)
        ? 'good'
        : ['running', 'planning', 'queued', '运行中', '规划中', '排队中'].includes(state)
          ? 'active'
          : 'low'

export const statusTone = (state: string): StatusTone =>
  (({ bad: 'negative', wait: 'waiting', good: 'positive', active: 'active', low: 'neutral' }) as const)[
    toneOf(state)
  ]
