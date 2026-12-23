import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Icon, Link, Button, IconButton, TextArea, Tooltip, type IconButtonProps } from '@douglas-agent/kijun'
import { tokens, useGuide } from '../data'
import { bookRoot, bookPath } from '../reference'

export function ExampleAction({ hint, ...props }: IconButtonProps & { hint?: string }) {
  return (
    <Tooltip label={props.label} content={hint ?? props.label}>
      {(id) => <IconButton size="sm" aria-describedby={id} title="" {...props} />}
    </Tooltip>
  )
}

export function DebugLink({ route }: { route: string }) {
  const { mode, url } = useGuide()
  const root = bookRoot()
  const href = url ? url(route, mode, true) : root && root + bookPath(route, mode, true)
  if (!href) return null
  return (
    <Tooltip label="独立调试" content="独立调试">
      {(id) => (
        <Link
          variant="inline"
          className="rf-debug"
          aria-describedby={id}
          href={href}
          target={url ? '_top' : undefined}
          aria-label="独立调试"
        >
          <Icon name="ExternalLink" size={16} />
        </Link>
      )}
    </Tooltip>
  )
}

export function jumpTo(to: string) {
  const target = document.getElementById(to)
  if (!target) return
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start' })
}

export function Jump({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      variant="inline"
      href={'#' + to}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        event.preventDefault()
        jumpTo(to)
      }}
    >
      {children}
    </Link>
  )
}

export function CopyAction({
  value,
  label = '复制代码',
  icon,
}: {
  value: string | (() => string)
  label?: string
  icon?: ReactNode
}) {
  const [text, setText] = useState(label)
  const [fallback, setFallback] = useState<string | null>(null)
  const copyButton = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (fallback !== null) field.current?.select()
  }, [fallback])
  function closeFallback() {
    setFallback(null)
    setText(label)
    copyButton.current?.focus()
  }
  const timer = useRef<number | undefined>(undefined)
  useLayoutEffect(() => () => window.clearTimeout(timer.current), [])
  async function copy() {
    const snippet = typeof value === 'function' ? value() : value
    try {
      await navigator.clipboard.writeText(snippet)
      setFallback(null)
      setText('已复制')
    } catch {
      setText('请手动复制')
      setFallback(snippet)
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setText(label), 1800)
  }
  const done = text === '已复制'
  const control = { ref: copyButton, onClick: copy, className: 'ds-copy' }
  return (
    <>
      {icon ? (
        <>
          <ExampleAction {...control} label={label} hint={text}>
            {done ? <Icon name="Check" size={16} /> : icon}
          </ExampleAction>
          <span className="ah-sr" aria-live="polite">
            {text !== label && label + '，' + text}
          </span>
        </>
      ) : (
        <Button variant="quiet" size="sm" {...control} title={typeof value === 'string' ? value : undefined}>
          {done ? <Icon name="Check" size={15} /> : <Icon name="Copy" size={15} />}
          <span aria-live="polite">{text}</span>
        </Button>
      )}
      {fallback !== null && (
        <div
          className="ds-manual-copy"
          onBlur={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setFallback(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeFallback()
          }}
        >
          <TextArea label="手动复制" readOnly value={fallback} ref={field} />
          <Button variant="quiet" size="sm" className="ds-copy" onClick={closeFallback}>
            收起
          </Button>
        </div>
      )}
    </>
  )
}

export function TokenRows({ names }: { names: string[] }) {
  return (
    <div className="ds-token-list">
      {names.map((key) => {
        const entry = tokens.get(key)
        if (!entry) return null
        return (
          <div key={key} className="ds-token-row">
            <code>{key}</code>
            <span>{entry.description}</span>
            <div>
              {[...new Set([entry.light, entry.dark])].map((value, i) => (
                <span key={i} title={entry.light === entry.dark ? '两种主题相同' : i === 0 ? '浅色' : '深色'}>
                  {/^#[0-9a-f]+$/i.test(value) && <i style={{ background: value }} />}
                  {value}
                </span>
              ))}
            </div>
            <CopyAction label="复制" value={'var(' + key + ')'} />
          </div>
        )
      })}
    </div>
  )
}

export const related: Record<string, string[]> = {
  Button: ['IconButton', 'Dialog'],
  IconButton: ['Button', 'Switch'],
  Checkbox: ['Switch', 'DataTable'],
  Switch: ['Checkbox', 'Notice'],
  Field: ['SelectField', 'Checkbox'],
  SelectField: ['Field', 'SegmentedControl'],
  Queue: ['SplitView', 'Status'],
  SplitView: ['Queue', 'EmptyState'],
  Tabs: ['SegmentedControl', 'CodeDiff'],
  SegmentedControl: ['Tabs', 'SelectField'],
  DataTable: ['Queue', 'EmptyState'],
  Status: ['Notice', 'Queue'],
  Dialog: ['Button', 'Field'],
  Notice: ['Status', 'Button'],
  EmptyState: ['Notice', 'Skeleton'],
  Skeleton: ['EmptyState', 'DataTable'],
  CodeDiff: ['DataTable', 'Tabs'],
  KijunMark: ['Theme', 'IconButton'],
  Theme: ['KijunMark', 'Button'],
}
export const events: Record<string, string> = {
  Button: '点击、Enter 或空格触发 onClick。加载或禁用期间不会调用业务处理函数。',
  IconButton: '点击图标触发 onClick。双态按钮需要在处理函数中同步 aria-pressed。',
  Switch: 'onChange 读取 event.currentTarget.checked。写入失败时恢复旧值并说明原因。',
  Checkbox: 'onChange 提供最新的勾选值。批量操作的选中范围由上层数据决定。',
  Field: 'onChange 随输入触发。受控输入应同步写回 value，中文输入法组词结束后执行校验。',
  SelectField: 'onChange 使用 event.currentTarget.value 读取选项的稳定标识。',
  Dialog:
    '蒙层点击、关闭按钮和 Esc 会请求 onClose，调用方将 open 设为 false。dismissOnBackdrop={false} 只关闭蒙层入口。提交中用 busy 暂停退出。',
  Drawer:
    '默认可点击蒙层关闭，焦点返回入口。草稿暂时不能丢弃时可设置 dismissOnBackdrop={false}，再在 onChange 中确认是否离开。提交中用 busy 暂停退出，同步禁用自定义页脚。',
  DataTable: '点击可排序列触发 onSort。调用方负责更新 sort 并按同一方向重新排序 rows。',
  SegmentedControl: 'onChange 返回选项的 value。应用同步图形、摘要和时间范围。',
  Tabs: '点击或使用方向键切换时，onChange 返回新页签的 value。',
  Queue: '点击或使用方向键切换时，onChange 返回所选对象的 id。同步更新详情和操作目标。',
}
