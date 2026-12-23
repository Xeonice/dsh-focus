import { statusText, type RunStatus } from '@douglas-agent/kijun'
export { statusText, type RunStatus }
export const projects = ['payments-api', 'web-console', 'auth-service', 'docs-site'] as const
export type Project = (typeof projects)[number]
export type Scope = Project | 'all'
export const agents = [
  { name: 'Code Agent', model: 'GPT-5.4', focus: '实现功能，修复缺陷，生成代码补丁' },
  { name: 'Review Agent', model: 'Claude Sonnet 4.6', focus: '审查代码差异和权限边界' },
  { name: 'Test Agent', model: 'GPT-5.4 mini', focus: '生成测试用例并验证回归结果' },
  { name: 'Docs Agent', model: 'Claude Haiku 4.5', focus: '维护接口说明和发布记录' },
]
export type Approval = {
  title: string
  tool: string
  env: string
  target: string
  impact: string
  payload: string
}
export type Task = {
  id: string
  title: string
  project: Project
  branch: string
  status: RunStatus
  agent: number
  seconds: number
  age: number
  step: string
  ticket?: string
  verified?: boolean
  approval?: Approval
  result?: string
  note?: string
  budget?: number
  readOnly?: boolean
  goal?: string
}
export function taskLabel(t: Task) {
  if (t.status === 'planning' && t.goal) return '待确认'
  if (t.status === 'running' && t.verified) return '待验收'
  if (t.status === 'running' && t.ticket) return '待执行'
  return statusText[t.status]
}
export const isAwaiting = (t: Task) => t.status === 'waiting_approval' && !!t.approval
const priority: Record<RunStatus, number> = {
  waiting_approval: 0,
  failed: 1,
  budget_exceeded: 1,
  waiting_input: 2,
  running: 3,
  planning: 3,
  queued: 3,
  paused: 4,
  succeeded: 5,
  aborted: 6,
}
// Authorization and verification wait for a user action, even though the run is still open.
export const requiresAction = (t: Task) => ['待执行', '待验收', '待确认'].includes(taskLabel(t))
export const isExecuting = (t: Task) => t.status === 'running' && !requiresAction(t)
export const taskTone = (t: Task) => (requiresAction(t) ? 'waiting_input' : t.status)
const rankTask = (t: Task) => (requiresAction(t) ? priority.waiting_input : priority[t.status])
export const byAttention = (a: Task, b: Task) => rankTask(a) - rankTask(b) || a.age - b.age
export const isActive = (t: Task) => t.status === 'running' || t.status === 'planning'
export const isLive = (t: Task) =>
  isActive(t) || ['waiting_approval', 'paused', 'waiting_input', 'queued'].includes(t.status)
export const tasks: Task[] = [
  {
    id: 'run_9c4e21a8',
    title: '修复支付回调的幂等性问题',
    project: 'payments-api',
    branch: 'fix/webhook-retry',
    status: 'waiting_approval',
    agent: 0,
    seconds: 216,
    age: 1,
    step: '18 项并发测试已通过，等待批准生产库索引变更。',
    approval: {
      title: '创建唯一索引',
      tool: 'db_migrate',
      env: 'PROD',
      target: 'pg-prod-01 / public.webhook_events',
      impact: '限制同一租户下的重复回调。索引构建期间会增加数据库负载，存在重复记录时可能失败。',
      payload:
        'CREATE UNIQUE INDEX CONCURRENTLY idx_webhook_idem\nON public.webhook_events (tenant_id, idempotency_key);',
    },
  },
  {
    id: 'run_7a94c112',
    title: '优化控制台首屏加载速度',
    project: 'web-console',
    branch: 'perf/initial-load',
    status: 'running',
    agent: 0,
    seconds: 102,
    age: 2,
    step: '正在对比拆包前后的脚本体积和首屏渲染耗时。',
    result: 'build/report.html\n入口文件已由 318 kB 减至 226 kB。',
  },
  {
    id: 'run_6f02e881',
    title: '补充 OAuth 登录流程的集成测试',
    project: 'auth-service',
    branch: 'test/oauth-flow',
    status: 'running',
    agent: 2,
    seconds: 284,
    age: 5,
    step: '正在验证令牌过期后重新授权的流程，已完成 12 / 16 项测试。',
  },
  {
    id: 'run_5c88d410',
    title: '更新 SDK 快速入门指南',
    project: 'docs-site',
    branch: 'docs/quickstart',
    status: 'succeeded',
    agent: 3,
    seconds: 87,
    age: 12,
    step: '安装命令与示例已验证，文档构建通过。',
    result:
      'docs/quickstart.mdx    +26  −14\nexamples/start.ts      +12  −8\n\n已补全安装说明、首个请求和常见错误处理示例。',
  },
  {
    id: 'run_8b21a0f3',
    title: '同步账单对账结果',
    project: 'payments-api',
    branch: 'main',
    status: 'waiting_approval',
    agent: 0,
    seconds: 58,
    age: 18,
    step: '已生成 24 条差异记录。等待批准发送到账单服务。',
    approval: {
      title: '发送对账结果',
      tool: 'http_post',
      env: 'PROD',
      target: 'billing.example.com / reconciliation',
      impact: '下游将收到 24 条差异记录的汇总并生成一份核对单。发送后无法撤回。',
      payload:
        'POST https://billing.example.com/v1/reconciliation\nContent-Type: application/json\nIdempotency-Key: sync-dec-22-004\n\n{"batch":"dec-22-004","count":24,"action":"notify"}',
    },
  },
  {
    id: 'run_5e33d901',
    title: '审查 PR #482 的权限变更',
    project: 'auth-service',
    branch: 'feat/scoped-roles',
    status: 'succeeded',
    agent: 1,
    seconds: 178,
    age: 27,
    step: '已检查 6 个文件，未发现越权路径。',
    result: 'auth/guards.ts\n新增组织成员角色检查，权限矩阵中的 18 项断言均已通过。',
  },
  {
    id: 'run_4e11b209',
    title: '运行结账页视觉回归测试',
    project: 'web-console',
    branch: 'test/visual',
    status: 'failed',
    agent: 2,
    seconds: 373,
    age: 38,
    step: '浏览器进程超出 4 GB 内存上限，中断于第 7 个测试。',
    result: 'Exit 137 · OOM\n已保存前 6 个测试结果和当前工作区快照。',
  },
  {
    id: 'run_32a4d777',
    title: '校验 API 文档中的失效链接',
    project: 'docs-site',
    branch: 'main',
    status: 'succeeded',
    agent: 3,
    seconds: 65,
    age: 51,
    step: '已验证 836 个链接，修复 3 个重定向地址。',
    result: 'reference/api.mdx    +3  −3\n无失效链接。',
  },
  {
    id: 'run_d0f26e04',
    title: '重构订单重试队列',
    project: 'payments-api',
    branch: 'refactor/retries',
    status: 'succeeded',
    agent: 0,
    seconds: 407,
    age: 74,
    step: '已为重试任务增加退避策略，压力测试通过。',
    result: 'src/retry.ts    +38  −19\n32 个测试全部通过。',
  },
  {
    id: 'run_500a4fd2',
    title: '定位侧栏在小屏幕上的布局偏移',
    project: 'web-console',
    branch: 'main',
    status: 'succeeded',
    agent: 1,
    seconds: 124,
    age: 132,
    step: '已定位窄屏布局问题并生成报告。',
    result: '布局偏移来自固定宽度的搜索框。建议设置 min-width: 0。',
  },
]

export const routeStates = {
  healthy: '正常',
  degraded: '降级',
  disabled: '仅备用',
  pending: '待审核',
  sampling: '采集中',
} as const
export type Route = {
  id: string
  agent: number
  project: Project
  provider: string
  status: keyof typeof routeStates
  traffic: number
  latency: number
  age: number
}
export const currentTraffic = (r: Route) => (r.status === 'pending' ? 0 : r.traffic)
// Only describe the current allocation. The event log preserves the original automated intervention.
export function fallbackText(route: Route) {
  const percent = 100 - currentTraffic(route)
  return percent ? '备用集群接收 ' + percent + '%' : '备用集群未接收流量'
}
export const routePriority = (r: Route) =>
  r.status === 'degraded' ? 0 : r.status === 'pending' ? 1 : r.status === 'disabled' ? 3 : 2
export const routes: Route[] = [
  {
    id: 'payments-primary',
    agent: 0,
    project: 'payments-api',
    provider: 'OpenAI',
    status: 'healthy',
    traffic: 100,
    latency: 842,
    age: 3,
  },
  {
    id: 'console-review',
    agent: 1,
    project: 'web-console',
    provider: 'Anthropic',
    status: 'healthy',
    traffic: 85,
    latency: 992,
    age: 9,
  },
  {
    id: 'auth-eval',
    agent: 2,
    project: 'auth-service',
    provider: 'OpenAI',
    status: 'degraded',
    traffic: 65,
    latency: 2810,
    age: 16,
  },
  {
    id: 'docs-writer',
    agent: 3,
    project: 'docs-site',
    provider: 'Anthropic',
    status: 'healthy',
    traffic: 100,
    latency: 718,
    age: 32,
  },
  {
    id: 'payments-review',
    agent: 1,
    project: 'payments-api',
    provider: 'Anthropic',
    status: 'healthy',
    traffic: 75,
    latency: 1020,
    age: 58,
  },
  {
    id: 'console-tests',
    agent: 2,
    project: 'web-console',
    provider: 'OpenAI',
    status: 'disabled',
    traffic: 0,
    latency: 0,
    age: 120,
  },
]
export type Audit = {
  id: string
  version?: number
  target: string
  title: string
  diff: string
  age: number
  when?: number
  result?: string
  reviewState?: string
  kind?: 'route' | 'task'
  who: string
  project: Project
}
export function weightChange(event: Audit) {
  const match = event.diff.match(/- traffic: (\d+%)\n\+ traffic: (\d+%)/)
  if (!match || match[1] === match[2]) return ''
  if (event.result === '待审核')
    return '拟调至 ' + match[2] + (event.reviewState ? ' · ' + event.reviewState : '')
  if (event.result === '已撤销' || event.result === '已拒绝') return '拟调至 ' + match[2] + ' · 未生效'
  return match[1] + ' → ' + match[2]
}
export const auditRecords: Audit[] = [
  {
    id: 'act_819',
    version: 8,
    target: 'payments-primary',
    title: '调整模型路由权重',
    diff: '- traffic: 90%\n+ traffic: 100%',
    age: 3,
    who: 'Douglas',
    project: 'payments-api',
  },
  {
    id: 'act_818',
    version: 5,
    target: 'console-review',
    title: '调整模型路由权重',
    diff: '- traffic: 70%\n+ traffic: 85%',
    age: 9,
    who: 'Min',
    project: 'web-console',
  },
  {
    id: 'act_817',
    version: 12,
    target: 'auth-eval',
    title: '延迟过高，自动分流',
    diff: '- traffic: 100%\n+ traffic: 65%',
    age: 16,
    who: '系统',
    project: 'auth-service',
  },
  {
    id: 'act_816',
    version: 3,
    target: 'docs-writer',
    title: '启用文档路由',
    diff: '- enabled: false\n+ enabled: true',
    age: 32,
    who: 'Douglas',
    project: 'docs-site',
  },
  {
    id: 'act_815',
    version: 11,
    target: 'auth-eval',
    title: '更新延迟阈值',
    diff: '- threshold_ms: 2500\n+ threshold_ms: 2000',
    age: 98,
    who: 'Min',
    project: 'auth-service',
  },
  {
    id: 'act_814',
    version: 10,
    target: 'auth-eval',
    title: '启用自动分流',
    diff: '- auto_fallback: false\n+ auto_fallback: true',
    age: 370,
    who: 'Douglas',
    project: 'auth-service',
  },
  {
    id: 'act_813',
    version: 6,
    target: 'payments-review',
    title: '调整模型路由权重',
    diff: '- traffic: 50%\n+ traffic: 75%',
    age: 1455,
    who: 'Douglas',
    project: 'payments-api',
  },
  {
    id: 'act_812',
    version: 4,
    target: 'console-tests',
    title: '停用测试路由的主集群',
    diff: '- traffic: 20%\n+ traffic: 0%',
    age: 120,
    who: 'Min',
    project: 'web-console',
  },
].sort((a, b) => a.age - b.age) as Audit[]
export const elapsed = (s: number) =>
  s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
export const since = (minutes: number) =>
  minutes === 0 ? '刚刚' : minutes < 60 ? `${minutes} 分钟前` : `${Math.floor(minutes / 60)} 小时前`
export const pages = {
  home: '工作台',
  tasks: '任务',
  approvals: '审批',
  agents: '智能体',
  sandboxes: '沙箱',
  usage: '用量',
  admin: '管理后台',
  routes: '模型路由',
  audit: '审计日志',
  changes: '变更审核',
}
export type Page = keyof typeof pages
export const isAdmin = (page: Page) => ['admin', 'routes', 'changes', 'audit'].includes(page)
export const ranges = ['过去 24 小时', '过去 7 天', '过去 30 天'] as const
export type Theme = 'light' | 'dark' | 'system'
export const fmt = (v: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v)
