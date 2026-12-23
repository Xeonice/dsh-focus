import { FeedbackAction } from '../Feedback'
import { useLayoutEffect, useRef, useState } from 'react'
import { db, pageTitle, sceneById, useGuide, type Mode } from '../data'
import { Icon, Link, SegmentedControl, Anchor, Button, SelectField, DataTable } from '@douglas-agent/kijun'
import { Cover } from './Cover'
import { Example } from './Examples'
import { sectionPath, topicPath, topics, type Block, type Reference, type Topic } from './model'

type View = {
  mode: Mode
  /** A native Storybook destination. Standalone reading uses hash links. */
  url?: (to: string) => string
}

function link(to: string, url?: View['url']) {
  return url ? { href: url(to), target: '_top' } : { href: '#/' + to }
}

function References({ items, url }: { items?: Reference[]; url: View['url'] }) {
  if (!items?.length) return null
  return (
    <ul className="fd-links">
      {items.map(({ to, label }) => (
        <li key={to}>
          <Link variant="inline" {...link(to, url)}>
            {label}
            <Icon name="ChevronRight" size={14} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The article shows the initial state; only the page story launches the live application. */
function Screen({
  id,
  mode,
  url,
  width = 1440,
  height = 900,
}: View & { id: string; width?: number; height?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, set] = useState(0)
  const scene = sceneById(id)
  const name = pageTitle(scene)
  const key = scene.id + '-' + mode
  useLayoutEffect(() => {
    const element = box.current!
    const adjust = () => set(element.clientWidth / width)
    const obs = new ResizeObserver(adjust)
    obs.observe(element)
    adjust()
    return () => obs.disconnect()
  }, [width])
  const src = url
    ? { src: './bundle/design-screens/' + key + '.html' }
    : {
        srcDoc:
          '<!doctype html><html lang="zh-CN" data-kijun data-theme="' +
          mode +
          '"><head><meta charset="utf-8"><style>' +
          db.workbench.css +
          '</style></head><body><div id="root">' +
          db.workbench.screens[key] +
          '</div></body></html>',
      }
  return (
    <figure className="fd-screen" data-width={width}>
      <Link variant="inline" {...link('pages/' + id, url)}>
        <div
          className="fd-crop"
          ref={box}
          style={{ aspectRatio: width + '/' + height }}
          aria-hidden="true"
          inert
        >
          <iframe
            key={key}
            tabIndex={-1}
            title={name + '缩略图'}
            {...src}
            style={{ width, height, transform: 'scale(' + scale + ')' }}
          />
        </div>
        <span>
          <b>{name}</b>
          <span>
            打开示例 <Icon name="ArrowUpRight" size={15} />
          </span>
        </span>
      </Link>
    </figure>
  )
}

const sizes = [
  {
    value: '1440',
    label: '1440',
    height: 900,
    note: '导航轨宽 60 px，队列宽约 346 px。检查面板占据剩余空间。',
  },
  { value: '900', label: '900', height: 840, note: '仍保留导航轨。队列移到检查面板上方。' },
  {
    value: '390',
    label: '390',
    height: 844,
    note: '顶栏高 52 px，菜单打开后使用不透明抽屉。队列和检查面板按顺序阅读。',
  },
]

function ResponsiveLayout(props: View) {
  const [width, set] = useState('1440')
  const [page, scene] = useState('home')
  const { previewScene } = useGuide()
  useLayoutEffect(() => {
    previewScene?.(page)
  }, [page, previewScene])
  const size = sizes.find((s) => s.value === width)!
  return (
    <div className="fd-adapt">
      <div className="fd-adapt-tools">
        <SegmentedControl
          label="选择示例"
          options={[
            { value: 'home', label: '工作台' },
            { value: 'admin', label: '管理后台' },
          ]}
          value={page}
          onChange={scene}
        />
        <SegmentedControl label="视口宽度，单位像素" options={sizes} value={width} onChange={set} />
      </div>
      <div role="status" className="fd-size-note">
        <b>
          {width} × {size.height}
        </b>
        {size.note}
      </div>
      <Screen {...props} id={page} width={Number(width)} height={size.height} />
    </div>
  )
}

export function Table({ rows, label }: { rows: string[][]; label: string }) {
  return (
    <div className="fd-grid-wrap">
      <DataTable<{ id: string; cells: string[] }>
        caption={label}
        rows={rows.slice(1).map((cells, i) => ({ id: String(i), cells }))}
        rowKey={(row) => row.id}
        columns={rows[0].map((name, index) => ({
          key: String(index),
          label: name,
          rowHeader: index === 0,
          cell: ({ cells }) =>
            index === 0 ? (
              cells[0]
            ) : (
              <>
                <span className="fd-narrow-label" aria-hidden="true">
                  {name}
                </span>
                <span>{cells[index]}</span>
              </>
            ),
        }))}
      />
    </div>
  )
}

function jump(section: string) {
  const el = document.getElementById('fd-' + section)
  if (!el) return
  el.scrollIntoView({ block: 'start' })
  el.focus({ preventScroll: true })
}

function Outline({ topic, embedded }: { topic: Topic; embedded: boolean }) {
  const { setPart } = useGuide()
  const [current, set] = useState(topic.sections[0].id)
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const host = root.current!.closest('.g-app .g-main')
    const targets = topic.sections.map(({ id }) => document.getElementById('fd-' + id)!)
    const scroller = host ?? document.documentElement
    // Several headings can share the last available scroll offset. Preserve a
    // deliberate jump until the reader actually scrolls to a different point.
    let anchor: number | undefined
    const focus = (event: FocusEvent) => {
      const index = targets.indexOf(event.target as HTMLElement)
      if (index < 0) return
      anchor = scroller.scrollTop
      set(topic.sections[index].id)
    }
    const update = () => {
      if (anchor !== undefined && Math.abs(scroller.scrollTop - anchor) < 1) return
      anchor = undefined
      const limit = (host?.getBoundingClientRect().top ?? 0) + 68
      const reached = targets.findLastIndex((el) => el.getBoundingClientRect().top <= limit)
      const end =
        scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
      set(topic.sections[end ? targets.length - 1 : Math.max(reached, 0)].id)
    }
    update()
    const parent = host ?? window
    document.addEventListener('focusin', focus)
    parent.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      document.removeEventListener('focusin', focus)
      parent.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [topic])
  return (
    <Anchor
      className="fd-outline"
      label="本页内容"
      ref={root}
      items={topic.sections.map((part) => ({
        label: part.title,
        href: '#/' + sectionPath(topic, part),
        current: current === part.id,
      }))}
      onJump={
        embedded
          ? (href) => {
              const id = href.split('/').at(-1)!
              setPart?.(id)
              jump(id)
            }
          : undefined
      }
      onRepeat={(href) => jump(href.split('/').at(-1)!)}
    />
  )
}

function downloadUrl(file: string, embedded: boolean) {
  if (embedded) return './bundle/dist/' + file
  const type = file.endsWith('.svg') ? 'image/svg+xml' : 'application/json'
  return 'data:' + type + ';charset=utf-8,' + encodeURIComponent(db.downloads[file])
}

function Body({ section, mode, url }: View & { section: Block }) {
  const { title, body, table, links, compare, figure, downloads } = section
  return (
    <section className="fd-part">
      <h2 id={'fd-' + section.id} tabIndex={-1}>
        {title}
      </h2>
      {body && <p>{body}</p>}
      {figure &&
        (figure === 'layout' ? (
          <ResponsiveLayout mode={mode} url={url} />
        ) : figure.startsWith('screen:') ? (
          <Screen id={figure.slice(7)} mode={mode} url={url} />
        ) : (
          <Example name={figure} />
        ))}
      {table && <Table rows={table} label={title} />}
      {compare && (
        <div className="fd-contrast">
          {compare.map((caption, i) => (
            <div key={i}>
              <b>
                {i ? <Icon name="X" size={16} /> : <Icon name="Check" size={16} />}
                {i ? '避免' : '推荐'}
              </b>
              <span>{caption}</span>
            </div>
          ))}
        </div>
      )}
      {downloads && (
        <ul className="fd-links">
          {downloads.map(({ file, label }) => (
            <li key={file}>
              <Link variant="inline" download={file} href={downloadUrl(file, !!url)}>
                <Icon name="Download" size={15} />
                {label} · {file.split('.').at(-1)?.toUpperCase()}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <References items={links} url={url} />
    </section>
  )
}

export function Article({
  topic,
  mode,
  url,
  section,
  copy,
}: View & { topic: Topic; section?: string; copy?: (value: string) => void }) {
  const { setPart } = useGuide()
  const position = topics.indexOf(topic)
  const previous = topics[position - 1]
  const next = topics[position + 1]
  useLayoutEffect(() => {
    if (!section) return
    const id = requestAnimationFrame(() => jump(section))
    return () => cancelAnimationFrame(id)
  }, [topic, section])
  return (
    <div className="fd-book" data-theme={mode}>
      <div className="fd-layout">
        <article className="fd-column">
          <div className="fd-heading">
            <div>
              <h1>{topic.title}</h1>
              <div className="fd-trail">{topic.group.split('/').join('  /  ')}</div>
            </div>
            <div className="fd-feedback-actions">
              <FeedbackAction key={topic.id} reference={topicPath(topic)} />
              <Button
                variant="quiet"
                size="sm"
                onClick={() => {
                  const current = topicPath(topic) + (section ? '/' + section : '')
                  copy?.(url ? url(current) : location.href.split('#')[0] + '#/' + current)
                }}
              >
                <Icon name="Link2" size={15} />
                复制链接
              </Button>
            </div>
          </div>
          {topic.cover && <Cover />}
          <p className="fd-lead">{topic.lead}</p>
          <div className="fd-quick">
            <SelectField
              label="本页内容"
              aria-label="本页内容，跳到本页章节"
              value=""
              onChange={(e) => {
                const id = e.target.value
                if (!id) return
                const hash = '#/' + topicPath(topic) + '/' + id
                if (url) {
                  setPart?.(id)
                  jump(id)
                } else if (hash === location.hash) jump(id)
                else location.hash = hash
              }}
            >
              <option value="" disabled>
                选择章节
              </option>
              {topic.sections.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </SelectField>
          </div>
          {topic.sections.map((part) => (
            <Body section={part} key={part.id} mode={mode} url={url} />
          ))}
          {topic.related.length > 0 && (
            <section className="fd-more">
              <h2>相关内容</h2>
              <References items={topic.related} url={url} />
            </section>
          )}
          <nav aria-label="前后章节" className="fd-paging">
            {previous && (
              <Link variant="inline" {...link(topicPath(previous), url)}>
                <span>上一篇</span>
                <b>
                  <Icon name="ArrowLeft" size={16} />
                  {previous.title}
                </b>
              </Link>
            )}
            {next && (
              <Link variant="inline" {...link(topicPath(next), url)} className="fd-next">
                <span>下一篇</span>
                <b>
                  {next.title}
                  <Icon name="ArrowRight" size={16} />
                </b>
              </Link>
            )}
          </nav>
        </article>
        <Outline topic={topic} embedded={!!url} />
      </div>
    </div>
  )
}
