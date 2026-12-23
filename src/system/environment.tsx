'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Theme, Dialog, Button } from './core.js'
import { Message, Notification } from './feedback.js'

/** 局部应用的消息、通知和低风险确认入口，每种同时展示最近的一条。 */
export type FeedbackActions = {
  message: (text: string) => void
  notify: (title: string, detail: string) => void
  confirm: (title: string, description: string, action: string, onConfirm: () => void) => void
}

export type AffixProps = {
  /** 固定时需要保留的操作或导航。 */
  children: ReactNode
  /** 停靠滚动区顶部或底部。 */
  edge?: 'top' | 'bottom'
  /** 距离指定边缘的像素数。 */
  offset?: number
}
/** 在滚动区域内保留持续需要的操作或上下文。 放在真正的滚动容器内，保留其他控件的焦点可见性。 */
export function Affix({ children, edge = 'top', offset = 0 }: AffixProps) {
  return (
    <div className="ah-kit ah-affix" style={{ [edge]: Math.max(0, offset) }}>
      {children}
    </div>
  )
}

export type AppProps = {
  /** 应用内容，函数形式可以获取 message、notify 和 confirm。 */
  children: ReactNode | ((feedback: FeedbackActions) => ReactNode)
  /** 短消息停留毫秒数，默认 3000，设为 0 持续显示。 */
  duration?: number
}
/** 为同一应用作用域提供消息、通知和轻量确认入口。 在同一主题作用域内调用反馈，让异步操作的结果靠近上下文。 */
export function App({ children, duration = 3000 }: AppProps) {
  const [message, send] = useState<{ text: string }>()
  const [notification, notify] = useState<{ title: string; detail: string }>()
  const [confirmation, ask] = useState<{
    title: string
    description: string
    action: string
    submit: () => void
  }>()
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!message || duration <= 0) return
    const timer = window.setTimeout(() => send(undefined), duration)
    return () => window.clearTimeout(timer)
  }, [duration, message])
  const actions: FeedbackActions = {
    message: (text) => send({ text }),
    notify: (title, detail) => notify({ title, detail }),
    confirm: (title, description, action, submit) => ask({ title, description, action, submit }),
  }
  return (
    <div className="ah-kit ah-application">
      {typeof children === 'function' ? children(actions) : children}
      <Message floating>{message?.text}</Message>
      {notification && (
        <Notification floating title={notification.title} onClose={() => notify(undefined)}>
          {notification.detail}
        </Notification>
      )}
      {confirmation && (
        <Dialog
          open
          title={confirmation.title}
          description={confirmation.description}
          initialFocus={cancel}
          onClose={() => ask(undefined)}
          footer={
            <>
              <Button ref={cancel} onClick={() => ask(undefined)}>
                取消
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  ask(undefined)
                  confirmation.submit()
                }}
              >
                {confirmation.action}
              </Button>
            </>
          }
        />
      )}
    </div>
  )
}

export type BorderBeamProps = {
  /** 需要提示用户注意的新内容。 */
  children: ReactNode
  /** 从关闭变为开启时播放一次，减少动效模式下使用静态描边。 */
  active?: boolean
}
/** 以一次短暂的中性描边提示刚出现的内容。 仅在新的结果首次出现时播放一次，同时给出文本提示。 */
export function BorderBeam({ children, active = true }: BorderBeamProps) {
  return (
    <div className="ah-kit ah-beam" data-active={active}>
      {children}
      {active && <span className="ah-beam-line" aria-hidden="true" />}
    </div>
  )
}

export type ConfigProviderProps = {
  /** 共享配置的组件树。 */
  children: ReactNode
  /** 显式指定主题，省略时继承上层主题。 */
  mode?: 'light' | 'dark'
  /** 作用域语言标签，如 zh-CN。 */
  locale?: string
  /** 内容阅读方向。 */
  direction?: 'ltr' | 'rtl'
  /** 通过 fieldset 禁用范围内的原生表单控件。 */
  disabled?: boolean
  /** 批量禁用时供辅助技术识别的分组名。 */
  label?: string
}
/** 给应用或局部预览指定主题、语言标记、方向和表单禁用范围。 优先继承现有主题。语言标记仅声明内容语言，文案由业务提供。 */
export function ConfigProvider({
  children,
  mode,
  locale = 'zh-CN',
  direction = 'ltr',
  disabled = false,
  label = '表单区域',
}: ConfigProviderProps) {
  const body = (
    <div className="ah-kit ah-config" lang={locale} dir={direction}>
      {disabled ? (
        <fieldset disabled aria-label={label}>
          {children}
        </fieldset>
      ) : (
        children
      )}
    </div>
  )
  return mode ? <Theme mode={mode}>{body}</Theme> : body
}
