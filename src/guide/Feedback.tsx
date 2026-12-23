import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Dialog, Field, Icon, Link, Notice, SelectField, TextArea, Theme } from '@douglas-agent/kijun'
import { ExampleAction } from './library/Parts'
import { db, useGuide } from './data'
import {
  categories,
  fields,
  fieldKeys,
  FeedbackInputError,
  maxLength,
  template,
  validateFeedback,
  type Feedback,
} from './feedback-schema'

export function FeedbackAction({ reference, compact = false }: { reference: string; compact?: boolean }) {
  const { mode, notify } = useGuide()
  const anchor = useRef<HTMLAnchorElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(() => template(db.version, reference, mode))
  const form = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<Error>()
  useLayoutEffect(() => {
    if (!error) return
    const invalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    invalid?.focus()
    invalid?.scrollIntoView({ block: 'center' })
  }, [error])
  const edit = (change: Partial<Feedback>) => {
    setError(undefined)
    setDraft({ ...draft, ...change })
  }
  const start = () => {
    if (draft.reference !== reference || !fieldKeys.some((key) => draft[key]))
      setDraft(template(db.version, reference, mode))
    setError(undefined)
    setOpen(true)
  }
  function download() {
    try {
      const report = validateFeedback(draft)
      const link = anchor.current!
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }),
      )
      link.href = url
      link.download =
        'kijun-feedback-' + report.reference.replaceAll('/', '-') + '-' + report.version + '.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      setOpen(false)
      setDraft(template(db.version, reference, mode))
      notify('已生成反馈文件，请复核后交给维护者')
    } catch (err) {
      setError(err instanceof Error ? err : Error('生成失败，请检查反馈内容。'))
    }
  }
  return (
    <>
      {compact ? (
        <ExampleAction label="反馈此示例" onClick={start}>
          <Icon name="Pencil" size={16} />
        </ExampleAction>
      ) : (
        <Button variant="quiet" size="sm" onClick={start}>
          <Icon name="Pencil" size={15} />
          反馈
        </Button>
      )}
      {open &&
        createPortal(
          <Theme mode={mode}>
            <Dialog
              open
              title="反馈设计规范"
              description={
                'v' +
                draft.version +
                ' · ' +
                draft.reference +
                ' · ' +
                (draft.theme === 'dark' ? '深色' : '浅色')
              }
              onClose={() => setOpen(false)}
              footer={
                <>
                  <Button onClick={() => setOpen(false)}>取消</Button>
                  <Button variant="primary" onClick={download}>
                    <Icon name="Download" size={16} />
                    下载反馈
                  </Button>
                </>
              }
            >
              <div ref={form} className="kijun-report">
                <Link hidden href="#" ref={anchor} download>
                  下载 JSON
                </Link>
                <p>仅生成本地 JSON。请使用示例数据，复核脱敏后通过团队渠道交给维护者。</p>
                <SelectField
                  label="反馈类型"
                  value={draft.category}
                  onChange={(e) => edit({ category: e.target.value as Feedback['category'] })}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </SelectField>
                {fieldKeys.map((key) => {
                  const props = {
                    label: fields[key],
                    required: true,
                    maxLength,
                    value: draft[key],
                    error:
                      error instanceof FeedbackInputError && error.field === key ? error.message : undefined,
                  }
                  return key === 'impact' ? (
                    <Field key={key} {...props} onChange={(e) => edit({ impact: e.target.value })} />
                  ) : (
                    <TextArea
                      key={key}
                      {...props}
                      rows={2}
                      onChange={(e) => edit({ [key]: e.target.value })}
                    />
                  )
                })}
              </div>
              {error && !(error instanceof FeedbackInputError) && (
                <Notice tone="error" live="assertive">
                  {error.message}
                </Notice>
              )}
            </Dialog>
          </Theme>,
          document.body,
        )}
    </>
  )
}
