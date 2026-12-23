import { useState, useLayoutEffect, useEffect } from 'react'
import {
  Button,
  Dialog,
  Descriptions,
  KijunMark,
  Icon,
  IconButton,
  Notice,
  SegmentedControl,
  SelectField,
  Tag,
  statusText,
} from '@douglas-agent/kijun'
import '@douglas-agent/kijun/kijun.css'
import { TaskInbox, type InboxRow } from './TaskInbox'
import './screen.css'

type Task = InboxRow & { proof: string }
const rows: Task[] = [
  {
    id: 'run_018',
    project: 'payments-api',
    title: '修复支付回调的幂等性问题',
    status: 'waiting_approval',
    summary: '同一笔订单可能重复触发回调。智能体已完成修复，等待审查生产库索引变更。',
    branch: 'fix/webhook-retry',
    owner: 'Code Agent',
    proof: '18 项并发测试已通过。计划为事件表创建唯一索引，等待生产审批。',
    update: '10:42',
  },
  {
    id: 'run_017',
    project: 'web-console',
    title: '优化控制台首屏加载速度',
    status: 'running',
    summary: '已拆分报表模块，正在对比变更前后的首屏脚本体积。',
    branch: 'perf/route-split',
    owner: 'Code Agent',
    proof: '预览构建已完成，等待首屏性能报告。',
    update: '10:34',
  },
  {
    id: 'run_016',
    project: 'auth-service',
    title: '补齐登录流程的集成测试',
    status: 'failed',
    summary: '测试环境缺少必要的回调地址，登录流程未跑完。',
    branch: 'test/auth-flow',
    owner: 'Test Agent',
    proof: '尚未写入生产数据。补充测试环境配置后可以重试。',
    update: '10:22',
  },
  {
    id: 'run_015',
    project: 'payments-api',
    title: '核对订单退款的重试策略',
    status: 'succeeded',
    summary: '已核对超时、重试次数和订单状态迁移，4 个场景全部符合预期。',
    branch: 'review/retry',
    owner: 'Review Agent',
    proof: '检查结束，未发现需要人工处理的差异。',
    update: '09:51',
  },
  {
    id: 'run_014',
    project: 'web-console',
    title: '更新账户偏好设置说明',
    status: 'succeeded',
    summary: '文档已补齐浅色、深色和跟随系统的设置方法。',
    branch: 'docs/theme',
    owner: 'Docs Agent',
    proof: '已生成文档预览，链接检查通过。',
    update: '09:38',
  },
]
const projects = [...new Set(rows.map((r) => r.project)), 'docs-site']
type Mode = 'light' | 'dark'
type ScreenProps = { initialProject?: string; previewMode?: Mode }
export function InboxScreen({ initialProject = 'all', previewMode }: ScreenProps) {
  const [mode, change] = useState<Mode>(
    previewMode ?? (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
  )
  const [manual, setManual] = useState(() =>
    ['light', 'dark'].includes(localStorage.getItem('kijun-mode') ?? ''),
  )
  useEffect(() => {
    if (manual || previewMode) return
    const preference = matchMedia('(prefers-color-scheme: dark)')
    const sync = () => change(preference.matches ? 'dark' : 'light')
    preference.addEventListener('change', sync)
    sync()
    return () => preference.removeEventListener('change', sync)
  }, [manual, previewMode])
  const [project, select] = useState(initialProject)
  const [state, filter] = useState('all')
  const [detail, inspect] = useState<string>()
  const projectRows = rows.filter((r) => project === 'all' || project === r.project)
  const visible = projectRows.filter((r) => state === 'all' || r.status === 'waiting_approval')
  const current = visible.find((row) => row.id === detail)
  const clear = () => {
    inspect(undefined)
    select('all')
    filter('all')
  }
  const close = () => inspect(undefined)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode
    if (manual && !previewMode) localStorage.setItem('kijun-mode', mode)
  }, [manual, mode, previewMode])
  return (
    <>
      <header className="mast">
        <div className="frame">
          <div className="workspace">
            <KijunMark variant="wordmark" label="Kijun" width={58} height={24} />
            <span className="path">示例工作区</span>
            <Tag>模拟数据</Tag>
          </div>
          <IconButton
            label={mode === 'dark' ? '切换到浅色' : '切换到深色'}
            onClick={() => {
              setManual(true)
              change(mode === 'dark' ? 'light' : 'dark')
            }}
          >
            <Icon name={mode === 'dark' ? 'Sun' : 'Moon'} size={18} />
          </IconButton>
        </div>
      </header>
      <main className="frame">
        <section className="heading">
          <h1>任务收件箱</h1>
          <div className="tools">
            <SelectField
              label="项目"
              value={project}
              onChange={(e) => {
                select(e.currentTarget.value)
                filter('all')
                close()
              }}
            >
              <option value="all">全部项目</option>
              {projects.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </SelectField>
            <SegmentedControl
              label="任务状态"
              value={state}
              onChange={(value) => {
                filter(value)
                close()
              }}
              options={[
                { label: '全部', value: 'all', count: projectRows.length },
                {
                  label: '待审批',
                  value: 'waiting',
                  count: projectRows.filter((r) => r.status === 'waiting_approval').length,
                },
              ]}
            />
          </div>
        </section>
        <TaskInbox
          scopeKey={project + '/' + state}
          mode={mode}
          rows={visible}
          onInspect={inspect}
          onBack={clear}
        />
      </main>
      {current && (
        <Dialog
          open
          title={current.title}
          description={current.project + ' · ' + current.id}
          onClose={close}
          footer={<Button onClick={close}>返回收件箱</Button>}
        >
          <Descriptions
            label="任务信息"
            items={[
              { label: '当前状态', value: statusText[current.status] },
              { label: '分支', value: current.branch },
              { label: '智能体', value: current.owner },
              { label: '更新时间', value: current.update },
            ]}
          />
          <Notice title="执行证据">{current.proof}</Notice>
        </Dialog>
      )}
    </>
  )
}
