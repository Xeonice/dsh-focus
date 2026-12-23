import { FeedbackAction } from './Feedback'
import { useLayoutEffect, useRef, useState, useMemo, type ReactNode } from 'react'
import { Icon, Link, IconButton, SegmentedControl, Button, SelectField } from '@douglas-agent/kijun'
import { DebugLink } from './library/Parts'
import {
  db,
  findItem,
  icons,
  itemLink,
  links,
  pageTitle,
  useLinks,
  sceneById,
  useGuide,
  type Scene,
} from './data'
export function Heading({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="g-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  )
}
export function Jump({ to, label, small = false }: { to: string; label: string; small?: boolean }) {
  const { url } = useGuide()
  return (
    <Link
      variant="inline"
      className={'g-jump' + (small ? ' small' : '')}
      href={url ? url(to) : to}
      target={url ? '_top' : undefined}
    >
      {label}
      <Icon name="ChevronRight" size={14} />
    </Link>
  )
}
export function Select({
  label,
  value,
  onChange,
  opts,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  opts: { value: string; label: string }[]
}) {
  return (
    <div className="g-select">
      <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {opts.map((o) => (
          <option value={o.value} key={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
    </div>
  )
}
const viewports = [
  { w: 1440, h: 900 },
  { w: 1024, h: 768 },
  { w: 390, h: 844 },
]

export function Frame({ scene, size = 0, marks = false }: { scene: Scene; size?: number; marks?: boolean }) {
  const { mode, url } = useGuide()
  const { product } = useLinks()
  const body = useRef<HTMLDivElement>(null)
  const { w, h } = viewports[size]
  const [scale, setScale] = useState(0)
  const [painted, ready] = useState('')
  const frameRef = useRef<HTMLIFrameElement>(null)
  const key = scene.id + '-' + mode
  const doc = useMemo(
    () =>
      `<!doctype html><html lang="zh-CN" data-kijun data-theme="${mode}" ><head><meta charset="utf-8"><style>${db.workbench.css}</style></head><body><div id="root">${db.workbench.screens[scene.id + '-' + mode]}</div></body></html>`,
    [mode, scene],
  )
  useLayoutEffect(() => {
    const element = body.current!
    const adjust = () => setScale(element.getBoundingClientRect().width / w)
    const ro = new ResizeObserver(adjust)
    ro.observe(element)
    adjust()
    return () => ro.disconnect()
  }, [w])
  useLayoutEffect(() => {
    const node = frameRef.current!
    let alive = true
    function mark() {
      if (alive && node.contentDocument?.querySelector('main')) ready(key)
    }
    node.addEventListener('load', mark)
    const timer = window.setTimeout(mark, 300)
    mark()
    return () => {
      alive = false
      node.removeEventListener('load', mark)
      clearTimeout(timer)
    }
  }, [key])
  const home = ['home', 'admin'].includes(scene.id)
  const context = ['new', 'run', 'route', 'event', 'edit', 'add'].includes(scene.id)
  const queue = home ? Math.max(300, Math.round(w * 0.24)) : context && w > 1110 ? Math.round(w * 0.21) : 0
  const labels = ['导航 60', queue > 0 ? (home ? '队列 ' : '上下文 ') + queue : '', ''].filter(Boolean)
  return (
    <div className={'g-shot g-viewport-' + w} ref={body} style={{ aspectRatio: w + '/' + h }}>
      {painted !== key && (
        <div className="g-loading" aria-hidden="true">
          <div />
          <div />
          <div />
        </div>
      )}
      <iframe
        key={key}
        ref={frameRef}
        data-ready={painted === key}
        aria-hidden="true"
        inert
        title={pageTitle(scene) + '缩放预览'}
        tabIndex={-1}
        {...(url ? { src: './bundle/design-screens/' + key + '.html' } : { srcDoc: doc })}
        style={{ width: w, height: h, transform: 'scale(' + scale + ')' }}
      />
      <Link
        variant="inline"
        className="g-open-shot"
        href={product(scene)}
        target="_blank"
        rel="noopener"
        aria-label={'打开可交互的' + pageTitle(scene) + '，新窗口'}
      >
        <span>
          <Icon name="Expand" size={15} /> 打开原型
        </span>
      </Link>
      {marks && (
        <div className="g-marks" aria-hidden="true">
          <div className="g-measure-top" style={{ height: ((w > 800 ? 56 : 52) / h) * 100 + '%' }}>
            <span>顶栏 {w > 800 ? 56 : 52} px</span>
          </div>
          {w > 800 ? (
            <div
              className="g-measure-cols"
              style={{
                insetBlockStart: (56 / h) * 100 + '%',
                gridTemplateColumns: [(60 / w) * 100 + '%', queue ? (queue / w) * 100 + '%' : '', '1fr'].join(
                  ' ',
                ),
              }}
            >
              {labels.map((l, i) => (
                <div key={l}>
                  <span>{i === 0 ? '60' : l}</span>
                </div>
              ))}
              <div>
                <span>内容区 {w - 60 - queue} px</span>
              </div>
            </div>
          ) : (
            <div className="g-measure-cols" style={{ insetBlockStart: (52 / h) * 100 + '%' }}>
              <div>
                <span>单栏 {w} px</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
export function Scenes({ id }: { id: string }) {
  const scene = sceneById(id)
  const [manual, setSize] = useState<number | null>(null)
  const [phone, mobile] = useState(() => matchMedia('(max-width:540px)').matches)
  useLayoutEffect(() => {
    const mq = matchMedia('(max-width:540px)')
    const update = () => mobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  const size = manual ?? (phone ? 2 : 0)
  const [marks, setMarks] = useState(false)
  const { link, product, visit } = useLinks()
  const [indices, setIndices] = useState(['home', 'admin'])
  const workspaces = [
    { value: '0', label: '工作台' },
    { value: '1', label: '管理后台' },
  ]
  function choose(v: string) {
    const next = sceneById(v)
    setIndices((old) => (next.admin ? [old[0], v] : [v, old[1]]))
    visit('#/pages/' + v)
  }
  const choices = db.scenes.filter((s) => s.admin === scene.admin)
  const item = choices.indexOf(scene)
  const rendered = (useGuide().rendered ?? db.workbench.rendered)[scene.id] ?? []
  const visible = links[scene.id]?.map(findItem).filter((it) => it.kind !== 'contract') ?? []
  const small = size !== 0
  return (
    <article className="g-scenes">
      <Heading title="页面示例" description={scene.help}>
        <div className="g-toolrow">
          <SegmentedControl
            label="系统"
            options={workspaces}
            value={String(+scene.admin)}
            onChange={(v) => choose(indices[+v])}
          />
          <Select
            label="示例页面"
            value={scene.id}
            opts={choices.map((s) => ({ value: s.id, label: pageTitle(s) }))}
            onChange={choose}
          />
        </div>
      </Heading>
      <div className={'g-stage' + (small ? ' g-small' : '')}>
        <Frame scene={scene} size={size} marks={marks} />
      </div>
      <div className="g-figcaption">
        <div className="g-pager">
          <IconButton
            label="上一页示例"
            size="sm"
            disabled={item === 0}
            onClick={() => choose(choices[item - 1].id)}
          >
            <Icon name="ChevronRight" className="g-back" {...icons} />
          </IconButton>
          <span>
            <b>{pageTitle(scene)}</b>
            <small>
              {item + 1} / {choices.length}
            </small>
          </span>
          <IconButton
            label="下一页示例"
            size="sm"
            disabled={item === choices.length - 1}
            onClick={() => choose(choices[item + 1].id)}
          >
            <Icon name="ChevronRight" {...icons} />
          </IconButton>
        </div>
        <div className="g-toolrow">
          <FeedbackAction key={scene.id} reference={(scene.admin ? 'admin--' : 'kijun--') + scene.id} />
          <Select
            label="示例尺寸"
            value={String(size)}
            onChange={(v) => setSize(+v)}
            opts={viewports.map(({ w, h }, i) => ({ value: String(i), label: w + ' × ' + h }))}
          />
          <Button
            size="sm"
            variant={marks ? 'secondary' : 'quiet'}
            aria-pressed={marks}
            onClick={() => setMarks(!marks)}
          >
            {marks ? <Icon name="X" {...icons} /> : <Icon name="Ruler" {...icons} />}标注
          </Button>
          <DebugLink route={'pages/' + scene.id} />
          <Link variant="inline" className="g-launch" href={product(scene)} target="_blank" rel="noopener">
            实际大小 <Icon name="ArrowUpRight" size={14} />
          </Link>
        </div>
      </div>
      <section className="g-sections">
        <div className="g-line">
          <h2>页面结构</h2>
          <Jump label="布局规范" to="#/docs/03" />
        </div>
        <div className="g-links">
          {visible.map((i) => (
            <Link variant="inline" key={i.name} {...link(itemLink(i))}>
              <strong>
                {i.title}
                <Icon name="ChevronRight" size={14} />
              </strong>
              <span>{i.purpose}</span>
            </Link>
          ))}
        </div>
      </section>
      <section className="g-sections">
        <h2>本页使用的组件</h2>
        <p className="g-source-note">
          当前示例在初始状态下直接使用 {rendered.length} 个 Kijun
          组件，包含导航与工具栏。弹窗等交互后才出现的内容和组件内部依赖另计。
        </p>
        <ul className="g-page-components">
          {rendered.map((name) => (
            <li key={name}>
              <Link variant="inline" {...link(itemLink(findItem(name)))}>
                <span>{findItem(name).title}</span>
                <code>{name}</code>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="g-sections">
        <h2>全部页面</h2>
        {[false, true].map((admin) => (
          <div className="g-scene-row" key={String(admin)}>
            <h3>{admin ? '管理后台' : '工作台'}</h3>
            <div>
              {db.scenes
                .filter((s) => s.admin === admin)
                .map((s) => (
                  <Link
                    variant="inline"
                    key={s.id}
                    {...link('#/pages/' + s.id)}
                    aria-current={s === scene ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault()
                      choose(s.id)
                    }}
                  >
                    {pageTitle(s)}
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </section>
    </article>
  )
}
