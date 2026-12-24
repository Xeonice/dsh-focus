import { readFileSync } from 'node:fs'
import { local, requiredApprovalCases } from './browser/config.mjs'
import { checkApprovalConfig } from './project-rules.mjs'

const usage = 'kijun preflight approval --layout standalone|queue|shell [--config kijun.browser.mjs] [--json]'
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const evidence = {
  keyboard: '键盘切换对象，核对焦点与详情中的工单和版本。',
  scope: '切换身份、项目和环境再返回，隔离旧选择、草稿和迟到回执。',
  readOnly: '观察者不能批准或驳回，仍能读到原因和长证据末行。',
  selfApproval: '本人申请无法通过任一入口作决定。',
  draft: '取消不写入，仅同范围同版本恢复驳回理由。清空一次性确认词。',
  retry: '连续提交只产生一次尝试，首次明确失败后可恢复，批准后先待执行。',
  expiryOpen: '批准框打开时到期，原申请不可提交且没有写入。',
  expiryRetry: '失败后到期，重试前重验资格与期限，禁止新写入。',
  expiryPending: '处理中到期先查回执，已写入的晚到决定仅记录一次。',
  rejectExpiry: '驳回框打开时到期，没有新增决定或授权。',
  receiptReopen: '未知回执关闭再重开，核实前阻止重发和相反决定。只更新原单。',
  retryConfirmation: '不关弹窗，核实未写入后确认词为空，重试禁用。重新确认后仅写入一次。',
  rejectReceipt: '拒绝空白理由。有效驳回后核实详情、历史原因、一次决定和零授权。',
  focus: '取消回到入口，成功后聚焦有效结果，通知消失不抢焦点。',
  expiryFilteredApprove: '甲到期移出队列，批准框仍指向甲，禁止提交。关闭后核实乙和焦点。',
  expiryFilteredReject: '先留乙的草稿，再令甲到期移出队列。驳回框不换单，乙的草稿保持独立。',
  darkDrawerAndMenu: '深色窄屏打开导航与菜单，检查主题、名称、计数和权限变化。',
}
const auditAt = {
  receiptReopen: '重开后、核实前',
  retryConfirmation: '原弹窗核实未写入后、重新输入前',
  expiryFilteredApprove: '甲移出队列后、关闭批准框前',
  expiryFilteredReject: '甲移出队列后、关闭驳回框前',
  darkDrawerAndMenu: '宽度不超过 800px 的深色导航菜单展开时',
}

export function approvalPlan(layout) {
  const queue = layout !== 'standalone'
  const shell = layout === 'shell'
  const requiredScenarios = requiredApprovalCases({ queue, shell })
  return {
    version,
    profile: 'approval',
    layout,
    executed: false,
    requiresCheckStory: true,
    references: [
      'design/approvals',
      'kijun-dialog--receipt-recovery',
      ...(queue ? ['kijun-splitview--filtered-approval', 'kijun-splitview--read-only'] : []),
      ...(shell ? ['kijun-drawer--navigation'] : []),
    ],
    prepare: [
      '分别保存浏览选择、原申请确认快照、提交尝试和执行回执。禁止回退到当前首行。',
      '准备两条同名不同工单的申请、独立草稿、可控时钟和能区分请求、决定、授权次数的模拟服务。',
      '先写失败用例，再实现页面。每个业务故事由 checkStory 在详情或弹窗内核对原工单、版本和结果。',
    ],
    requiredScenarios,
    requiredAudits: requiredScenarios.filter((id) => Object.hasOwn(auditAt, id)),
    scenarios: requiredScenarios.map((id) => ({ id, expect: evidence[id], auditAt: auditAt[id] })),
  }
}

export function runPreflight(args, json) {
  const print = (obj, message) => console.log(json ? JSON.stringify(obj, null, 2) : message)
  if (args.length === 1 && args[0] === '--help')
    return print(
      { version, usage },
      usage + '\n不带配置只生成计划。--config 仅解析本地声明，不执行项目代码。',
    )
  const [profile, ...words] = args
  const opts = new Map()
  for (let i = 0; i < words.length; i += 2) {
    const key = words[i],
      value = words[i + 1]
    if (!['--layout', '--config'].includes(key) || opts.has(key) || !value || value.startsWith('-'))
      throw Error(usage)
    opts.set(key, value)
  }
  const layout = opts.get('--layout'),
    file = opts.get('--config')
  if (profile !== 'approval' || !['standalone', 'queue', 'shell'].includes(layout)) throw Error(usage)
  const plan = approvalPlan(layout)
  const title = 'Kijun ' + version + ' · 审批 · ' + layout + ' · ' + plan.requiredScenarios.length + ' 个场景'
  const notice = '未执行配置和浏览器。构建后仍需运行 kijun browser --engine all --record。'
  if (!file) {
    const steps = plan.scenarios.map(
      (s) => s.id + '  ' + s.expect + (s.auditAt ? '  audit · ' + s.auditAt : ''),
    )
    return print(
      { ...plan, mode: 'plan' },
      [title, ...plan.prepare, ...plan.references, ...steps, notice].join('\n'),
    )
  }
  if (!file.endsWith('.mjs')) throw Error('预检只接受项目内的 .mjs 配置文件')
  const issues = checkApprovalConfig(readFileSync(local(file), 'utf8'), plan)
  const results = issues.map((i) => file + (i.line ? ':' + i.line : '') + '  ' + i.path + '  ' + i.message)
  print(
    { ...plan, mode: 'static', file, issues, ok: issues.length === 0 },
    [title, '静态预检发现 ' + issues.length + ' 项声明问题', ...results, notice].join('\n'),
  )
  if (issues.length) process.exitCode = 1
}
