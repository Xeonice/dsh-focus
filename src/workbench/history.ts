import { projects, type Scope } from './data'

// Each column is a model (admin) or its corresponding agent (workbench).
// These are historical totals. Current routing changes never rewrite past observations.
const samples = [
  {
    requests: [5148, 1876, 153, 0],
    failures: 3,
    latency: 735,
    cents: 7385,
    runs: [655, 205, 129, 0],
    failed: 8,
    seconds: 146,
    tokens: 2048600,
  },
  {
    requests: [1035, 4006, 608, 0],
    failures: 3,
    latency: 815,
    cents: 4950,
    runs: [214, 222, 296, 46],
    failed: 8,
    seconds: 150,
    tokens: 1428500,
  },
  {
    requests: [0, 646, 3157, 0],
    failures: 6,
    latency: 1178,
    cents: 2864,
    runs: [95, 86, 343, 0],
    failed: 18,
    seconds: 195,
    tokens: 997500,
  },
  {
    requests: [0, 135, 297, 1581],
    failures: 1,
    latency: 664,
    cents: 1185,
    runs: [38, 27, 54, 158],
    failed: 2,
    seconds: 116,
    tokens: 345400,
  },
]
export const sum = (values: number[]) => values.reduce((n, v) => n + v, 0)
const scale = [1, 6.23, 26.17]
export function historyFor(scope: Scope, range: number, admin: boolean) {
  const rows = projects
    .map((project, i) => {
      const item = samples[i]
      const parts = (admin ? item.requests : item.runs).map((n) => Math.round(n * scale[range]))
      const total = sum(parts)
      const errors = Math.round((admin ? item.failures : item.failed) * scale[range] * (1 + range * 0.12))
      const duration = admin ? item.latency + range * 2 : item.seconds - range * 8
      const spend = Math.round((admin ? item.cents : item.tokens) * scale[range])
      return { project, parts, errors, total, spend, duration, i }
    })
    .filter((row) => scope === 'all' || scope === row.project)
  const total = sum(rows.map((row) => row.total))
  const spend = sum(rows.map((row) => row.spend))
  const duration = Math.round(sum(rows.map((row) => row.total * row.duration)) / total)
  const rate = 100 - (100 * sum(rows.map((row) => row.errors))) / total
  const parts = samples[0].runs.map((_, j) => sum(rows.map((row) => row.parts[j])))
  return { rows, total, spend, duration, rate, parts }
}

export function distribute(total: number, ratios: number[]) {
  const weight = sum(ratios)
  let accumulated = 0
  return ratios.map((ratio) => {
    const previous = Math.round(accumulated)
    accumulated += (ratio * total) / weight
    return Math.round(accumulated) - previous
  })
}
export function amount(value: number, admin: boolean) {
  return admin
    ? '$' + (value / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : value >= 1e6
      ? (value / 1e6).toFixed(2) + 'M'
      : Math.round(value / 1000) + 'K'
}
