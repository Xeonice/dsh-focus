import rows from './deployments.json'

export type HistoryRow = Readonly<(typeof rows)[number]>
export type Request = { query: string; page: number; order?: 'ascending' | 'descending' }
let failed = false
// Deterministic simulated service. The request event is observation only.
export async function fetchHistory(params: Request): Promise<{ rows: HistoryRow[]; total: number }> {
  const { query, page, order } = params
  window.dispatchEvent(new CustomEvent('fixture:request', { detail: { ...params } }))
  const text = query.trim().toLowerCase()
  await new Promise((done) => setTimeout(done, text === 'arc' ? 650 : 145))
  if (text === 'retry' && !failed) {
    failed = true
    throw new Error('服务暂时不可用')
  }
  const filtered = rows.filter((row) => [row.id, row.project].some((x) => x.toLowerCase().includes(text)))
  if (order) filtered.sort((a, b) => (a.duration - b.duration) * (order === 'ascending' ? 1 : -1))
  return { rows: filtered.slice((page - 1) * 4, page * 4), total: filtered.length }
}
