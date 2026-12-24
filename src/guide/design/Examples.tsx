import { SyntaxCode } from '../SyntaxCode'
import FilteredApproval from '../../../.storybook/generated/playground/kijun-splitview--filtered-approval'
import ReceiptRecovery from '../../../.storybook/generated/playground/kijun-dialog--receipt-recovery'
import DrawerNavigation from '../../../.storybook/generated/playground/kijun-drawer--navigation'
import { useId, useState } from 'react'
import {
  Icon,
  Button,
  DataTable,
  Collapse,
  KijunMark,
  Field,
  Queue,
  SegmentedControl,
  Status,
  type QueueItemData,
} from '@douglas-agent/kijun'
import { projects, tasks } from '../../workbench/data'
import { historyFor } from '../../workbench/history'
import { tokens } from '../data'

function Choose({
  label,
  options,
  value,
  set,
}: {
  label: string
  options: string[]
  value: string
  set: (value: string) => void
}) {
  return (
    <SegmentedControl
      label={label}
      value={value}
      onChange={set}
      options={options.map((v) => ({ label: v, value: v }))}
    />
  )
}

const usage = historyFor('all', 0, false)
const format = (count: number) => count.toLocaleString('en-US')
const queue: QueueItemData[] = [
  {
    id: 'db',
    title: '支付回调幂等修复',
    subtitle: 'payments-api',
    status: '待审批',
    tone: 'waiting',
    icon: <Icon name="Inbox" size={17} />,
  },
  {
    id: 'perf',
    title: '控制台首屏优化',
    subtitle: 'web-console',
    status: '运行中',
    tone: 'active',
    icon: <Icon name="Code2" size={17} />,
  },
]
const request = tasks.find((t) => t.id === 'run_9c4e21a8')!.approval!

function Selection() {
  const [selected, choose] = useState(queue[0].id)
  const [open, expand] = useState(false)
  const item = queue.find((v) => v.id === selected)!
  const first = selected === 'db'
  const panel = useId()
  return (
    <div className="fd-selection">
      <Queue
        label="选择要检查的任务"
        value={selected}
        items={queue}
        onChange={(v) => {
          if (v !== selected) {
            choose(v)
            expand(false)
          }
        }}
      />
      <div className="fd-evidence">
        <div className="fd-stack" aria-live="polite">
          <small>{item.subtitle}</small>
          <strong>{first ? '创建生产库索引' : '检查入口脚本体积'}</strong>
          <Button
            size="sm"
            variant="primary"
            aria-expanded={open}
            aria-controls={panel}
            onClick={() => expand(!open)}
          >
            {open ? '收起详情' : first ? '审查请求' : '查看进度'}
            <Icon name="ChevronDown" size={14} />
          </Button>
        </div>
      </div>
      <div id={panel} hidden={!open} className="fd-full">
        {first ? (
          <Review />
        ) : (
          <div className="fd-stack">
            <b>构建报告</b>入口脚本由 318 kB 降至 226 kB。正在核对实际首屏耗时。
          </div>
        )}
      </div>
    </div>
  )
}

function Review() {
  return (
    <div className="fd-stack">
      <div className="fd-row">
        <Status label={request.env} tone="negative" />
        <b>{request.target}</b>
      </div>
      <pre className="fd-code" data-theme="dark">
        <SyntaxCode code={request.payload} language="sql" />
      </pre>
      <span>{request.impact}</span>
      <small>预检 · 18 项并发测试已通过。仍待人工审批。</small>
    </div>
  )
}

function Weight() {
  const [input, set] = useState('65')
  const value = Number(input)
  const valid = /^\d+$/.test(input) && value <= 100
  return (
    <div className="fd-weight">
      <Field
        label="主集群权重（%）"
        inputMode="numeric"
        autoComplete="off"
        value={input}
        onChange={(e) => set(e.target.value)}
        error={!valid ? '请输入 0 至 100 的整数。' : undefined}
        hint="输入一个整数，备用权重将自动计算。"
      />
      <div className="fd-stack" role="status">
        <b>{valid ? '备用集群 ' + (100 - value) + '%' : '等待有效比例'}</b>
        <div className="fd-meter" aria-hidden="true" data-valid={valid}>
          <span style={{ width: (valid ? value : 0) + '%' }} />
        </div>
        <small>
          {valid
            ? value === 0
              ? '主集群将停用，全部请求转给备用集群。'
              : '主备权重合计 100%'
            : '暂不可提交'}
        </small>
      </div>
    </div>
  )
}

function Filters({ empty }: { empty: boolean }) {
  const [input, set] = useState(empty ? 'router' : 'api')
  const list = queue.filter((v) =>
    (v.title + ' ' + v.subtitle).toLowerCase().includes(input.trim().toLowerCase()),
  )
  return (
    <div className="fd-stack">
      <div className="fd-filter">
        <Field
          label="全部项目 · 搜索任务"
          value={input}
          onChange={(e) => set(e.target.value)}
          type="search"
        />
        <Button onClick={() => set('')} disabled={!input}>
          清除筛选
        </Button>
      </div>
      <div className="fd-stack" aria-live="polite">
        {!list.length ? (
          <span>没有符合条件的任务。清除筛选后查看全部任务。</span>
        ) : (
          <>
            <small>共 {list.length} 项</small>
            {list.map((it) => (
              <div className="fd-row" key={it.id}>
                <b>{it.title}</b>
                <small>{it.subtitle}</small>
                <Status label={it.status} tone={it.tone!} />
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

const steps = ['提交中', '待审核', '已生效']
function Feedback() {
  const [value, set] = useState(steps[1])
  const [show, more] = useState(false)
  const i = steps.indexOf(value)
  const messages = [
    '正在提交，当前主集群仍为 65%。',
    '已提交申请，等待另一位管理员审核。',
    '已收到发布回执，主集群调整为 35%。',
  ]
  return (
    <div className="fd-stack">
      <Choose
        label="切换申请阶段"
        value={value}
        options={steps}
        set={(v) => {
          set(v)
          more(false)
        }}
      />
      <div className="fd-row" role="status">
        <b>auth-eval</b>
        <span>{messages[i]}</span>
        <Button size="sm" loading={!i} aria-expanded={show} onClick={() => more(!show)}>
          {show ? '收起详情' : ['提交申请', '查看申请', '查看记录'][i]}
        </Button>
      </div>
      {show && (
        <small>{i === 1 ? '申请值 35%，原配置继续服务。' : '主集群 65% → 35%，备用集群 35% → 65%。'}</small>
      )}
    </div>
  )
}

function Buttons() {
  const [value, set] = useState('')
  const examples = [
    ['primary', '审查请求', '主操作进入证据区，不直接授予权限。'],
    ['secondary', '返回列表', '次操作保留筛选条件并回到原位置。'],
    ['quiet', '查看日志', '辅助操作按需展开，避免干扰主操作。'],
    ['danger', '中止任务', '危险操作先说明已发生的影响，再请用户确认。'],
  ] as const
  return (
    <div className="fd-stack">
      <div className="fd-row">
        {examples.map(([kind, caption, note]) => (
          <Button variant={kind} key={kind} onClick={() => set(note)}>
            {caption}
          </Button>
        ))}
      </div>
      <span role="status">{value || '选择一个按钮，查看它的使用规则。'}</span>
    </div>
  )
}

function Motion() {
  return (
    <Collapse
      className="fd-call"
      title={
        <>
          <Icon name="Code2" size={17} />
          运行并发测试
        </>
      }
    >
      <div className="fd-expand" aria-hidden="false">
        <div>
          <span>
            <Icon name="Check" size={16} />
            18 项测试已通过，等待审批生产索引变更。
          </span>
        </div>
      </div>
    </Collapse>
  )
}

function Chart() {
  const values = [42, 58, 33, 86, 67, 45, 92, 75]
  const [active, set] = useState(6)
  const label = (i: number) => i + 10 + '时至' + (i + 11) + '时'
  return (
    <div className="fd-stack">
      <div role="status" className="fd-row">
        <b>运行次数</b>
        {label(active)} · {values[active]} 次
      </div>
      <div className="fd-plot">
        <div aria-hidden="true" className="fd-axis">
          {[100, 75, 50, 25, 0].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <div className="fd-bars">
          {values.map((v, i) => (
            <Button
              variant="quiet"
              key={i}
              aria-label={label(i) + '，' + v + ' 次'}
              aria-pressed={i === active}
              onFocus={() => set(i)}
              onMouseEnter={() => set(i)}
              onClick={() => set(i)}
            >
              <span style={{ height: v + '%' }} />
              <small>{i + 10}时</small>
            </Button>
          ))}
        </div>
      </div>
      <small>
        每小时统计一次 · 10 时至 18 时，共 {values.reduce((a, b) => a + b, 0)} 次。选择柱形查看区间。
      </small>
    </div>
  )
}
const colors = [
  ['bg-surface', '面板'],
  ['bg-canvas', '画布'],
  ['queue-fill', '队列选中'],
  ['border-default', '边界'],
  ['text-muted', '辅助文字'],
  ['text-secondary', '次要文字'],
  ['text-primary', '主要文字'],
]
function Palette() {
  return (
    <div className="fd-scales">
      {(['light', 'dark'] as const).map((theme) => (
        <div key={theme}>
          <b>{theme === 'light' ? '浅色模式' : '深色模式'}</b>
          <div className="fd-ramp">
            {colors.map(([token, title]) => {
              const value = tokens.get('--ah-' + token)![theme]
              return (
                <div key={token}>
                  <span style={{ background: value }} />
                  <b>{title}</b>
                  <code>{value.toUpperCase()}</code>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function ThemedPair({ mark }: { mark: boolean }) {
  return (
    <div className="fd-pair">
      {(['light', 'dark'] as const).map((mode) => (
        <div key={mode} data-theme={mode}>
          {mark ? (
            <div className="fd-word">
              <KijunMark width={44} height={38} />
              Kijun
            </div>
          ) : (
            <div className="fd-stack">
              <div className="fd-row">
                {mode === 'light' ? <Icon name="Sun" size={17} /> : <Icon name="Moon" size={17} />}
                <b>{mode === 'light' ? '浅色模式' : '深色模式'}</b>
              </div>
              <div className="fd-surface">
                <b>运行环境</b>
                <span>沙箱 · 8 GB</span>
              </div>
              <small>测试已通过，等待验收。</small>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function Navigation() {
  const opts = ['工作台', '管理后台']
  const [app, set] = useState(opts[0])
  return (
    <div className="fd-stack">
      <Choose label="切换身份" options={opts} value={app} set={set} />
      <div className="fd-row" role="status">
        <KijunMark variant="wordmark" label="Kijun" width={58} height={24} />
        <span>/</span>
        <b>Orbit Labs</b>
        <span>/</span>
        {app === '工作台' ? (
          <>
            <span>payments-api</span>
            <Icon name="ArrowRight" size={15} />
            生产操作审批
          </>
        ) : (
          <>
            <span>{projects[2]}</span> <Icon name="ArrowRight" size={15} />
            模型路由
          </>
        )}
        <Status tone="waiting" label="生产环境" />
      </div>
      <small>{app === '工作台' ? '开发者 · 查看任务与审批请求' : '管理员 · 查看路由与变更记录'}</small>
    </div>
  )
}

function Diagram({ name }: { name: string }) {
  switch (name) {
    case 'scope':
    case 'navigation':
      return <Navigation />
    case 'review':
      return <Review />
    case 'feedback':
      return <Feedback />
    case 'input':
      return <Weight />
    case 'buttons':
      return <Buttons />
    case 'selection':
      return <Selection />
    case 'filter':
    case 'empty':
      return <Filters empty={name === 'empty'} />
    case 'chart':
      return <Chart />
    case 'routing':
      return (
        <div className="fd-routing">
          <div className="fd-route-from">
            <small>模型路由</small>
            <strong>auth-eval</strong>
          </div>
          <svg viewBox="0 0 120 160" preserveAspectRatio="none" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M0 80H42Q58 80 58 64V54Q58 38 74 38H118m-8-6 8 6-8 6" />
              <path d="M42 80Q58 80 58 96V106Q58 122 74 122H118m-8-6 8 6-8 6" />
            </g>
          </svg>
          {[65, 35].map((v) => (
            <div className="fd-route-to" key={v}>
              <span>{v === 65 ? '主集群' : '备用集群'}</span>
              <b>{v}%</b>
              <i className="fd-meter" aria-hidden="true">
                <span style={{ width: v + '%' }} />
              </i>
            </div>
          ))}
          <small>自动分流后的配置权重 · 合计 100%</small>
        </div>
      )
    case 'kijun-splitview--filtered-approval':
      return <FilteredApproval />
    case 'kijun-dialog--receipt-recovery':
      return <ReceiptRecovery />
    case 'kijun-drawer--navigation':
      return <DrawerNavigation />
    case 'palette':
      return <Palette />
    case 'motion':
      return <Motion />
    case 'themes':
    case 'brand':
      return <ThemedPair mark={name === 'brand'} />
    case 'signals':
      return (
        <div className="fd-row fd-signals">
          <Status status="running" />
          <Status status="waiting_approval" />
          <Status status="succeeded" />
          <Status status="failed" />
          <Status status="aborted" />
        </div>
      )
    case 'stages':
    case 'journey':
      return (
        <ol className="fd-flow">
          {(name === 'stages'
            ? ['待审批', '批准一次', '待执行', '执行回执', '已完成']
            : ['查找对象', '比较信息', '填写内容', '执行操作', '确认结果']
          ).map((step, i) => (
            <li key={step}>
              {i > 0 && <Icon name="ArrowRight" size={15} />}
              <span>
                <small>0{i + 1}</small>
                {step}
              </span>
            </li>
          ))}
        </ol>
      )
    case 'depth':
    case 'radii':
      return (
        <div className={'fd-sizes fd-' + name}>
          {(name === 'depth'
            ? ['常驻面板', '临时菜单', '对话框']
            : ['控件 · 6 px', '队列行 · 8 px', '面板 · 12 px']
          ).map((v) => (
            <span key={v}>{v}</span>
          ))}
        </div>
      )
    case 'spacing':
      return (
        <div className="fd-stack">
          <div className="fd-metrics">
            <div>
              <small>已结算运行</small>
              <b>{format(usage.total)}</b>
            </div>
            <div>
              <small>平均每次运行</small>
              <b>
                {format(Math.round(usage.spend / usage.total))} <span>Tokens</span>
              </b>
            </div>
          </div>
          <div className="fd-ruler">
            {[4, 8, 12, 16, 24, 32, 48].map((k) => (
              <span key={k}>
                <i style={{ width: k }} />
                {k} px
              </span>
            ))}
          </div>
        </div>
      )
    case 'type':
      return (
        <div className="fd-stack fd-type">
          <strong>工作台</strong>
          <b>任务详情</b>
          <span>检查文件改动与构建结果，确认是否可以合并。</span>
          <small>由 Code Agent 执行</small>
          <code>run_7a94c112 · perf/initial-load</code>
        </div>
      )
    case 'numbers':
      return (
        <div className="fd-figures">
          <DataTable
            caption="项目用量排版示例"
            rows={usage.rows}
            rowKey={(row) => row.project}
            columns={[
              { key: 'project', label: '项目', rowHeader: true, cell: (row) => row.project },
              { key: 'spend', label: '用量（Tokens）', align: 'end', cell: (row) => format(row.spend) },
              { key: 'total', label: '运行次数', align: 'end', cell: (row) => format(row.total) },
            ]}
          />
        </div>
      )
    case 'icons':
      return (
        <div className="fd-icons">
          {(
            [
              ['搜索', 'Search'],
              ['工作台', 'LayoutGrid'],
              ['任务', 'Layers'],
              ['审批', 'Inbox'],
              ['沙箱', 'Box'],
              ['智能体', 'Code2'],
              ['用量', 'Activity'],
              ['审核', 'ShieldCheck'],
              ['时间', 'Clock3'],
              ['日志', 'FileText'],
              ['日期', 'CalendarDays'],
              ['设置', 'Settings2'],
              ['执行', 'Play'],
              ['主题', 'Moon'],
            ] as const
          ).map(([title, symbol]) => (
            <div key={title}>
              <Icon name={symbol} size={18} />
              <small>{title}</small>
            </div>
          ))}
        </div>
      )
    default:
      throw Error('未知设计示例 ' + name)
  }
}

export function Example({ name }: { name: string }) {
  return (
    <div className="fd-demo" data-example={name}>
      <Diagram name={name} />
    </div>
  )
}
