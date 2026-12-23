import { projects, routes, type Scope } from '../data'
import { distribute, historyFor, sum } from '../history'

export const days = [1, 7, 30]
const sampleCount = 288
const minutes = 5
const profiles = [0.92, 0.97, 0.84, 0.8, 0.89, 0.78, 0.93]
const shape = [
  7, 8, 6, 7, 11, 9, 14, 12, 16, 13, 16, 22, 15, 18, 12, 10, 14, 11, 8, 9, 7, 6, 8, 12, 11, 18, 17, 21, 29,
  19, 23, 20, 23, 16, 15, 9, 11, 13, 16, 19, 13, 15, 18, 22, 19, 23, 26, 21, 17, 18, 15, 17,
]
const base = [historyFor('all', 0, false).rows, historyFor('all', 0, true).rows]
const cache = new Map<number, ReturnType<typeof makeDay>>()
// A single, deterministic five-minute ledger underlies every range, series and breakdown.
function makeDay(admin: boolean, index: number, offset: number) {
  const row = base[Number(admin)][index]
  let seed = 101 + (admin ? 123 : 0) + index * 491 + offset * 5134
  function noise() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const scale = offset === 0 ? 1 : profiles[(offset - 1) % 7] * (0.86 + noise() * 0.27)
  const parts = row.parts.map((n) => Math.round(n * scale * (offset ? 0.85 + noise() * 0.31 : 1)))
  const total = sum(parts)
  const errors = Math.round(row.errors * scale * (offset ? 0.7 + noise() * 0.93 : 1))
  const duration = Math.round(row.duration * (offset ? 0.82 + noise() * 0.46 : 1))
  const spend = Math.round(row.spend * scale * (offset ? 0.87 + noise() * 0.31 : 1))
  const byAgent = distribute(
    spend,
    parts.map((n, i) => n * [1.31, 0.89, 0.61, 0.42][i]),
  )
  const wave = Array.from({ length: sampleCount }, (_, k) => {
    const phase = (k / 288) * (shape.length - 1)
    const a = Math.floor(phase)
    const s = shape[a] + (phase - a) * (shape[a + 1] - shape[a])
    return Math.max(
      1,
      s + Math.sin(phase * 0.3 + index + offset) * 3 + (noise() - 0.5) * 11 + (noise() - 0.5) * 6,
    )
  })
  const volume = distribute(total, wave)
  const cost = distribute(
    spend,
    volume.map((v) => v * (0.62 + noise() * 0.8)),
  )
  const fails = distribute(errors, volume)
  const times = distribute(
    total * duration,
    volume.map((v, k) => v * (0.69 + wave[k] * 0.02 + noise() * 0.35)),
  )
  return { total, errors, spend, ms: total * duration, parts, byAgent, volume, cost, fails, times }
}
function daily(index: number, offset: number, admin: boolean) {
  const key = offset * 10 + index + (admin ? 5 : 0)
  if (!cache.has(key)) cache.set(key, makeDay(admin, index, offset))
  return cache.get(key)!
}
function history(scope: Scope, range: number, admin: boolean, prior = false) {
  return projects
    .map((project, i) => ({ project, i }))
    .filter(({ project }) => scope === 'all' || project === scope)
    .map(({ project, i }) => ({
      project,
      records: Array.from({ length: days[range] }, (_, n) =>
        daily(i, days[range] * (prior ? 2 : 1) - 1 - n, admin),
      ),
    }))
}
export function report(scope: Scope, range: number, admin: boolean, prior = false) {
  const groups = history(scope, range, admin, prior)
  const rows = groups.map(({ project, records }) => ({
    project,
    total: sum(records.map((r) => r.total)),
    errors: sum(records.map((r) => r.errors)),
    spend: sum(records.map((r) => r.spend)),
    time: sum(records.map((r) => r.ms)),
    parts: projects.map((_, i) => sum(records.map((r) => r.parts[i]))),
    byAgent: projects.map((_, i) => sum(records.map((r) => r.byAgent[i]))),
  }))
  const total = sum(rows.map((r) => r.total)),
    errors = sum(rows.map((r) => r.errors)),
    spend = sum(rows.map((r) => r.spend))
  const rate = 100 * (1 - errors / total),
    duration = sum(rows.map((r) => r.time)) / total
  return { total, errors, spend, rate, duration, rows, values: [total, rate, duration, spend] }
}
export function groupSizeFor(range: number, metric: number, factor: number) {
  return metric === 1 || metric === 2 ? [12, 36, 144][range] : [1, 6, 24][range] * factor
}
export function seriesFor(scope: Scope, range: number, admin: boolean, metric: number, factor: number) {
  const group = groupSizeFor(range, metric, factor)
  const length = (sampleCount * days[range]) / group
  const values = Array<number>(length).fill(0),
    weights = values.slice()
  for (const { records } of history(scope, range, admin)) {
    records.forEach((r, n) =>
      r.volume.forEach((count, i) => {
        const pos = Math.floor((n * sampleCount + i) / group)
        weights[pos] += count
        values[pos] += [count, r.fails[i], r.times[i], r.cost[i]][metric]
      }),
    )
  }
  return values.map((v, i) =>
    metric === 0
      ? v
      : metric === 3
        ? v / (admin ? 100 : 1)
        : !weights[i]
          ? NaN
          : metric === 1
            ? 100 * (1 - v / weights[i])
            : v / weights[i],
  )
}
export function intervalText(range: number, metric: number, factor: number) {
  const m = minutes * groupSizeFor(range, metric, factor)
  return m % 60 === 0 ? m / 60 + ' 小时' : m + ' 分钟'
}
export function timeAt(anchor: number, range: number, ratio: number, full = false) {
  const stamp = new Date(anchor - Math.round(days[range] * 1440 * (1 - ratio)) * 60000)
  const date = stamp.getMonth() + 1 + '月' + stamp.getDate() + '日'
  const clock = String(stamp.getHours()).padStart(2, '0') + ':' + String(stamp.getMinutes()).padStart(2, '0')
  return full ? date + ' ' + clock : range ? date : clock
}

// All home views, latency monitors and detail views read this same frozen observation.
// A missing observation is distinct from a successful zero-millisecond response.
export function observation(r: (typeof routes)[number], minutesAgo: number) {
  if (!r.latency || (r.id === 'docs-writer' && minutesAgo > r.age)) return NaN
  if (!minutesAgo) return r.latency
  const i = 60 - minutesAgo
  const phase = (r.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 19) * 0.31
  const variation =
    Math.sin(i * 0.54 + phase) * 0.074 +
    Math.sin(i * 2.1 + phase) * 0.041 +
    Math.sin(i * 0.22 - phase) * 0.067
  if (r.id === 'auth-eval' && r.agent === 2 && r.status === 'degraded') {
    if (i === 41) return 1926
    if (i < 41) return Math.round(1180 + 8 * Math.max(0, i) + variation * 2100)
  }
  return Math.round(r.latency * (1 + variation))
}

// Live configuration is mutable. The last hour of observations predates all
// changes made during a demo and stays bound to the sampled project and model.
export function routeSnapshot(config: { id: string; project: string }, anchor: number) {
  const r = routes.find((row) => row.id === config.id && row.project === config.project)
  if (!r?.latency) return { line: [], observed: r, last: 0 }

  const start = r.id === 'docs-writer' ? Math.max(0, 60 - r.age) : 0
  const line = Array.from({ length: 61 }, (_, i) => ({
    time: anchor - (60 - i) * 60_000,
    x: i,
    y: observation(r, 60 - i),
    start,
  }))
  return { line, observed: r, last: r.latency }
}
