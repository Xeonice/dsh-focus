export const examples = {
  QueuePage: `import {useState} from 'react'
import { QueuePage } from '@douglas-agent/kijun'
export function Inbox(){
 const [query,search]=useState('')
 const [id,select]=useState('r1')
 const items=[{id:'r1',title:'编译',subtitle:'示例项目',status:'运行中'},{id:'r2',title:'检查',subtitle:'示例项目',status:'已完成'}].filter(item=>item.title.includes(query))
 const selected=items.find(item=>item.id===id)??items[0]
 return <QueuePage title="任务队列" panelLabel="任务详情" searchLabel="搜索任务" scopeKey="sample" items={items} query={query} onQueryChange={search} value={selected?.id} onChange={select} onClear={()=>search('')}><h2>{selected?.title}</h2></QueuePage>
}`,
  Dialog: `import { useState } from 'react'
import { Button, Dialog, TextArea } from '@douglas-agent/kijun'

// Mount one editor per request revision. A changed scope starts a fresh draft.
export function ReviewReason({ scope }: { scope: string }) {
  return <ReasonDraft key={scope} />
}

function ReasonDraft() {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const close = () => setOpen(false)
  return (
    <>
      <Button aria-haspopup="dialog" onClick={() => setOpen(true)}>填写审批原因</Button>
      <Dialog open={open} title="审批原因" onClose={close} dismissOnBackdrop={false}
        description="关闭后保留当前请求的草稿。"
        footer={<Button onClick={close}>返回</Button>}>
        <TextArea label="原因" value={reason} onChange={event => setReason(event.target.value)} />
      </Dialog>
    </>
  )
}`,
  Queue: `import { useId, useState } from 'react'
import { Queue, SplitView } from '@douglas-agent/kijun'

const rows = [
  { id: 'a', title: '报表甲', subtitle: '成员一 · T-01', meta: '15:00', status: '待审批' },
  { id: 'b', title: '报表乙', subtitle: '成员二 · T-02', meta: '16:00', status: '待审批' },
]

export function InspectQueue() {
  const [value, setValue] = useState(rows[0].id)
  const panel = useId()
  const selected = rows.find(row => row.id === value)
  return (
    <SplitView label="申请详情" panelId={panel}
      queue={<Queue label="待审申请与截止时间" statusPlacement="end" controls={panel} items={rows} value={value} onChange={setValue} />}>
      {selected && <span>{selected.title} · {selected.subtitle} · 审批截止 {selected.meta}</span>}
    </SplitView>
  )
}`,
  Button: `import { Button } from '@douglas-agent/kijun'

export function SaveAction({ saving, save }: { saving: boolean; save: () => void }) {
  return <Button variant="primary" loading={saving} disabled={saving} onClick={save}>保存</Button>
}`,
  Theme: `import { Theme, Button } from '@douglas-agent/kijun'
import '@douglas-agent/kijun/kijun.css'

export function ThemedApp({ mode, inspect }: { mode: 'light' | 'dark'; inspect: () => void }) {
  return <Theme mode={mode}><Button onClick={inspect}>查看详情</Button></Theme>
}`,
}
