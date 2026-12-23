export const statusText = {
  queued: '排队中',
  planning: '规划中',
  running: '运行中',
  waiting_approval: '待审批',
  waiting_input: '待补充',
  paused: '已暂停',
  succeeded: '已完成',
  failed: '失败',
  aborted: '已中止',
  budget_exceeded: '超出预算',
} as const
export type RunStatus = keyof typeof statusText
