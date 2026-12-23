export const examples = {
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
      <Button onClick={() => setOpen(true)}>填写审批原因</Button>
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
  { id: 'a', title: '校对名称', subtitle: '示例一', status: '待处理' },
  { id: 'b', title: '确认范围', subtitle: '示例二', status: '已完成' },
]

export function InspectQueue() {
  const [value, setValue] = useState(rows[0].id)
  const panel = useId()
  const selected = rows.find(row => row.id === value)
  return (
    <SplitView label="任务详情" panelId={panel}
      queue={<Queue label="任务" controls={panel} items={rows} value={value} onChange={setValue} />}>
      {selected?.title}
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
