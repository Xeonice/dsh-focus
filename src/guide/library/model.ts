import manifest from '../../../component-manifest.json'

export const { coverage } = manifest
const ref = new Map(coverage.rows.map((row) => [row.focus, row]))
export const groupNames = [...new Set(coverage.rows.map((r) => r.category)), 'Focus 专用', '高级组合']
export const records = manifest.components
  .filter((c) => c.kind === 'react' || c.category === '高级组合')
  .map((item) => {
    const ant = ref.get(item.name)
    const group = ant?.category ?? (item.kind === 'react' ? 'Focus 专用' : '高级组合')
    const state = ant?.status ?? (item.kind === 'react' ? 'focus' : 'pattern')
    return { ...item, group, state, reference: ant, order: ant ? coverage.rows.indexOf(ant) : 100 }
  })
  .sort((a, b) => a.order - b.order)

export type RecordEntry = (typeof records)[number]
export const labels: Record<string, string> = {
  existing: '已有组件',
  new: '新增组件',
  migration: '列表迁移',
  focus: 'Focus 专用',
  pattern: '高级组合',
  types: '类型工具',
}
export const isMatch = (item: RecordEntry, query: string) => {
  const words = [
    item.name,
    item.title,
    item.ant,
    item.reference?.title,
    item.group,
    item.purpose,
    item.guidance,
    ...(item.aliases ?? []),
    ...item.tokens,
  ]
    .join(' ')
    .toLowerCase()
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((term) => words.includes(term))
}
export const modeFor = (name: string) => records.find((i) => i.name === name)
export const toEntry = (item: RecordEntry) =>
  '#/' + (item.kind === 'react' ? 'components' : 'patterns') + '/' + item.name
