import {
  Icon,
  Button,
  Link,
  Card,
  CodeDiff,
  Descriptions,
  Dialog,
  EmptyState as KijunEmpty,
  Field,
  IconButton,
  Notice as KijunNotice,
  SegmentedControl,
  Status,
  TextArea,
  type DiffLine,
} from '@douglas-agent/kijun'
import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { projects, type Project, type Scope } from '../data'
import { ProjectMark } from '../ui'
import { asOf, type Actor, type DB } from './domain'

export const names = {
  home: '工作台',
  tasks: '任务',
  new: '新建任务',
  run: '任务详情',
  approvals: '审批中心',
  agents: '智能体',
  sandboxes: '沙箱',
  usage: '用量',
  admin: '管理后台',
  routes: '模型路由',
  route: '路由详情',
  edit: '编辑路由',
  add: '新增路由',
  changes: '变更审核',
  audit: '审计日志',
  event: '审计详情',
}
export type Page = keyof typeof names
export const adminPage = (page: Page) =>
  ['admin', 'routes', 'route', 'add', 'edit', 'changes', 'audit', 'event'].includes(page)
export type Target = { page: Page; id?: string; scope: Scope; params: URLSearchParams }
export type Args = Record<string, string | number | undefined | null>
export function parse(locationHash: string): Target {
  const [path, query] = locationHash.replace(/^#\/?/, '').split('?')
  const [section, id] = path.split('/')
  const params = new URLSearchParams(query)
  // Only stable subject links use q. Typed list searches stay in this tab's React state.
  if (params.get('object') !== 'route' && params.get('object') !== 'task') params.delete('q')
  const page = Object.hasOwn(names, section) ? (section as Page) : 'home'
  const project = params.get('project') as Project
  return { page, id, scope: projects.includes(project) ? project : 'all', params }
}
export function href(scope: Scope, page: Page, id?: string, args?: Args) {
  const params = new URLSearchParams()
  if (scope !== 'all') params.set('project', scope)
  for (const [k, v] of Object.entries(args || {})) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  return '#/' + page + (id ? '/' + encodeURIComponent(id) : '') + (params.size ? '?' + params : '')
}
// Keep the reporting period and breakdown when navigating across reporting surfaces.
// Explicit route arguments (including example URLs) always take precedence.
export function reportFilters(page: Page, params: URLSearchParams): Args | undefined {
  if (!['usage', 'home', 'admin'].includes(page)) return
  const range = params.get('range')
  return {
    ...(range === '1' || range === '2' || range === '0' ? { range } : {}),
    ...(page !== 'admin' && params.get('group') === 'agent' ? { group: 'agent' } : {}),
  }
}
export type Action = (db: DB) => string | void
export type Confirmation = {
  title: string
  body: ReactNode
  dismissOnBackdrop?: boolean
  action: string
  risk?: boolean
  word?: string
  reason?: string
  optional?: boolean
  onAccept: (reason: string, typed: string) => void
}
export type Directory = { query?: string; selected?: string }
export type Kit = Target & {
  directory: Directory
  remember: (patch: Directory) => void
  switchActor: (actor: Actor) => void
  // Storybook attaches an ephemeral draft store to the current example.
  drafts?: Map<string, string>
  db: DB
  write: boolean
  dark: boolean
  dismissOnBackdrop: boolean
  singleKeys: boolean
  toggle: () => void
  go: (page: Page, id?: string, args?: Args, scope?: Scope) => void
  link: (page: Page, id?: string, args?: Args, scope?: Scope) => string
  update: (args: Args, replace?: boolean) => void
  commit: (fn: Action, message: string, after?: (result: string | void) => void) => void
  notify: (s: string) => void
  confirm: (props: Confirmation) => void
  reset: () => void
  settings: () => void
}
export const Context = createContext<Kit | null>(null)
export const useWorkspace = () => useContext(Context)!
export const two = (n: number) => String(n).padStart(2, '0')
export function time(t: number, day = false, seconds = true) {
  const d = new Date(t)
  return (
    (day ? two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' : '') +
    two(d.getHours()) +
    ':' +
    two(d.getMinutes()) +
    (seconds ? ':' + two(d.getSeconds()) : '')
  )
}
export function stamp(t: number) {
  const d = new Date(t),
    offset = -d.getTimezoneOffset()
  return (
    d.getFullYear() +
    '-' +
    time(t, true) +
    ' UTC' +
    (offset < 0 ? '-' : '+') +
    two(Math.floor(Math.abs(offset) / 60)) +
    ':' +
    two(Math.abs(offset) % 60)
  )
}
export function ago(t: number, db: DB) {
  const m = Math.floor((asOf(db) - t) / 60000)
  return m < 1
    ? '刚刚'
    : m < 60
      ? m + ' 分钟前'
      : m < 1440
        ? Math.floor(m / 60) + ' 小时前'
        : time(t, true, false)
}
export function PageHead({
  title,
  desc,
  tools,
  tag,
  back,
}: {
  title: ReactNode
  desc?: ReactNode
  tools?: ReactNode
  tag?: ReactNode
  back?: [string, string]
}) {
  return (
    <>
      {back && (
        <Link variant="block" className="app-back" href={back[1]}>
          <Icon name="ArrowLeft" size={15} />
          {back[0]}
        </Link>
      )}
      <div className={'page-head app-head' + (desc ? ' app-described' : '')}>
        <div className="app-heading">
          <div className="app-title">
            <h1 tabIndex={-1}>{title}</h1>
            {tag}
          </div>
          {desc && <div className="app-desc">{desc}</div>}
        </div>
        {tools && <div className="page-actions">{tools}</div>}
      </div>
    </>
  )
}
export function DiscardDraft({ saved, label, leave }: { saved: boolean; label: string; leave: () => void }) {
  const { confirm } = useWorkspace()
  return (
    <Button
      className="btn"
      onClick={() => {
        if (!saved) return leave()
        confirm({
          title: '丢弃当前草稿？',
          body: label + ' 的未提交内容将被清除。其他项目的草稿不受影响。',
          action: '确认丢弃',
          risk: true,
          onAccept: leave,
        })
      }}
    >
      {saved ? '丢弃草稿' : '取消'}
    </Button>
  )
}
export function ButtonLink({
  to,
  children,
  primary,
  small,
  disabled,
}: {
  to: string
  children: ReactNode
  primary?: boolean
  small?: boolean
  disabled?: string
}) {
  const style = small ? 'btn small' : 'btn'
  const variant = primary ? 'primary' : 'secondary'
  const size = small ? 'sm' : 'md'
  return disabled ? (
    <Button variant={variant} size={size} className={style} title={disabled} disabled>
      {children}
    </Button>
  ) : (
    <Link variant={variant} size={size} className={style} href={to}>
      {children}
    </Link>
  )
}
export function Jump({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link variant="block" href={to} className="link more">
      {children}
      <Icon name="ChevronRight" size={14} />
    </Link>
  )
}
export function Section({
  children,
  title,
  tools,
  extra = '',
}: {
  children: ReactNode
  title: ReactNode
  tools?: ReactNode
  extra?: string
}) {
  return (
    <Card className={'surface app-section ' + extra} title={title} headingLevel={2} extra={tools}>
      {children}
    </Card>
  )
}
const tones = {
  quiet: 'neutral',
  error: 'negative',
  success: 'positive',
  warning: 'waiting',
  active: 'active',
} as const
export function Dot({ children, tone = 'quiet' }: { children: string; tone?: keyof typeof tones }) {
  return <Status className="app-dot" label={children} tone={tones[tone]} />
}
export function Properties({ rows, extra = '' }: { rows: [string, ReactNode][]; extra?: string }) {
  return (
    <Descriptions
      className={'app-props ' + extra}
      columns={1}
      items={rows.map(([label, value]) => ({ label, value }))}
    />
  )
}
export function ProjectName({ project }: { project: Project }) {
  return (
    <span className="app-project">
      <ProjectMark project={project} size={16} />
      {project}
    </span>
  )
}
export function FilterGroup({
  choices,
  selected,
  onSelect,
  label,
  small = false,
}: {
  choices: [string, string, number?][]
  selected: string
  onSelect: (value: string) => void
  label: string
  small?: boolean
}) {
  return (
    <div className={small ? 'app-tabs mini' : 'app-tabs'}>
      <SegmentedControl
        label={label}
        value={selected}
        onChange={onSelect}
        options={choices.map(([value, label, count]) => ({ value, label, count }))}
      />
    </div>
  )
}
export function Notice({
  children,
  tone = 'quiet',
}: {
  children: ReactNode
  tone?: 'warning' | 'error' | 'success' | 'quiet'
}) {
  return <KijunNotice tone={tone === 'quiet' ? 'info' : tone}>{children}</KijunNotice>
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <KijunEmpty icon={<Icon name="Inbox" size={26} />} title={title} action={action}>
      {description}
    </KijunEmpty>
  )
}
export function Missing({ page }: { page: Page }) {
  const { link, scope } = useWorkspace()
  return (
    <section className="surface">
      <EmptyState
        title="当前范围内找不到这条记录"
        description="项目范围可能已更改，或演示已重置。"
        action={
          <ButtonLink to={link(page)}>
            返回{scope === 'all' ? '' : scope + ' 的'}
            {names[page]}
          </ButtonLink>
        }
      />
    </section>
  )
}
export function Code({
  title,
  text,
  diff = false,
  numbers = false,
}: {
  title: string
  text: string
  diff?: boolean
  numbers?: boolean
}) {
  const { notify } = useWorkspace()
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      notify('浏览器未授予剪贴板权限，请直接选择文本复制。')
    }
  }
  const action = (
    <IconButton size="sm" onClick={copy} label={'复制' + title} title="复制">
      {copied ? <Icon name="Check" size={14} /> : <Icon name="Copy" size={14} />}
    </IconButton>
  )
  if (diff) {
    const lines = text.split('\n').map((line): DiffLine => {
      const kind = line.startsWith('+') ? 'add' : line.startsWith('-') ? 'remove' : 'context'
      return { kind, text: kind === 'context' ? line : line.slice(1) }
    })
    return <CodeDiff label={title} actions={action} lines={lines} lineNumbers={numbers} />
  }
  return (
    <div className="app-code">
      <div>
        <span>{title}</span>
        {action}
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  )
}
export function Confirm({ prompt, onClose }: { prompt: Confirmation; onClose: () => void }) {
  const { dismissOnBackdrop } = useWorkspace()
  const cancel = useRef<HTMLButtonElement>(null)
  const wordInput = useRef<HTMLInputElement>(null)
  const reasonInput = useRef<HTMLTextAreaElement>(null)
  const [typed, setTyped] = useState('')
  const [reason, setReason] = useState('')
  const ok = (!prompt.word || typed === prompt.word) && (!prompt.reason || prompt.optional || reason.trim())
  return (
    <Dialog
      open
      className="workspace-dialog"
      initialFocus={prompt.reason ? reasonInput : prompt.word ? wordInput : cancel}
      title={prompt.title}
      dismissOnBackdrop={prompt.dismissOnBackdrop ?? dismissOnBackdrop}
      onClose={onClose}
      footer={
        <>
          <Button className="btn" ref={cancel} onClick={onClose}>
            取消
          </Button>
          <Button
            variant={prompt.risk ? 'danger' : 'primary'}
            className="btn"
            disabled={!ok}
            onClick={() => {
              if (!ok) return
              onClose()
              prompt.onAccept(reason, typed)
            }}
          >
            {prompt.action}
          </Button>
        </>
      }
    >
      <div className="app-flow app-confirm">
        <div>{prompt.body}</div>
        {prompt.reason && (
          <TextArea
            ref={reasonInput}
            label={prompt.reason + (prompt.optional ? '（可选）' : '')}
            rows={3}
            maxLength={240}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
        {prompt.word && (
          <Field
            label={'请输入 ' + prompt.word + ' 确认'}
            ref={wordInput}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            spellCheck={false}
            autoComplete="off"
          />
        )}
      </div>
    </Dialog>
  )
}
