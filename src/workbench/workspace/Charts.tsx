import { useId, type CSSProperties } from 'react'
import { elapsed, taskLabel } from '../data'
import type { Run } from '../product/domain'
import { time } from '../product/common'
export function Wave({ values, flat = false }: { values: number[]; flat?: boolean }) {
  const key = useId()
  const data = values.map((y, i) => ({ y, i })).filter((p) => Number.isFinite(p.y))
  if (data.length < 2) return null
  const min = Math.min(...data.map((p) => p.y)),
    span = Math.max(1, Math.max(...data.map((p) => p.y)) - min)
  const xy = data.map(({ y, i }) => [(i * 492) / (values.length - 1) + 4, 70 - (62 * (y - min)) / span])
  const line = xy.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2)).join(' ')
  return (
    <svg className="ws-wave" preserveAspectRatio="none" viewBox="0 0 500 86" aria-hidden="true">
      <defs>
        <linearGradient id={key} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity=".02" />
        </linearGradient>
      </defs>
      <path
        d="M0 20H500 M0 48H500 M0 76H500"
        stroke="currentColor"
        strokeDasharray="3 3"
        opacity=".14"
        fill="none"
      />
      {!flat && <path d={line + ' V86 H' + xy[0][0] + ' Z'} fill={'url(#' + key + ')'} />}
      <path
        d={line}
        fill="none"
        strokeWidth="1.8"
        stroke="currentColor"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r="3.2" fill="currentColor" />
    </svg>
  )
}
export function Ring({ value, label }: { value: number; label: string }) {
  return (
    <div className="ws-ring" aria-label={label}>
      <svg aria-hidden="true" viewBox="0 0 100 100" fill="none">
        <circle stroke="currentColor" opacity=".16" cx="50" cy="50" r="41" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r="41"
          pathLength="100"
          stroke="currentColor"
          strokeWidth="10"
          transform="rotate(-90 50 50)"
          strokeDasharray={value + ' 100'}
        />
      </svg>
      <b>{label}</b>
    </div>
  )
}
// Proportional durations, derived from log timestamps. No sampled CPU values
// or progress percentages are inferred from the number of completed stages.
export function Phases({ r, compact = false }: { r: Run; compact?: boolean }) {
  const entries = r.logs
  if (entries.length < 2 || r.updated - r.created < 1000) {
    return (
      <div className="ws-phase-empty">
        <strong>{entries.at(-1)?.title || '尚无记录'}</strong>
        <small>
          {time(r.updated)} · {taskLabel(r)}
        </small>
      </div>
    )
  }
  const d = entries.slice(0, -1).map((l, i) => ({
    start: l.time,
    end: entries[i + 1].time,
    name: entries[i + 1].title === '从检查点恢复' ? '等待恢复' : l.title,
  }))
  const duration = Math.max(1, r.updated - r.created)
  const phases = d.filter((item) => item.end > item.start)
  return (
    <div className={'ws-phases' + (compact ? ' ws-phase-sm' : '')}>
      <div className="ws-tickline">
        {[0, 0.25, 0.5, 0.75, 1].map((n) => (
          <span key={n}>{time(r.created + n * duration)}</span>
        ))}
      </div>
      <div className="ws-strata">
        {phases.map((t, i) => (
          <span
            key={i}
            title={t.name + ' · ' + elapsed(Math.round((t.end - t.start) / 1000))}
            style={
              {
                '--s': ((t.start - r.created) * 100) / duration + '%',
                '--w': ((t.end - t.start) * 100) / duration + '%',
              } as CSSProperties
            }
          />
        ))}
      </div>
      {!compact && (
        <div className="ws-phase-legend">
          {phases.slice(-5).map((t, i) => (
            <span key={i}>
              <i data-color={(phases.length - Math.min(5, phases.length) + i) % 4} />
              {t.name} <b>{elapsed(Math.round((t.end - t.start) / 1000))}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
