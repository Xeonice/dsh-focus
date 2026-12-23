'use client'
import { useEffect, useState } from 'react'
import {
  Button,
  EmptyState,
  Queue,
  SplitView,
  Status,
  Theme,
  statusText,
  type RunStatus,
  type StatusTone,
} from '@douglas-agent/kijun'
import '@douglas-agent/kijun/kijun.css'
import './task-inbox.css'

export type InboxRow = {
  id: string
  title: string
  project: string
  status: RunStatus
  summary: string
}

export type TaskInboxProps = {
  scopeKey: string
  rows: readonly InboxRow[]
  mode: 'light' | 'dark'
  onInspect: (id: string) => void
  onBack: () => void
}

// A change of project or identity invalidates the previous selection, even if IDs repeat.
export function TaskInbox({ scopeKey, ...props }: TaskInboxProps) {
  return <Inbox key={scopeKey} {...props} />
}

function Inbox({ rows, mode, onInspect, onBack }: Omit<TaskInboxProps, 'scopeKey'>) {
  const [selected, choose] = useState('')
  useEffect(() => {
    if (selected && !rows.some((row) => row.id === selected)) choose('')
  }, [rows, selected])
  const current = rows.find((row) => row.id === selected) ?? rows[0]
  const queue = rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.project,
    status: statusText[row.status],
    tone: tone(row.status),
  }))
  return (
    <Theme mode={mode} className="inbox">
      {current ? (
        <SplitView
          label="任务详情"
          queue={<Queue label="任务队列" value={current.id} items={queue} onChange={choose} />}
        >
          <h2>{current.title}</h2>
          <Status status={current.status} />
          <p>{current.summary}</p>
          <Button className="inbox-action" variant="primary" onClick={() => onInspect(current.id)}>
            {current.status === 'waiting_approval' ? '审查请求' : '查看详情'}
          </Button>
        </SplitView>
      ) : (
        <EmptyState title="当前项目没有任务" action={<Button onClick={onBack}>选择项目</Button>}>
          请先选择其他项目。
        </EmptyState>
      )}
    </Theme>
  )
}

function tone(status: RunStatus): StatusTone {
  if (status === 'succeeded') return 'positive'
  if (status === 'budget_exceeded' || status === 'failed') return 'negative'
  if (status === 'running' || status === 'planning') return 'active'
  if (status === 'waiting_input' || status === 'waiting_approval') return 'waiting'
  return 'neutral'
}
