import { FeedbackAction } from './Feedback'
import { useEffect, useMemo, useState } from 'react'
import { Prose } from './Prose'
import { Icon, Link, Anchor, Button, Dialog, Checkbox, Progress } from '@douglas-agent/kijun'
import { db, icons, useGuide, useLinks } from './data'
import { Heading, Select } from './Scenes'

export const checklistDescription =
  '按实测结果勾选基础视觉与交互项。记录保存在当前浏览器，复制后补上版本、Story ID、证据和未测项。业务规则由项目单独验收。'

export function Checklist({ html }: { html: string }) {
  const { copy, notify } = useGuide()
  const storage = 'kijun.review.' + db.version
  const [reset, ask] = useState(false)
  const [answers, save] = useState<string[]>(() => {
    try {
      const values = JSON.parse(localStorage.getItem(storage) || '[]')
      return Array.isArray(values) ? values.filter((v) => typeof v === 'string') : []
    } catch {
      return []
    }
  })
  const pairs = useMemo(() => {
    const tree = new DOMParser().parseFromString(html, 'text/html')
    return [...tree.querySelectorAll('h2')]
      .map((heading) => {
        const list = []
        for (let el = heading.nextElementSibling; el && el.tagName !== 'H2'; el = el.nextElementSibling) {
          for (const input of el.querySelectorAll('input[type=checkbox]'))
            list.push(input.closest('li')!.textContent!.trim())
        }
        return { title: heading.textContent!, key: heading.id, list }
      })
      .filter((p) => p.list.length > 0)
  }, [html])
  const all = pairs.flatMap((x) => x.list)
  const count = all.filter((x) => answers.includes(x)).length
  function update(next: string[]) {
    save(next)
    try {
      localStorage.setItem(storage, JSON.stringify(next))
    } catch {
      notify('本地存储不可用，本次勾选只保留在当前页面。')
    }
  }
  function exportReport() {
    const lines = [
      '# Kijun ' + db.version + ' 设计验收',
      '',
      new Date().toLocaleDateString('zh-CN') + ' · ' + count + ' / ' + all.length + ' 项已核对',
    ]
    for (const p of pairs)
      lines.push(
        '',
        '## ' + p.title,
        ...p.list.map((t) => '- [' + (answers.includes(t) ? 'x' : ' ') + '] ' + t),
      )
    copy(lines.join('\n'))
  }
  return (
    <>
      <div className="g-line g-checktop">
        <span role="status">
          <b>
            {count} / {all.length}
          </b>{' '}
          项已核对
        </span>
        <div className="g-toolrow">
          <Button
            variant="quiet"
            size="sm"
            aria-haspopup="dialog"
            aria-disabled={!count}
            onClick={() => ask(true)}
          >
            <Icon name="RotateCcw" size={14} />
            重置
          </Button>
          <Button size="sm" onClick={exportReport}>
            <Icon name="Copy" {...icons} />
            复制记录
          </Button>
        </div>
      </div>
      <div className="g-check-progress">
        <Progress label="验收进度" max={all.length || 1} value={count} showText={false} />
      </div>
      <div className="g-checklist">
        {pairs.map((p) => (
          <fieldset key={p.title} id={p.key}>
            <legend>{p.title}</legend>
            {p.list.map((t) => (
              <Checkbox
                key={t}
                label={t}
                checked={answers.includes(t)}
                onChange={(e) => update(e.target.checked ? [...answers, t] : answers.filter((s) => s !== t))}
              />
            ))}
          </fieldset>
        ))}
      </div>
      <Dialog
        title="清空这次验收记录？"
        open={reset}
        onClose={() => ask(false)}
        description="只清除当前浏览器中这份清单的勾选记录。"
        footer={
          <>
            <Button onClick={() => ask(false)}>取消</Button>
            <Button
              variant="danger"
              onClick={() => {
                update([])
                ask(false)
              }}
            >
              清空记录
            </Button>
          </>
        }
      />
    </>
  )
}
export function Handbook({ id, section }: { id: string; section?: string }) {
  const { chapters = db.docs, url, setPart } = useGuide()
  const { link, visit } = useLinks()
  const doc = chapters.find((row) => row.id === id) || chapters[0]
  const [expanded, set] = useState(false)
  const show = expanded || !!section
  useEffect(() => {
    if (section) {
      document.getElementById(section)?.scrollIntoView({ block: 'start' })
    }
  }, [id, section, show])
  const options = chapters.map((d) => ({
    value: d.id,
    label: (d.id.length === 2 ? d.id + ' · ' : '') + d.title,
  }))
  const next = chapters[chapters.indexOf(doc) + 1]
  return (
    <article>
      <div className="g-eyebrow">
        设计手册 <Icon name="ChevronRight" size={13} />{' '}
        <span>{doc.id.length === 2 ? '第 ' + doc.id + ' 章' : 'v' + db.version}</span>
      </div>
      <Heading title={doc.title} description={doc.id === 'checklist' ? checklistDescription : undefined}>
        <FeedbackAction key={doc.id} reference={'docs/' + doc.id} />
        <Select label="切换章节" opts={options} value={doc.id} onChange={(v) => visit('#/docs/' + v)} />
      </Heading>
      {id === 'checklist' && !show ? (
        <Checklist html={doc.html} />
      ) : (
        <div className="g-reading">
          <Prose html={doc.html} />
          {doc.contents.length > 0 && (
            <Anchor
              className="g-toc"
              label="本章内容"
              items={doc.contents.map((s) => ({
                href: '#/docs/' + doc.id + '/' + s.key,
                label: s.label,
                current: section === s.key,
              }))}
              onJump={url ? (href) => setPart?.(href.split('/').at(-1)) : undefined}
              onRepeat={(href) =>
                document.getElementById(href.split('/').at(-1)!)?.scrollIntoView({ block: 'start' })
              }
            />
          )}
        </div>
      )}
      <div className="g-reading-end g-line">
        {id === 'checklist' ? (
          <Button
            size="sm"
            onClick={() => {
              if (section) visit('#/docs/checklist')
              set(!show)
            }}
          >
            {show ? '回到可勾选清单' : '查看完整验收说明'}
          </Button>
        ) : (
          <span>{doc.file}</span>
        )}
        {next && (
          <Link variant="inline" className="g-jump" {...link('#/docs/' + next.id)}>
            下一章 · {next.title}
            <Icon name="ChevronRight" size={14} />
          </Link>
        )}
      </div>
    </article>
  )
}
