'use client'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CircleHelp } from 'lucide-react'
import { Button, IconButton, Dialog } from './core.js'
import { usePopup } from './shared.js'
import { Hint } from './hint.js'

export type PopoverProps = {
  /** 打开补充信息的按钮名称。 */
  label: string
  /** 浮层标题，应说明当前对象。 */
  title: string
  /** 简短说明、属性或低风险入口。 */
  children: ReactNode
}
/** 按需查看与当前对象相关的补充信息。 把浮层限制在一个对象内，复杂内容移入 Drawer。 */
export function Popover({ label, title, children }: PopoverProps) {
  const popup = usePopup(),
    id = useId()
  return (
    <div className="ah-kit ah-popup" ref={popup.root}>
      <Button
        ref={popup.trigger}
        aria-expanded={popup.open}
        aria-controls={popup.open ? id : undefined}
        onClick={() => popup.setOpen(!popup.open)}
      >
        {label}
      </Button>
      {popup.open && (
        <section className="ah-layer ah-summary" id={id} aria-label={title} tabIndex={0}>
          <strong>{title}</strong>
          <div>{children}</div>
        </section>
      )}
    </div>
  )
}

export type TooltipProps = {
  /** 使用现有按钮或链接作为触发器，保留它的原始操作并关联提示 ID。 */
  children?: (id: string) => ReactNode
  /** 帮助按钮的名称。 */
  label: string
  /** 无需操作的补充文字。 */
  content: string
}
/** 用一句补充说明解释不常见的指标或术语。 同时支持焦点与悬停，触屏可以点按查看。 */
export function Tooltip({ label, content, children }: TooltipProps) {
  if (children) return <Hint content={content}>{children}</Hint>
  return (
    <Hint content={content}>
      {(id, show) => (
        <IconButton size="sm" label={label} title="" aria-describedby={id} onClick={show}>
          <CircleHelp size={17} />
        </IconButton>
      )}
    </Hint>
  )
}

export type PopconfirmProps = {
  /** 低风险操作的入口文案。 */
  label: string
  /** 确认问题，写清具体对象和影响。 */
  question: string
  /** 确认按钮说明执行的动作。 */
  confirmLabel: string
  /** 仅在用户主动确认后调用。 */
  onConfirm?: () => void
  /** 禁止发起动作。 */
  disabled?: boolean
}
/** 在可撤回操作旁就近核对一次简单选择。 确认按钮重复具体动作，例如何时清空筛选。 */
export function Popconfirm({ label, question, confirmLabel, onConfirm, disabled }: PopconfirmProps) {
  const popup = usePopup(),
    id = useId(),
    cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (popup.open) cancel.current?.focus()
  }, [popup.open])
  return (
    <div className="ah-kit ah-popup" ref={popup.root}>
      <Button
        disabled={disabled}
        ref={popup.trigger}
        aria-expanded={popup.open}
        aria-haspopup="dialog"
        onClick={() => popup.setOpen(!popup.open)}
      >
        {label}
      </Button>
      {popup.open && (
        <div className="ah-layer ah-summary" role="dialog" aria-labelledby={id}>
          <strong id={id}>{question}</strong>
          <div className="ah-actions">
            <Button size="sm" ref={cancel} onClick={popup.dismiss}>
              取消
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                popup.dismiss()
                onConfirm?.()
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export type DrawerProps = {
  /** navigation 用于窄屏主导航，默认从起点打开，宽 236px，使用不透明导航背景。 */
  variant?: 'default' | 'navigation'
  /** 布局类名传给抽屉容器。 */
  className?: string
  /** 已在内容内提供标题和关闭操作时隐藏默认顶栏。 */
  customHeader?: boolean
  /** 打开时聚焦的内部元素。 */
  initialFocus?: { readonly current: HTMLElement | null }
  /** 非受控模式的打开按钮。 */
  label?: string
  /** 抽屉标题，同时作为对话框名称。 */
  title: string
  /** 补充当前对象、项目或环境。 */
  description?: string
  /** 正文或编辑字段。 */
  children: ReactNode
  /** 底部操作。 */
  footer?: ReactNode
  /** 贴靠逻辑起点或末端。导航抽屉默认 start，详情抽屉默认 end。 */
  placement?: 'start' | 'end'
  /** 外部控制显示时不再渲染内置按钮。 */
  open?: boolean
  /** 默认点击蒙层请求关闭。编辑未保存字段时可设为 false。 */
  dismissOnBackdrop?: boolean
  /** 等待回执时阻止点击蒙层、关闭按钮与 Esc。调用方需同时锁定自定义页脚。 */
  busy?: boolean
  /** 通知外层开关状态。 */
  onChange?: (open: boolean) => void
}
/** 在保留列表上下文的同时查看详情或编辑局部字段。 保留原页面滚动位置，受控编辑关闭前检查未保存字段。 */
export function Drawer({
  label,
  title,
  description,
  children,
  footer,
  variant = 'default',
  placement,
  className,
  customHeader,
  initialFocus,
  open,
  onChange,
  dismissOnBackdrop,
  busy,
}: DrawerProps) {
  const [shown, set] = useState(false)
  const change = (v: boolean) => {
    set(v)
    onChange?.(v)
  }
  return (
    <>
      {open === undefined && (
        <Button onClick={() => change(true)} aria-haspopup="dialog">
          {label || title}
        </Button>
      )}
      <Dialog
        className={variant === 'navigation' ? ['ah-nav-drawer', className].filter(Boolean).join(' ') : className}
        customHeader={customHeader}
        initialFocus={initialFocus}
        dismissOnBackdrop={dismissOnBackdrop}
        busy={busy}
        open={open ?? shown}
        title={title}
        description={description}
        placement={placement ?? (variant === 'navigation' ? 'start' : 'end')}
        footer={footer}
        onClose={() => change(false)}
      >
        {children}
      </Dialog>
    </>
  )
}

export type TourProps = {
  /** 用户主动启动引导的入口。 */
  label: string
  /** 每一步的正文和可选定位名，对应子树的 data-tour 值。 */
  steps: readonly { title: string; description: string; target?: string }[]
  /** 放置引导目标的界面片段。 */
  children?: ReactNode
  /** 只在完成最后一步后触发。 */
  onFinish?: () => void
}
/** 按步骤介绍现有界面中的入口，并高亮相应目标。 仅在用户主动启动时显示，一步只介绍一个目标。 */
export function Tour({ label, steps, children, onFinish }: TourProps) {
  const ref = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    next = useRef<HTMLButtonElement>(null),
    [i, set] = useState(-1)
  const step = steps[i],
    id = useId()
  const stop = () => {
    set(-1)
    trigger.current?.focus()
  }
  useEffect(() => {
    if (!step) return
    const element = Array.from(ref.current?.querySelectorAll<HTMLElement>('[data-tour]') ?? []).find(
      (el) => el.dataset.tour === step.target,
    )
    element?.setAttribute('data-guided', 'true')
    next.current?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'nearest' })
    return () => element?.removeAttribute('data-guided')
  }, [step])
  return (
    <div
      className="ah-kit ah-tour"
      ref={ref}
      onKeyDown={(e) => {
        if (step && e.key === 'Escape') {
          e.preventDefault()
          stop()
        }
      }}
    >
      {children}
      <Button
        ref={trigger}
        size="sm"
        aria-expanded={!!step}
        onClick={() => (step ? stop() : set(0))}
        disabled={!steps.length}
      >
        {step ? '退出引导' : label}
      </Button>
      {step && (
        <section role="region" aria-labelledby={id} className="ah-tour-step">
          <div aria-live="polite" aria-atomic="true">
            <strong id={id}>
              {i + 1} / {steps.length} · {step.title}
            </strong>
            <div>{step.description}</div>
          </div>
          <div className="ah-actions">
            <Button disabled={!i} size="sm" onClick={() => set(i - 1)}>
              上一步
            </Button>
            <Button
              size="sm"
              variant="primary"
              ref={next}
              onClick={() => {
                if (i === steps.length - 1) {
                  stop()
                  onFinish?.()
                } else set(i + 1)
              }}
            >
              {i === steps.length - 1 ? '完成' : '下一步'}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
