import {
  Icon,
  Tag,
  Badge,
  Statistic,
  Form,
  Card,
  Button,
  ChartCursor,
  Link,
  Tabs,
  DataTable,
  Timeline,
  Radio,
  SelectField,
  TextArea,
  Progress,
} from '@douglas-agent/kijun'
import { RecordView } from '../workspace/Lists'
import { useState } from 'react'
import {
  agents,
  projects,
  elapsed,
  fmt,
  isExecuting,
  taskLabel,
  taskTone,
  requiresAction,
  type Project,
} from '../data'
import { sum, amount } from '../history'
import { ProjectMark, Status, Picker, SearchBox } from '../ui'
import { RangePicker } from './Activity'
import { report, seriesFor, timeAt } from './history'
import {
  allocated,
  branches,
  sandboxInstances,
  approvalFor,
  boxID,
  createTask,
  evolve,
  executionBlock,
  operational,
  visible,
  type Command,
  type Draft,
  type Run,
} from './domain'
import {
  ButtonLink,
  DiscardDraft,
  Code,
  Dot,
  EmptyState,
  Jump,
  Missing,
  Notice,
  PageHead,
  ProjectName,
  Properties,
  Section,
  FilterGroup,
  stamp,
  time,
  useWorkspace,
} from './common'
import { useDraft } from './drafts'

const readOnly = '观察者无操作权限'
const agentIcons = ['CodeXml', 'FileSearch', 'TestTubeDiagonal', 'BookOpen'] as const
const countAt = (s: string | null) => (s === '1' ? 1 : s === '2' ? 2 : 0)
const runStates = ['全部', '进行中', '待审批', '失败', '已完成', '已中止', '待操作', '已暂停', '超出预算']
const segment = (r: Run) =>
  r.status === 'budget_exceeded'
    ? 8
    : requiresAction(r)
      ? 6
      : r.status === 'paused'
        ? 7
        : r.status === 'waiting_approval'
          ? 2
          : r.status === 'failed'
            ? 3
            : r.status === 'aborted'
              ? 5
              : operational(r)
                ? 1
                : 4
export function Tasks() {
  const { db, scope, params, update, link, write, directory, remember, go } = useWorkspace()
  const filter = params.get('state') || '0',
    agent = params.get('agent') || 'all',
    query = directory.query ?? ''
  const items = db.runs
    .filter(visible(scope))
    .filter(
      (r) =>
        (agent === 'all' || String(r.agent) === agent) &&
        [r.id, r.title, r.project, r.branch, agents[r.agent].name]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
  const result = items.filter((r) => !+filter || segment(r) === +filter)
  return (
    <>
      <PageHead
        title="任务"
        tag={<Badge subtle showZero label="当前范围总数" count={db.runs.filter(visible(scope)).length} />}
        tools={
          <ButtonLink
            to={link('new', undefined, { ...Object.fromEntries(params), from: 'tasks' })}
            primary
            disabled={!write ? readOnly : undefined}
          >
            <Icon name="Plus" size={17} />
            新建任务
          </ButtonLink>
        }
      />
      <div className="app-tools">
        <FilterGroup
          label="任务状态"
          choices={runStates
            .map(
              (name, i) =>
                [String(i), name, i ? items.filter((r) => segment(r) === i).length : items.length] as [
                  string,
                  string,
                  number,
                ],
            )
            .filter(([key, , n]) => +key < 5 || n || key === filter)}
          selected={filter}
          onSelect={(v) => update({ state: v })}
        />
        <div className="app-inline app-search-row">
          <SearchBox
            label="搜索任务或分支"
            value={query}
            update={(query) => remember({ query, selected: undefined })}
          />
          <Picker
            label={agent === 'all' ? '全部智能体' : '筛选智能体，' + (agents[+agent]?.name ?? '全部')}
            value={agent}
            align="right"
            options={[
              { label: '全部智能体', value: 'all' },
              ...agents.map((a, i) => ({ value: String(i), label: a.name })),
            ]}
            onSelect={(v) => update({ agent: v })}
          />
        </div>
      </div>
      {result.length ? (
        <RecordView kind="tasks" rows={result} />
      ) : (
        <section className="surface">
          <EmptyState
            title="没有符合条件的任务"
            action={
              <Button
                onClick={() => {
                  remember({ query: '', selected: undefined })
                  go('tasks')
                }}
              >
                清除筛选
              </Button>
            }
          />
        </section>
      )}
      <p className="app-footnote">{result.length} 项任务 · 仅显示当前工作区未归档的任务，按更新时间排序。</p>
    </>
  )
}
const examples = [
  '定位控制台首屏加载缓慢的原因，拆分非首屏模块，并对比构建前后的脚本体积。',
  '审查本次代码变更，重点核对数据访问范围，整理风险清单。',
  '为当前分支补充关键流程的回归测试，输出测试记录。',
  '检查接口示例是否与当前实现一致，整理需要修订的章节。',
]
export function NewTask() {
  const { db, scope, write, params, link, go, commit } = useWorkspace()
  const sample = params.get('example') === '1',
    index = Number(params.get('agent') || 0)
  const explicit = params.has('agent') && params.get('from') !== 'tasks'
  const source = db.runs.find(
    (r) => r.id === params.get('copy') && r.status === 'budget_exceeded' && r.project === scope,
  )
  const startAgent = source?.agent ?? (agents[index] ? index : 0)
  const fromList = params.get('from') === 'tasks'
  const previous = fromList ? { state: params.get('state'), agent: params.get('agent') } : undefined
  const startProject = scope !== 'all' ? scope : sample ? 'web-console' : projects[0]
  const {
    value: draft,
    adjusted,
    edit,
    saved,
    clear,
    selectProject,
  } = useDraft<Draft>(
    source ? 'retry:' + source.id : 'new:' + startAgent + ':' + sample,
    startProject,
    (project) => ({
      project,
      agent: startAgent,
      goal: source?.goal ?? (sample && project === 'web-console' ? examples[startAgent] : ''),
      branch: source?.branch ?? (sample && project === 'web-console' ? 'perf/initial-load' : 'main'),
      readOnly: source?.readOnly ?? startAgent === 1,
      budget: source?.budget ?? 30,
    }),
    (saved) =>
      explicit && saved.agent !== startAgent ? { ...saved, agent: startAgent, readOnly: true } : saved,
  )
  if (params.has('copy') && !source) return <Missing page="tasks" />
  const { project, agent, goal, readOnly: isRead } = draft
  const authorized = write && goal.trim().length >= 3 && goal.trim().length <= 500
  const picked = agents[agent]
  function submit() {
    if (!authorized) return
    commit(
      (d) => createTask(d, draft),
      '已创建任务，等待确认计划',
      (id) => {
        clear()
        go('run', id as string)
      },
    )
  }
  return (
    <>
      <PageHead
        title="新建任务"
        back={explicit ? ['智能体', link('agents')] : ['任务', link('tasks', undefined, previous)]}
      />
      {source && (
        <Notice tone="warning">
          来自 {source.id}。原上限为 {source.budget} 分钟，请复核范围和执行上限后生成新计划。
        </Notice>
      )}
      <div className="app-columns app-new">
        <Section title="任务配置" tools={saved && <small>草稿已保留</small>}>
          <Form
            className="app-feature-form"
            label="任务配置"
            onSubmit={submit}
            submitDisabled={!authorized}
            submitLabel={
              <>
                {' '}
                生成执行计划
                <Icon name="ArrowRight" size={15} />
              </>
            }
            footer={
              <DiscardDraft
                saved={saved}
                label={project + ' / ' + draft.branch}
                leave={() => {
                  clear()
                  if (explicit) go('agents')
                  else go('tasks', undefined, previous)
                }}
              />
            }
          >
            <div className="app-form">
              <div className="app-fields">
                <SelectField
                  label="项目"
                  name="project"
                  disabled={scope !== 'all' || !write}
                  value={project}
                  onChange={(e) => selectProject(e.target.value as Project)}
                >
                  {projects.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </SelectField>
                <SelectField
                  label="源分支"
                  name="branch"
                  value={draft.branch}
                  onChange={(e) => edit({ branch: e.target.value })}
                >
                  {branches[project].map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </SelectField>
              </div>
              <TextArea
                label="任务目标"
                name="goal"
                value={goal}
                showCount
                hint={
                  !saved || goal.trim().length >= 3
                    ? '请输入 3 至 500 字的任务目标，首尾空白不计入有效长度。'
                    : undefined
                }
                error={
                  saved && goal.trim().length < 3
                    ? '请输入 3 至 500 字的任务目标，首尾空白不计入有效长度。'
                    : undefined
                }
                placeholder="描述要完成的工作、限制条件和验收标准"
                rows={4}
                maxLength={500}
                onChange={(e) => edit({ goal: e.target.value })}
              />
              {adjusted && (
                <Notice>
                  已恢复目标与分支。本次从 {agents[startAgent].name} 进入，已重置智能体并切到只读分析。
                </Notice>
              )}
              <div className="app-fields">
                <SelectField
                  label="智能体"
                  name="agent"
                  value={agent}
                  onChange={(e) =>
                    edit({ agent: +e.target.value, readOnly: draft.readOnly || +e.target.value === 1 })
                  }
                >
                  {agents.map((a, i) => (
                    <option key={a.name} value={i}>
                      {a.name}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  label="最长执行时间"
                  name="budget"
                  value={draft.budget}
                  onChange={(e) => edit({ budget: +e.target.value })}
                >
                  {[15, 30, 60, 120].map((t) => (
                    <option key={t} value={t}>
                      {t} 分钟
                    </option>
                  ))}
                </SelectField>
              </div>
              <Radio
                label="工作区权限"
                name="access"
                value={isRead ? 'read' : 'write'}
                onChange={(value) => edit({ readOnly: value === 'read' })}
                options={[
                  { value: 'read', label: '只读分析', description: '查看文件并生成报告。' },
                  {
                    value: 'write',
                    label: '沙箱写入',
                    description: '在隔离副本中修改文件。',
                    disabled: agent === 1,
                  },
                ]}
              />
              {agent === 1 && <small>Review Agent 仅支持只读分析。</small>}
            </div>
          </Form>
        </Section>
        <div className="app-flow">
          <Section title="运行环境" tools={<Icon name="Box" size={17} />}>
            <Properties
              rows={[
                ['创建人', db.actor],
                ['项目', <ProjectName project={project} />],
                ['分支', <code>{draft.branch}</code>],
                ['默认模型', picked.model],
                ['资源上限', '2 vCPU · 4 GB'],
                ['最长执行', draft.budget + ' 分钟'],
              ]}
            />
            <div className="app-note-block">
              <Icon name="LockKeyhole" size={16} />
              <p>
                {isRead ? '沙箱以只读方式挂载代码。' : '补丁仅存沙箱，不改源分支。'}
                默认禁用生产凭据。
              </p>
            </div>
          </Section>
          <div className="app-inset">
            <h3>创建后</h3>
            <p>确认计划后分配沙箱，审批等待不计入执行时长。</p>
          </div>
        </div>
      </div>
    </>
  )
}
const demoDiff = [
  ' import { lazy, Suspense } from "react"',
  '-import ReportPanel from "./reports/Panel"',
  '+const ReportPanel = lazy(() =>',
  '+  import("./reports/Panel")',
  '+)',
  '',
  ' export function Dashboard() {',
  '   return (',
  '-    <ReportPanel />',
  '+    <Suspense fallback={<Loading />}>',
  '+      <ReportPanel />',
  '+    </Suspense>',
  '   )',
  ' }',
].join('\n')
function Steer({ r, primary = false }: { r: Run; primary?: boolean }) {
  const { write, commit, confirm } = useWorkspace()
  return (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      size={primary ? 'md' : 'sm'}
      className={primary ? 'btn primary' : 'btn small'}
      disabled={!write}
      onClick={() =>
        confirm({
          title: '补充指令',
          body: '新增说明会保留已有执行记录，已完成的验证需要重新运行。',
          action: '发送指令',
          reason: '补充说明',
          onAccept: (reason) => commit((d) => evolve(d, r.id, 'steer', reason), '补充指令已记录'),
        })
      }
    >
      <Icon name="Plus" size={15} />
      补充指令
    </Button>
  )
}
function RunStatus({ r }: { r: Run }) {
  return <Status status={taskTone(r)} label={taskLabel(r)} />
}
function RunActions({ r }: { r: Run }) {
  const { db, commit, confirm, write, link } = useWorkspace()
  const t = approvalFor(db, r)
  const block = t && r.status === 'running' ? executionBlock(db.actor, r, t) : ''
  if (block) return <Notice tone="warning">{block}</Notice>
  if (r.status === 'budget_exceeded')
    return (
      <ButtonLink
        to={link('new', undefined, { copy: r.id }, r.project)}
        primary
        disabled={!write ? readOnly : undefined}
      >
        重新规划
      </ButtonLink>
    )
  const send = (c: Command, msg: string, note = '') => commit((d) => evolve(d, r.id, c, note), msg)
  if (!operational(r))
    return r.checkpoint && r.status === 'failed' ? (
      <ButtonLink primary to={link('sandboxes', r.id)}>
        <Icon name="RefreshCw" size={15} />
        检查并恢复
      </ButtonLink>
    ) : null
  return (
    <>
      {isExecuting(r) && (
        <Button className="btn" disabled={!write} onClick={() => send('pause', '任务已暂停')}>
          <Icon name="Pause" size={15} />
          暂停
        </Button>
      )}
      {r.status === 'paused' && (
        <Button
          variant="primary"
          className="btn"
          disabled={!write}
          onClick={() => send('resume', '已从暂停位置继续')}
        >
          <Icon name="Play" size={15} />
          继续
        </Button>
      )}
      {r.status === 'planning' && (
        <Button
          variant="primary"
          className="btn"
          disabled={!write}
          onClick={() => send('start', '沙箱已启动')}
        >
          <Icon name="Play" size={15} />
          确认并启动
        </Button>
      )}
      {r.status === 'waiting_approval' && t && (
        <ButtonLink to={link('approvals', t.id)} primary>
          <Icon name="ShieldCheck" size={17} />
          查看审批
        </ButtonLink>
      )}
      {r.status === 'running' &&
        (t ? (
          <Button
            variant="primary"
            className="btn"
            disabled={!write}
            onClick={() =>
              confirm({
                title: '模拟执行已授权操作',
                body: (
                  <div className="app-flow">
                    <p>
                      <strong>
                        {t.operation.env} · {r.project}
                      </strong>
                      {' · '}
                      <code>{t.id}</code> · <code>{t.operation.tool}</code>
                      <br />
                      授权与触发人　{db.actor} · 执行方 Agent
                    </p>
                    <Code title={t.operation.target} text={t.operation.payload} />
                    <p>{t.operation.impact}</p>
                    <Notice>此操作仅消耗本次演示授权，不会连接生产系统。</Notice>
                  </div>
                ),
                action: '模拟执行一次',
                onAccept: () => send('execute', '模拟执行完成，授权已消耗'),
              })
            }
          >
            模拟执行一次
          </Button>
        ) : r.verified ? (
          <Button
            variant="primary"
            className="btn"
            disabled={!write}
            onClick={() => send('finish', '任务已完成')}
          >
            验收并完成
            <Icon name="Check" size={16} />
          </Button>
        ) : (
          <Steer r={r} primary />
        ))}
    </>
  )
}
function RunEvidence({ r }: { r: Run }) {
  const { link, db, write, commit } = useWorkspace()
  const t = approvalFor(db, r)
  const isPerf = r.id === 'run_7a94c112'
  const planning = r.status === 'planning'
  const [view, show] = useState('work')
  const tab = view === 'result' && (!r.result || (!isPerf && !t)) ? 'work' : view
  const progress = r.status === 'running' && !r.verified && !t
  const first = planning
    ? '执行计划'
    : isPerf
      ? '代码变更'
      : t
        ? '生产请求'
        : r.checkpoint
          ? '测试记录'
          : '执行结果'
  const result = planning
    ? [
        '目标  ' + r.goal,
        '1. 检出 ' + r.branch + ' 的隔离副本',
        '2. ' + (r.readOnly ? '检查现有实现，记录问题与建议' : agents[r.agent].focus),
        '3. ' + (r.readOnly ? '输出只读分析报告' : '验证变更并保留执行产物'),
        '权限  ' +
          (r.readOnly ? '只读分析' : '仅沙箱写入') +
          '\n上限  ' +
          r.budget +
          ' 分钟 · 2 vCPU · ' +
          r.memory +
          ' GB',
      ].join('\n\n')
    : r.status === 'budget_exceeded'
      ? r.step
      : r.result ||
        (!allocated(r)
          ? '任务在启动前已取消，未生成执行产物。'
          : r.status === 'aborted'
            ? '任务已中止，未生成执行结果。'
            : r.instructions?.length
              ? '补充指令后需重新验证。'
              : r.checkpoint
                ? '已恢复前 6 项测试结果，等待剩余测试完成。'
                : '尚未生成结果。可在运行日志中查看当前进度。')
  return (
    <section className="surface app-artifacts">
      <Tabs
        label="执行产物"
        value={tab}
        onChange={show}
        heading={<h2>{planning ? '计划预览' : '执行产物'}</h2>}
        items={[
          { value: 'work', label: first },
          { value: 'logs', label: '运行日志' },
          ...(r.result && (isPerf || t) ? [{ value: 'result', label: '结果' }] : []),
        ].map((item) => ({
          ...item,
          content: tab === item.value && (
            <div className="app-evidence">
              {tab === 'work' && isPerf ? (
                <>
                  <Code title="src/pages/Dashboard.tsx" text={demoDiff} diff numbers />
                  <div className="app-summary">
                    <span>入口脚本</span>
                    <del>318 kB</del>
                    <Icon name="ArrowRight" size={14} />
                    <strong>226 kB</strong>
                    <b>−28.9%</b>
                  </div>
                </>
              ) : tab === 'logs' ? (
                <Code
                  title={r.id}
                  text={r.logs
                    .map((l) => time(l.time) + '  ' + l.who + '  ' + l.title + '\n          ' + l.text)
                    .join('\n\n')}
                />
              ) : tab === 'work' && t ? (
                <>
                  <Code title={t.operation.tool} text={t.operation.payload} />
                  <ButtonLink to={link('approvals', t.id)} small>
                    审批记录 <Icon name="ArrowUpRight" size={14} />
                  </ButtonLink>
                </>
              ) : (
                <Code title={tab === 'result' ? '输出' : first} text={result} />
              )}
              {r.instructions?.map((i, n) => (
                <Notice key={n}>
                  <strong>补充指令 {n + 1}</strong>
                  <p>{i}</p>
                </Notice>
              ))}
            </div>
          ),
        }))}
      />
      {operational(r) && !t && (
        <div className="app-bottom app-between">
          <span>{progress ? '演示环境 · 可模拟下一步执行' : '指令将记录到任务时间线'}</span>
          {progress ? (
            <Button
              size="sm"
              className="btn small"
              disabled={!write}
              onClick={() => commit((d) => evolve(d, r.id, 'next'), '')}
            >
              模拟推进
              <Icon name="ArrowRight" size={14} />
            </Button>
          ) : (
            <Steer r={r} />
          )}
        </div>
      )}
    </section>
  )
}
export function TaskDetail() {
  const { db, scope, id, link, params, confirm, commit, write } = useWorkspace()
  const r = db.runs.find((t) => t.id === id && visible(scope)(t))
  if (!r) return <Missing page="tasks" />
  const { from, ...previous } = Object.fromEntries(params)
  const back = from === 'home' ? 'home' : 'tasks'
  return (
    <>
      <PageHead
        back={[back === 'home' ? '工作台' : '任务', link(back, undefined, previous)]}
        title={r.title}
        tag={<RunStatus r={r} />}
        tools={<RunActions r={r} />}
        desc={
          <>
            <ProjectName project={r.project} />
            <span className="app-inline">
              <Icon name="GitBranch" size={14} />
              {r.branch}
            </span>
            <code>{r.id}</code>
          </>
        }
      />
      {r.status === 'budget_exceeded' && <Notice tone="warning">{r.step}</Notice>}
      <div className="app-run-strip surface">
        {['智能体', '模型', r.attempt > 1 ? '累计执行耗时' : '执行耗时', '发起人'].map((item, i) => (
          <div key={i}>
            <span>{item}</span>
            <strong>{[agents[r.agent].name, agents[r.agent].model, elapsed(r.seconds), r.owner][i]}</strong>
          </div>
        ))}
      </div>
      <div className="app-columns app-run-layout">
        <div className="app-flow">
          <Section
            title="执行过程"
            tools={<small>{r.attempt > 1 ? '共 ' + r.attempt + ' 次运行' : '第 1 次运行'}</small>}
          >
            <div className={'app-timeline s-' + r.status}>
              <Timeline
                label="执行过程"
                items={r.logs.map((item) => ({
                  title: item.title,
                  time: time(item.time),
                  timeTitle: stamp(item.time),
                  detail: item.text,
                }))}
              />
            </div>

            {operational(r) && (
              <div className="app-bottom app-between">
                {!allocated(r) ? (
                  <span>尚未分配沙箱</span>
                ) : (
                  <Jump to={link('sandboxes', r.id)}>{boxID(r)}</Jump>
                )}
                <Button
                  variant="quiet"
                  size="sm"
                  className="link"
                  disabled={!write}
                  onClick={() =>
                    confirm({
                      title: '中止任务',
                      body: (
                        <div className="app-flow">
                          <p>
                            <strong>{r.project}</strong> · <code>{r.id}</code>
                          </p>
                          <p>{r.title}</p>
                          <p>中止后将停止执行，撤销待处理请求与未使用的授权，已产生的记录仍可查看。</p>
                        </div>
                      ),
                      action: '确认中止',
                      risk: true,
                      reason: '中止原因',
                      optional: true,
                      onAccept: (s) => commit((d) => evolve(d, r.id, 'stop', s), '任务已中止'),
                    })
                  }
                >
                  <Icon name="Square" size={12} />
                  中止任务
                </Button>
              </div>
            )}
          </Section>
        </div>
        <RunEvidence key={r.instructions?.length ?? 0} r={r} />
      </div>
      {r.goal && r.status !== 'planning' && (
        <div className="app-run-goal">
          <strong>任务目标</strong>
          <p>{r.goal}</p>
        </div>
      )}
    </>
  )
}

const capabilities = [
  ['读取仓库', '沙箱写入', '运行构建'],
  ['读取差异', '权限检查', '生成报告'],
  ['测试执行', '快照恢复', '结果对比'],
  ['读取接口', '沙箱写入', '文档构建'],
]
export function Agents() {
  const { db, scope, link, write } = useWorkspace()
  const tasks = db.runs.filter(visible(scope))
  return (
    <>
      <PageHead
        title="智能体"
        tag={<Badge subtle showZero label="当前范围总数" count={agents.length} />}
        desc="选择智能体发起任务，或查看它在当前项目范围内的执行记录。"
      />
      <div className="app-agent-grid">
        {agents.map((a, i) => {
          const symbol = agentIcons[i],
            group = tasks.filter((r) => r.agent === i)
          return (
            <Card className="surface app-agent" headingLevel={2} key={i}>
              <div className="app-agent-info">
                <div className="app-inline">
                  <span className="app-icon">
                    <Icon name={symbol} size={22} />
                  </span>
                  <div>
                    <h2>{a.name}</h2>
                    <p>{a.model}</p>
                  </div>
                </div>
                <ButtonLink
                  to={link('new', undefined, { agent: i })}
                  small
                  disabled={!write ? readOnly : undefined}
                >
                  <Icon name="Plus" size={14} />
                  新建任务
                </ButtonLink>
              </div>
              <p>{a.focus}。</p>
              <div className="app-skills">
                {capabilities[i].map((c) => (
                  <Tag key={c}>
                    <Icon name="Check" size={14} />
                    {c}
                  </Tag>
                ))}
              </div>
              <div className="app-last">
                <div className="app-pair">
                  <small>最近任务</small>
                  {!!group.length && (
                    <Jump to={link('tasks', undefined, { agent: i })}>全部 {group.length} 项</Jump>
                  )}
                </div>
                {group.length ? (
                  <Link variant="block" href={link('run', group[0].id)}>
                    <ProjectMark project={group[0].project} />
                    <span className="app-last-title">{group[0].title}</span>
                    <RunStatus r={group[0]} />
                  </Link>
                ) : (
                  <p>该范围内还没有任务</p>
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </>
  )
}
function boxState(r: Run) {
  if (r.status === 'failed') return '内存超限'
  if (isExecuting(r)) return '运行中'
  if (operational(r)) return '已挂起'
  return '已释放'
}
const sandboxLabel = (run: Run) => run.project + ' · ' + boxID(run)

export function Sandboxes() {
  const { db, scope, id, link, params, write, commit, confirm, go } = useWorkspace()
  const all = db.runs.filter(visible(scope)).filter(allocated).flatMap(sandboxInstances)
  const selected = all.find(
    (r) => r.id === id && (!params.has('attempt') || String(r.attempt) === params.get('attempt')),
  )
  const archived = selected
    ? !operational(selected) && selected.status !== 'failed'
    : params.get('tab') === 'archive'
  const list = all
    .filter((r) => (!operational(r) && r.status !== 'failed') === archived)
    .sort((a, b) => Number(b.status === 'failed') - Number(a.status === 'failed') || b.updated - a.updated)
  const r = selected || list[0]
  if (id && !selected) return <Missing page="sandboxes" />
  const failed = r?.status === 'failed',
    restored = r?.attempt === 2,
    prior = r?.checkpoint && archived && r?.attempt === 1
  const running = r && isExecuting(r)
  const memory = failed || prior ? 4 : running ? (restored ? 3.1 : r.agent === 2 ? 2.7 : 1.8) : 0
  const cpu = running ? (restored ? 56 : r.agent === 2 ? 67 : 42) : 0
  const current = all.filter((t) => operational(t) || t.status === 'failed').length
  return (
    <>
      <PageHead
        title="沙箱"
        tools={
          <FilterGroup
            label="沙箱筛选"
            selected={archived ? 'archive' : 'live'}
            choices={[
              ['live', '当前', current],
              ['archive', '已释放', all.length - current],
            ]}
            onSelect={(v) => go('sandboxes', undefined, { tab: v })}
          />
        }
      />
      {!r ? (
        <section className="surface">
          <EmptyState
            title={archived ? '暂无已释放的沙箱' : '没有活跃或待恢复的沙箱'}
            action={<ButtonLink to={link('tasks')}>查看任务</ButtonLink>}
          />
        </section>
      ) : (
        <div className="app-master app-boxes">
          <div className="app-small-menu">
            <Picker
              label={sandboxLabel(r) + '，沙箱实例'}
              value={boxID(r)}
              width={280}
              onSelect={(key) => {
                const next = list.find((x) => boxID(x) === key)
                if (next) go('sandboxes', next.id, archived ? { attempt: next.attempt } : undefined)
              }}
              options={list.map((t) => ({
                label: sandboxLabel(t),
                value: boxID(t),
                hint: boxState(t),
              }))}
            />
          </div>
          <Section title="沙箱实例" tools={<small>{list.length} 个</small>} extra="app-queue">
            {list.map((t) => (
              <Link
                variant="block"
                className="app-queue-row"
                aria-current={r === t ? 'page' : undefined}
                key={boxID(t)}
                href={link('sandboxes', t.id, archived ? { attempt: t.attempt } : undefined)}
              >
                <div className="app-pair">
                  <span className="app-inline">
                    <ProjectMark project={t.project} size={17} />
                    <strong>{t.project}</strong>
                  </span>
                  <Dot tone={t.status === 'failed' ? 'error' : isExecuting(t) ? 'active' : 'quiet'}>
                    {boxState(t)}
                  </Dot>
                </div>
                <span className="app-queue-summary">{t.title}</span>
                <small className="mono">{boxID(t)}</small>
              </Link>
            ))}
          </Section>
          <div className="app-flow">
            <Section
              title={
                <span className="app-inline">
                  <Icon name="Box" size={17} />
                  {boxID(r)}
                </span>
              }
              tools={<Jump to={link('run', r.id)}>查看任务</Jump>}
            >
              <div className="app-box-meta">
                <div>
                  <small>分支</small>
                  <span className="app-inline">
                    <Icon name="GitBranch" size={14} />
                    {r.branch}
                  </span>
                </div>
                <div>
                  <small>隔离方式</small>
                  <span>独立 MicroVM</span>
                </div>
                <div>
                  <small>写入权限</small>
                  <span>{r.readOnly ? '只读' : '仅沙箱'}</span>
                </div>
              </div>
              <div className="app-resources">
                {[
                  ['CPU', cpu + '% · 2 vCPU', cpu],
                  ['内存', memory + ' / ' + r.memory + ' GB', (memory * 100) / r.memory],
                ].map(([key, val, ratio], i) => (
                  <div key={key}>
                    <div className="app-pair">
                      <small>
                        {key}
                        {failed || prior ? ' 峰值' : ''}
                      </small>
                      <strong>{(failed || prior) && !i ? '87% · 2 vCPU' : val}</strong>
                    </div>
                    <div className={i && (failed || prior) ? 'app-limit' : undefined}>
                      <Progress
                        label={String(key) + (failed || prior ? ' 峰值' : ' 使用率')}
                        value={(failed || prior) && !i ? 87 : Number(ratio)}
                        showText={false}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Section>
            {r.checkpoint ? (
              <Section
                title={failed ? '从快照恢复' : prior ? '故障记录' : '恢复记录'}
                tools={<Dot tone={failed ? 'error' : 'quiet'}>{failed ? '内存超限' : '原实例已释放'}</Dot>}
              >
                <div className="app-recovery">
                  <p>
                    第 7 个测试触发内存上限。前 6 项结果已保存，
                    {failed ? '恢复时将直接从第 7 项继续。' : '已从第 7 项恢复。'}
                  </p>
                  {r.releasedAt && (
                    <p>
                      内存超限 {time(r.updated, true)} · 释放 {time(r.releasedAt, true)}
                    </p>
                  )}
                  {restored && (
                    <p>
                      本实例从 {time(r.created, true)} 开始，已执行 {elapsed(r.seconds)}。
                    </p>
                  )}
                  <Code
                    title={'原实例 · sbx_' + r.id.slice(-6) + '-1'}
                    text={
                      '$ pnpm test:visual checkout\n✓  6 checks passed · ' +
                      r.checkpoint +
                      '\n✗  7 / checkout.mobile.spec.ts\n   Process killed · OOM · exit 137'
                    }
                  />
                  <div className="app-pair">
                    <span className="app-inline">
                      <Icon name="Cpu" size={16} />4 GB <Icon name="ArrowRight" size={14} /> 8 GB
                    </span>
                    {restored ? (
                      <Jump to={link('sandboxes', r.id, { attempt: 1 })}>原实例</Jump>
                    ) : prior ? (
                      <Jump to={link('sandboxes', r.id)}>新实例</Jump>
                    ) : (
                      <small>{r.checkpoint}</small>
                    )}
                  </div>
                </div>
                {failed && (
                  <div className="app-bottom app-between">
                    <span>恢复会分配新的沙箱实例</span>
                    <Button
                      variant="primary"
                      className="btn"
                      disabled={!write}
                      onClick={() =>
                        confirm({
                          title: '从检查点恢复测试',
                          body: (
                            <div className="app-flow">
                              <p>
                                将使用快照 {r.checkpoint} 创建一个 8 GB 沙箱，在原分支 {r.branch}{' '}
                                的副本中继续第 7 项测试。原失败日志会保留。
                              </p>
                              <Notice>新增内存会增加资源用量。当前仅模拟恢复。</Notice>
                            </div>
                          ),
                          action: '确认恢复',
                          onAccept: () =>
                            commit(
                              (d) => evolve(d, r.id, 'retry'),
                              '已恢复，正在运行第 7 项测试',
                              () => go('sandboxes', r.id),
                            ),
                        })
                      }
                    >
                      <Icon name="RefreshCw" size={15} />以 8 GB 恢复
                    </Button>
                  </div>
                )}
              </Section>
            ) : (
              <Section
                title={
                  <span className="app-inline">
                    <Icon name="SquareTerminal" size={17} />
                    实例日志
                  </span>
                }
              >
                <div className="app-recovery">
                  <Code
                    title={boxID(r)}
                    text={r.logs
                      .map((l) => time(l.time) + '  ' + l.title + '\n          ' + l.text)
                      .join('\n')}
                  />
                </div>
              </Section>
            )}
          </div>
        </div>
      )}
    </>
  )
}
export function Usage() {
  const { scope, params, update, db } = useWorkspace()
  const range = countAt(params.get('range')),
    byAgent = params.get('group') === 'agent'
  const stats = report(scope, range, false)
  const step = [12, 4, 2][range]
  const series = seriesFor(scope, range, false, 3, step)
  const top = Math.max(...series)
  const [inspection, inspect] = useState<{ range: number; index: number }>()
  const active = inspection?.range === range ? inspection.index : undefined
  const current = active ?? series.length - 1
  const endAt = (i: number) => timeAt(db.anchor, range, (i + 1) / series.length, true)
  const hours = [1, 2, 4][range]
  const readAt = (i: number) => '截至 ' + endAt(i) + '，前 ' + hours + ' 小时 ' + fmt(series[i]) + ' Tokens'
  const scale =
    [
      1000, 2000, 5000, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 60000, 80000, 100000, 120000, 150000,
      200000, 250000, 300000, 400000, 500000, 600000, 800000, 1e6, 2e6, 5e6,
    ].find((n) => n * 4 >= top) || top / 4
  const parts = (
    byAgent
      ? agents.map((a, i) => ({
          label: a.name,
          n: sum(stats.rows.map((r) => r.byAgent[i])),
          runs: sum(stats.rows.map((r) => r.parts[i])),
          i,
        }))
      : stats.rows.map((r) => ({
          label: r.project,
          n: r.spend,
          runs: r.total,
          i: projects.indexOf(r.project),
        }))
  ).sort((a, b) => b.n - a.n)
  return (
    <>
      <PageHead title="用量" tools={<RangePicker range={range} change={(range) => update({ range })} />} />
      <section className="surface app-usage">
        <div className="app-usage-top">
          <Statistic label="Token 用量" value={stats.spend} />
          <Statistic label="已结算运行" value={stats.total} />
          <Statistic
            label="平均每次运行"
            value={stats.total ? Math.round(stats.spend / stats.total) : null}
            suffix="Tokens"
          />
        </div>
        <div className="app-bar-heading">
          <span>
            <Icon name="ChartNoAxesCombined" size={15} />
            {active === undefined ? '每 ' + hours + ' 小时统计一次' : '截至 ' + endAt(current)}
          </span>
          <span>{active === undefined ? '峰值 ' + fmt(top) : fmt(series[current]) + ' Tokens'}</span>
        </div>
        <div className="app-volume">
          <ChartCursor
            className="app-bars"
            label={'Token 消耗趋势，最高 ' + fmt(top) + '，使用方向键查看各时段'}
            index={current}
            count={series.length}
            scale="band"
            valueText={readAt(current)}
            style={{ gap: 'clamp(0px, calc(100% / ' + series.length + ' - 2px), 2px)' }}
            onInspect={(index) => inspect(index === null ? undefined : { range, index })}
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} style={{ bottom: i * 25 + '%' }}>
                {i ? fmt((scale * i) / 1000) + 'k' : '0'}
              </span>
            ))}
            {series.map((n, i) => (
              <div
                key={i}
                className={n === top ? 'peak' : ''}
                data-active={active === i || undefined}
                title={endAt(i) + ' · ' + fmt(n) + ' Tokens'}
              >
                <i style={{ height: (n * 100) / (scale * 4) + '%' }} />
              </div>
            ))}
          </ChartCursor>
          <div className="app-ticks">
            {Array.from({ length: range === 1 ? 8 : 7 }, (_, i) => (
              <span key={i} style={{ left: (100 * i) / (range === 1 ? 7 : 6) + '%' }}>
                {!range && i === 0 ? '昨日 ' : ''}
                {timeAt(db.anchor, range, i / (range === 1 ? 7 : 6))}
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="recent">
        <div className="section-title">
          <h2>用量明细</h2>
          <FilterGroup
            label="用量维度"
            small
            selected={byAgent ? 'agent' : 'project'}
            choices={[
              ['project', '按项目'],
              ['agent', '按智能体'],
            ]}
            onSelect={(v) => update({ group: v })}
          />
        </div>
        <DataTable
          responsive
          className="app-usage-list"
          caption={'用量明细 · ' + (byAgent ? '按智能体' : '按项目')}
          hideCaption
          rows={parts}
          rowKey={(row) => row.label}
          columns={[
            {
              key: 'object',
              label: byAgent ? '智能体' : '项目',
              rowHeader: true,
              cell: ({ label, i }) => {
                const symbol = agentIcons[i]
                return (
                  <strong className="app-inline">
                    {byAgent ? (
                      <Icon name={symbol} size={18} />
                    ) : (
                      <ProjectMark project={projects[i]} size={20} />
                    )}
                    {label}
                  </strong>
                )
              },
            },
            {
              key: 'portion',
              label: 'Token 占比',
              cell: ({ label, n }) => {
                const portion = stats.spend ? (100 * n) / stats.spend : 0
                return (
                  <div className="app-share">
                    <Progress label={label + ' Token 占比'} value={portion} showText={false} />
                    {portion.toFixed(1)}%
                  </div>
                )
              },
            },
            {
              key: 'tokens',
              label: 'Token 用量',
              align: 'end',
              cell: ({ n }) => <span title={amount(n, false)}>{fmt(n)}</span>,
            },
            { key: 'runs', label: '运行次数', align: 'end', cell: ({ runs }) => fmt(runs) },
            {
              key: 'average',
              label: '平均用量',
              align: 'end',
              cell: ({ n, runs }) => (runs ? fmt(Math.round(n / runs)) : '—'),
            },
          ]}
        />
        <p className="app-footnote">
          统计包含已归档运行，截至 {stamp(db.anchor)}。未结算的演示任务不会计入用量。
        </p>
      </section>
    </>
  )
}
