// Shared between the two documentation hosts and the installed CLI.
export const categories = ['交互与行为', '视觉与布局', '无障碍', '组件或规范缺口', '文档或检索错误'] as const
export const fields = {
  steps: '复现步骤或使用场景',
  actual: '实际结果',
  expected: '预期结果',
  impact: '影响范围',
}
export const fieldKeys = Object.keys(fields) as (keyof typeof fields)[]
export const themes = ['light', 'dark', 'both'] as const
export const maxLength = 600
export function template(version: string, reference: string, theme: (typeof themes)[number] = 'both') {
  return {
    schema: 'dsh-focus.feedback/1',
    version,
    reference,
    theme,
    category: categories[0] as (typeof categories)[number],
    steps: '',
    actual: '',
    expected: '',
    impact: '',
  }
}
export type Feedback = ReturnType<typeof template>
const privateText =
  /(?:\b(?:https?|file|ssh):\/\/|\/(?:Users|home|private|var)\/|[A-Z]:\\|[\w.+-]+@[\w-]+\.[a-z]{2,}|\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b|(?:gh[pousr]_|github_pat_|ctx7sk-|sk-[A-Za-z0-9])[\w-]+|-----BEGIN |Bearer\s+\S+|(?:password|secret|api[_-]?key|token|密码|密钥)\s*[:=：]\s*\S+|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069])/iu

export class FeedbackInputError extends Error {
  readonly field: keyof typeof fields
  constructor(field: keyof typeof fields, message: string) {
    super(message)
    this.field = field
  }
}

export function validateFeedback(input: unknown): Feedback {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('请提供反馈 JSON 对象。')
  const keys = Object.keys(template('', ''))
  if (Object.keys(input).length !== keys.length || keys.some((k) => !Object.hasOwn(input, k)))
    throw Error('反馈字段与模板不一致，请勿附带日志或额外数据。')
  const report = { ...input } as Feedback
  if (
    report.schema !== 'dsh-focus.feedback/1' ||
    typeof report.version !== 'string' ||
    !/^\d+\.\d+\.\d+$/.test(report.version)
  )
    throw Error('反馈格式或组件版本无效。')
  if (
    typeof report.reference !== 'string' ||
    !/^[\p{L}\d_-]+(?:\/[\p{L}\d_-]+)*$/u.test(report.reference) ||
    report.reference.length > 160
  )
    throw Error('请使用 Story ID 或规范路径。')
  if (!categories.includes(report.category) || !themes.includes(report.theme))
    throw Error('请选择反馈类型和主题。')
  for (const k of fieldKeys) {
    if (typeof report[k] !== 'string' || !report[k].trim() || report[k].length > maxLength)
      throw new FeedbackInputError(k, '请填写「' + fields[k] + '」，每项不超过 ' + maxLength + ' 个字符。')
    if (privateText.test(report[k]))
      throw new FeedbackInputError(k, '「' + fields[k] + '」可能包含敏感信息，请移除链接、地址、凭据等内容。')
    report[k] = report[k].trim()
  }
  return report
}
