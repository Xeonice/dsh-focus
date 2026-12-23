import type { QueueItemData, Column, DiffLine } from '../src/system'
import { useLayoutEffect, useRef } from 'react'

// For two mutually exclusive views with a single action each. The initial
// render must not steal focus from the documentation or the example selector.
export function useReplacementFocus(state: boolean) {
  const root = useRef<HTMLDivElement>(null)
  const previous = useRef(state)
  useLayoutEffect(() => {
    if (previous.current !== state) root.current?.querySelector('button')?.focus()
    previous.current = state
  }, [state])
  return root
}

export const inbox: QueueItemData[] = [
  {
    id: 'pay',
    title: '修复支付回调的幂等性问题',
    subtitle: 'payments-api',
    status: '待审批',
    tone: 'waiting',
    meta: '1 分钟前',
  },
  {
    id: 'web',
    title: '优化控制台首屏加载速度',
    subtitle: 'web-console',
    status: '运行中',
    tone: 'active',
    meta: '2 分钟前',
  },
  {
    id: 'auth',
    title: '补齐 OAuth 登录流程的集成测试',
    subtitle: 'auth-service',
    status: '已完成',
    tone: 'positive',
    meta: '5 分钟前',
  },
]
export const details: Record<string, string> = {
  pay: '18 项并发测试已通过。生产库索引变更需要单独批准。',
  web: '正在对比首屏脚本体积和渲染耗时。',
  auth: '登录与刷新令牌的集成测试已通过。',
}
export const ranges = [
  { value: '1', label: '1 小时' },
  { value: '6', label: '6 小时' },
  { value: '24', label: '24 小时' },
]
export const evidence = [
  { value: 'diff', label: '代码变更', content: '报表面板已改为按需加载。' },
  { value: 'log', label: '运行日志', content: '已运行 18 个测试。' },
  { value: 'result', label: '结果', content: '入口脚本从 318 kB 减至 226 kB。' },
]
export const routeDiff: DiffLine[] = [
  { kind: 'context', text: 'route: auth-eval' },
  { kind: 'remove', text: 'primary: 65%' },
  { kind: 'add', text: 'primary: 35%' },
  { kind: 'remove', text: 'standby: 35%' },
  { kind: 'add', text: 'standby: 65%' },
]
export const routes = [
  { id: 'auth-eval', project: 'auth-service', latency: 2810 },
  { id: 'console-review', project: 'web-console', latency: 992 },
  { id: 'payments-primary', project: 'payments-api', latency: 842 },
]
export type Route = (typeof routes)[number]
export const routeColumns: Column<Route>[] = [
  { key: 'id', label: '路由', rowHeader: true, cell: (r) => r.id },
  { key: 'project', label: '项目', cell: (r) => r.project },
  {
    key: 'latency',
    label: '延迟 (ms)',
    align: 'end',
    cell: (r) => r.latency.toLocaleString('en-US'),
    sortable: true,
  },
]

// Shared by the live CSF renders and the generated standalone TSX. The
// example compiler includes just the constants a particular story uses.
export const sampleRow = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 'var(--ah-space-12)',
  minWidth: 0,
} as const
export const sampleStack = {
  display: 'grid',
  gap: 'var(--ah-space-16)',
  minWidth: 0,
  width: 'min(100%, 480px)',
} as const
export const sampleWordmark = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 'var(--ah-space-8)',
  color: 'var(--ah-accent-mark)',
} as const
export const samplePanel = {
  boxSizing: 'border-box',
  width: 'min(100%, 720px)',
  padding: 'var(--ah-space-24)',
  borderRadius: 'var(--ah-panel-radius)',
  boxShadow: 'var(--ah-panel-shadow)',
  background: 'var(--ah-panel-bg)',
  color: 'var(--ah-text-primary)',
  display: 'grid',
  gap: 'var(--ah-space-16)',
} as const
export const sampleQueue = { width: 360, maxWidth: '100%' } as const
export const sampleTable = { width: 'min(100%, 800px)' } as const
export const sampleCode = { width: 'min(100%, 640px)' } as const
