import { Icon, Button, Dialog, CommandSearch, Link, Message, Switch } from '@douglas-agent/kijun'
import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { IconButton } from '../ui'
import { type Scope } from '../data'
import { Product } from '../workspace/Frame'
import {
  adminPage,
  Confirm,
  Context,
  href,
  names,
  parse,
  reportFilters,
  useWorkspace,
  type Kit,
  type Directory,
  type Confirmation,
  type Page,
  EmptyState,
  Notice,
} from './common'
import { canWrite, initial, people, visible, type Actor, type DB } from './domain'
import { Tasks, TaskDetail, NewTask, Agents, Sandboxes, Usage } from './Workbench'
import { ReviewDesk } from './Reviews'
import { Routes, RouteDetail, Edit, Audit, EventDetail } from './Admin'
import { clearDrafts } from './drafts'
const storage = 'kijun.'
const key = storage + 'ledger.4'
function read(key: string) {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
function loadStore(): DB {
  try {
    const stored = read(key)
    if (stored) return JSON.parse(stored)
  } catch {}
  return initial(Number(document.documentElement.dataset.anchor) || Date.now())
}
const readRoute = () => parse(location.hash)
const workspaceNav = ['home', 'tasks', 'approvals', 'agents', 'sandboxes', 'usage'] as const
const adminNav = ['admin', 'routes', 'changes', 'audit'] as const
export const parent: Partial<Record<Page, Page>> = {
  new: 'tasks',
  run: 'tasks',
  add: 'routes',
  route: 'routes',
  edit: 'routes',
  event: 'audit',
}
export type Snapshot = {
  hash: string
  mode: 'light' | 'dark'
  anchor: number
  actor?: Actor
  dismissOnBackdrop?: boolean
  seed?: (db: DB) => void
  onActorChange?: (actor: Actor) => void
  onBackdropChange?: (dismiss: boolean) => void
  onThemeChange?: (mode: 'light' | 'dark') => void
}
function sample(snapshot: Snapshot) {
  const data = initial(snapshot.anchor)
  data.actor = snapshot.actor ?? 'Douglas'
  data.sampleClock = true
  snapshot.seed?.(data)
  return data
}
export function App({ snapshot }: { snapshot?: Snapshot } = {}) {
  const previousView = useRef<string | null>(null)
  const initialActor = useRef(snapshot?.actor ?? 'Douglas')
  const [drafts] = useState(() => (snapshot ? new Map<string, string>() : undefined))
  const [route, setRoute] = useState(() => (snapshot ? parse(snapshot.hash) : readRoute()))
  const [db, setDB] = useState(() => (snapshot ? sample(snapshot) : loadStore()))
  const previousDB = useRef(db)
  const [localDark, setDark] = useState(
    () => (snapshot?.mode ?? document.documentElement.dataset.theme) === 'dark',
  )
  const dark = snapshot?.onThemeChange ? snapshot.mode === 'dark' : localDark
  const [overlay, open] = useState<'search' | 'settings' | null>(() =>
    route.params.get('palette') === '1' ? 'search' : null,
  )
  const [prompt, confirm] = useState<Confirmation | null>(null)
  const [message, toast] = useState('')
  const [menu, mobile] = useState(false)
  const [singleKeys, setSingleKeys] = useState(() => !!snapshot || read(storage + 'keys') !== 'off')
  const [dismissOnBackdrop, setDismissOnBackdrop] = useState(() =>
    snapshot ? (snapshot.dismissOnBackdrop ?? true) : read(storage + 'backdrop') !== 'off',
  )
  // Apply the click immediately. Storybook can deliver the updated arguments a frame later.
  useLayoutEffect(() => {
    if (snapshot) setDismissOnBackdrop(snapshot.dismissOnBackdrop ?? true)
  }, [snapshot?.dismissOnBackdrop])
  const [resetCount, countReset] = useState(0)
  const [persist, setPersist] = useState(true)
  const timer = useRef<number>(0)
  const [directories, setDirectories] = useState<Partial<Record<Page, Directory>>>({})
  const { page, scope, id, params } = route
  const directoryPage = parent[page] ?? page
  const directory = directories[directoryPage] ?? {}
  const remember = (patch: Directory) =>
    setDirectories((views) => ({ ...views, [directoryPage]: { ...views[directoryPage], ...patch } }))
  useLayoutEffect(() => {
    setDirectories({})
  }, [scope, db.actor, resetCount])
  // Read older list bookmarks once without propagating free text into further history entries.
  useLayoutEffect(() => {
    if (snapshot || params.has('q') || !['tasks', 'routes', 'audit'].includes(directoryPage)) return
    const legacy = new URLSearchParams(location.hash.split('?')[1]).get('q')
    if (legacy === null) return
    remember({ query: legacy, selected: undefined })
    history.replaceState(history.state, '', href(scope, page, id, Object.fromEntries(params)))
  }, [route])
  const admin = adminPage(page),
    write = canWrite(db.actor)
  const notify = (s: string) => {
    clearTimeout(timer.current)
    toast(s)
    timer.current = window.setTimeout(() => toast(''), 3300)
  }
  const link: Kit['link'] = (p, i, q, s = scope) => href(s, p, i, q ?? reportFilters(p, params))
  const visit = (hash: string) => {
    if (snapshot) setRoute(parse(hash))
    else location.hash = hash
  }
  const go: Kit['go'] = (p, i, q, s) => {
    open(null)
    mobile(false)
    if (['tasks', 'routes', 'audit'].includes(p) && directoryPage !== p)
      setDirectories((views) => ({ ...views, [p]: undefined }))
    visit(link(p, i, q, s))
  }
  const update: Kit['update'] = (args, replace = false) => {
    const next = link(page, id, { ...Object.fromEntries(params), ...args })
    if (replace && !snapshot) {
      history.replaceState(null, '', next)
      setRoute(readRoute())
    } else visit(next)
  }
  function switchActor(actor: Actor) {
    if (actor === db.actor) return
    open(null)
    confirm(null)
    mobile(false)
    // Keep the object under review, never the previous person's list or return filters.
    const clean = link(page, id, {
      example: params.get('example'),
      attempt: params.get('attempt'),
      agent: page === 'new' && params.get('from') !== 'tasks' ? params.get('agent') : null,
    })
    if (!snapshot) history.replaceState(null, '', clean)
    setRoute(parse(clean))
    setDB((old) => ({ ...old, actor }))
    notify('已切换为 ' + actor + ' · ' + people[actor].role)
  }
  useLayoutEffect(() => {
    if (snapshot?.actor) switchActor(snapshot.actor)
  }, [snapshot?.actor])
  const toggle = () => {
    setDark(!dark)
    const theme = dark ? 'light' : 'dark'
    snapshot?.onThemeChange?.(theme)
    if (!snapshot) {
      save(storage + 'theme', theme)
      const path = new URL(location.href)
      path.searchParams.set('theme', theme)
      history.replaceState(null, '', path)
    }
  }
  const commit: Kit['commit'] = (fn, message, after) => {
    const copy = structuredClone(db)
    try {
      const result = fn(copy)
      setDB(copy)
      if (message) notify(message)
      after?.(result)
    } catch (e) {
      notify(e instanceof Error ? e.message : '操作未完成。')
    }
  }
  function reset() {
    confirm({
      title: '重置工作台与管理后台的演示数据',
      body: '任务、审批、路由、草稿、审计记录和演示身份将恢复至初始样例。此操作只影响当前标签页。',
      action: '重置演示',
      risk: true,
      onAccept() {
        clearDrafts(drafts)
        countReset((n) => n + 1)
        setDB(
          snapshot
            ? sample({ ...snapshot, actor: initialActor.current })
            : initial(Number(document.documentElement.dataset.anchor) || Date.now()),
        )
        snapshot?.onActorChange?.(initialActor.current)
        go(admin ? 'admin' : 'home', undefined, undefined, 'all')
        notify('演示数据已重置')
      },
    })
  }
  useEffect(() => {
    const media = matchMedia('(min-width:801px)')
    const resetNav = () => {
      if (media.matches) mobile(false)
    }
    media.addEventListener('change', resetNav)
    return () => media.removeEventListener('change', resetNav)
  }, [])
  useEffect(() => {
    if (!snapshot) setPersist(save(key, JSON.stringify(db)))
  }, [db])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    if (snapshot) {
      // Keep product links inside the canvas. The surrounding Storybook owns the URL.
      const onLink = (event: MouseEvent) => {
        if (event.defaultPrevented || !(event.target instanceof Element)) return
        const hash = event.target.closest('a[href^="#/"]')?.getAttribute('href')
        if (!hash) return
        event.preventDefault()
        setRoute(parse(hash))
        open(null)
        confirm(null)
        mobile(false)
      }
      document.addEventListener('click', onLink)
      return () => document.removeEventListener('click', onLink)
    }
    const onHash = () => {
      setRoute(readRoute())
      open(null)
      confirm(null)
      mobile(false)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useLayoutEffect(() => {
    if (!snapshot) document.title = 'Kijun · ' + names[page]
    const next = [page, id, scope].join(':')
    const changed = previousView.current !== null && previousView.current !== next
    previousView.current = next
    if (!changed && snapshot) return
    window.scrollTo(0, 0)
    if (!document.querySelector('dialog[open]'))
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
  }, [page, id, scope])
  useLayoutEffect(() => {
    const mutated = previousDB.current !== db
    previousDB.current = db
    if (!mutated || prompt || overlay || menu) return
    const main = document.querySelector('main')
    if (!main || (document.activeElement !== document.body && document.activeElement !== main)) return
    // A decision, pause or completion can remove its trigger before the dialog returns focus.
    const fallback =
      main.querySelector<HTMLElement>('.app-verdict') ??
      main.querySelector<HTMLElement>('.page-actions button:enabled, .page-actions a') ??
      main.querySelector<HTMLElement>('h1') ??
      main
    fallback.focus({ preventScroll: true })
    fallback.scrollIntoView({ block: 'nearest' })
  }, [db, prompt, overlay, menu])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        overlay ||
        prompt ||
        document.querySelector('[role=menu],dialog[open]')
      )
        return
      if (menu) {
        if (e.key === 'Escape') mobile(false)
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') e.preventDefault()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        mobile(false)
        open('search')
        return
      }
      if (
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (singleKeys && e.key === 'n' && write && !['edit', 'new', 'add'].includes(page))
        go(admin ? 'add' : 'new')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  function selectScope(s: Scope) {
    go(parent[page] || page, undefined, undefined, s)
  }
  const pending = db.tickets.filter(visible(scope)).filter((t) => t.state === 'pending').length
  const review = db.changes.filter(visible(scope)).filter((t) => t.state === 'pending').length
  const count = admin ? review : pending
  const who = people[db.actor]
  const ctx: Kit = {
    drafts,
    ...route,
    directory,
    remember,
    switchActor: (actor) => {
      switchActor(actor)
      snapshot?.onActorChange?.(actor)
    },
    dismissOnBackdrop,
    db,
    write,
    dark,
    singleKeys,
    go,
    link,
    update,
    toggle,
    commit,
    notify,
    confirm,
    reset,
    settings: () => open('settings'),
  }
  const content = (
    <>
      {!persist && <Notice tone="warning">浏览器已禁用会话存储。刷新后将恢复初始样例。</Notice>}
      {!write && (
        <div className="app-readonly">
          <Notice>当前以 {db.actor} 的观察者身份查看。可在账户菜单切换演示身份。</Notice>
        </div>
      )}
      <Content
        key={[
          page,
          id,
          scope,
          db.actor,
          params.get('agent'),
          params.get('example'),
          params.get('retry'),
          params.get('copy'),
        ].join(':')}
      />
    </>
  )
  return (
    <Context.Provider value={ctx}>
      <Product
        key={resetCount}
        menu={menu}
        setMenu={mobile}
        content={content}
        openSearch={() => open('search')}
        selectScope={selectScope}
        count={count}
        feedback={
          message && (
            <Message className="app-toast">
              <span>{message}</span>
              <IconButton label="关闭提示" onClick={() => toast('')}>
                <Icon name="X" size={15} />
              </IconButton>
            </Message>
          )
        }
      />
      {overlay === 'search' && <Find onClose={() => open(null)} />}
      {overlay === 'settings' && (
        <Dialog
          open
          className="workspace-dialog"
          title="工作区设置"
          dismissOnBackdrop={ctx.dismissOnBackdrop}
          onClose={() => open(null)}
        >
          <div className="app-flow">
            <div className="app-pair">
              <div>
                <h3>外观</h3>
                <p>工作台与管理后台同步切换。</p>
              </div>
              <Button className="btn" onClick={toggle}>
                {dark ? <Icon name="Sun" size={17} /> : <Icon name="Moon" size={17} />}
                {dark ? '切换浅色' : '切换深色'}
              </Button>
            </div>
            <div className="app-pair">
              <div>
                <h3>演示身份</h3>
                <p>通过账户菜单切换演示身份。</p>
              </div>
              <strong>
                {db.actor} · {who.role}
              </strong>
            </div>
            <div className="app-preference">
              <Switch
                label="点击蒙层关闭弹窗"
                checked={dismissOnBackdrop}
                onChange={(event) => {
                  const enabled = event.currentTarget.checked
                  setDismissOnBackdrop(enabled)
                  snapshot?.onBackdropChange?.(enabled)
                  if (!snapshot) save(storage + 'backdrop', enabled ? 'on' : 'off')
                }}
              />
              <p>也适用于窄屏侧栏。关闭后仍可按 Esc 或点击关闭按钮。</p>
            </div>
            <div className="app-preference">
              <Switch
                label="单键快捷键"
                checked={singleKeys}
                onChange={(event) => {
                  const enabled = event.currentTarget.checked
                  setSingleKeys(enabled)
                  if (!snapshot) save(storage + 'keys', enabled ? 'on' : 'off')
                }}
              />
              <p>关闭后仍可用方向键和 ⌘ / Ctrl K。</p>
            </div>
            <Notice>
              本地演示仅在当前标签页内保存。任务、生产操作和路由变更均使用样例数据，不连接实际服务。
            </Notice>
            <div className="app-pair">
              <span>
                打开搜索 <kbd>⌘ K</kbd>
                {singleKeys && write && (
                  <>
                    　快速新建 <kbd>N</kbd>
                  </>
                )}
              </span>
              <Button
                className="btn"
                onClick={() => {
                  open(null)
                  reset()
                }}
              >
                <Icon name="RotateCcw" size={15} />
                重置演示
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {prompt && <Confirm prompt={prompt} onClose={() => confirm(null)} />}
    </Context.Provider>
  )
}
function Content() {
  const { page, write, link } = useWorkspace()
  if (!write && ['edit', 'new', 'add'].includes(page))
    return (
      <section className="surface">
        <EmptyState
          title="当前身份仅可查看"
          description="观察者可以查看任务、生产配置及审计记录。请切换到所有者或管理员身份再操作。"
          action={
            <Link variant="secondary" href={link(page === 'new' ? 'tasks' : 'routes')} className="btn">
              {page === 'new' ? '查看任务' : '查看路由'}
            </Link>
          }
        />
      </section>
    )
  switch (page) {
    case 'home':
    case 'admin':
      return null
    case 'tasks':
      return <Tasks />
    case 'new':
      return <NewTask />
    case 'run':
      return <TaskDetail />
    case 'agents':
      return <Agents />
    case 'sandboxes':
      return <Sandboxes />
    case 'usage':
      return <Usage />
    case 'routes':
      return <Routes />
    case 'route':
      return <RouteDetail />
    case 'add':
    case 'edit':
      return <Edit />
    case 'approvals':
    case 'changes':
      return <ReviewDesk />
    case 'audit':
      return <Audit />
    case 'event':
      return <EventDetail />
  }
}
function Find({ onClose }: { onClose: () => void }) {
  const { db, scope, go, write, page, dismissOnBackdrop } = useWorkspace()
  const [q, setQ] = useState(() => (typeof window === 'undefined' ? 'payments-api' : ''))
  const searchInput = useRef<HTMLInputElement>(null)
  type Target = { label: string; detail: string; page: Page; id?: string }
  const targets: Target[] = [
    ...(adminPage(page) ? [...adminNav, ...workspaceNav] : [...workspaceNav, ...adminNav]).map((page) => ({
      label: names[page],
      detail: '导航',
      page,
    })),
    ...(write
      ? [
          { label: '新建任务', page: 'new' as const, detail: '创建' },
          { label: '新增路由', page: 'add' as const, detail: '创建' },
        ]
      : []),
    ...db.runs.filter(visible(scope)).map((t) => ({
      label: t.title,
      detail: '任务 · ' + t.project + ' · ' + t.id,
      page: 'run' as const,
      id: t.id,
    })),
    ...db.active
      .filter(visible(scope))
      .map((t) => ({ label: t.id, detail: '模型路由 · ' + t.project, page: 'route' as const, id: t.id })),
    ...db.tickets.filter(visible(scope)).map((t) => ({
      label: t.operation.title,
      detail: '工具审批 · ' + t.project + ' · ' + t.id,
      page: 'approvals' as const,
      id: t.id,
    })),
    ...db.changes.filter(visible(scope)).map((t) => ({
      label: t.after.id,
      detail: '变更审核 · ' + t.project + ' · ' + t.id,
      page: 'changes' as const,
      id: t.id,
    })),
    ...db.events.filter(visible(scope)).map((t) => ({
      label: t.title + ' · ' + t.subject,
      detail: '审计 · ' + t.project + ' · ' + t.id,
      page: 'event' as const,
      id: t.id,
    })),
  ]
  const key = (t: Target) => t.page + '/' + (t.id ?? '')
  const results = targets.filter((t) =>
    (t.label + ' ' + t.detail).toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <Dialog
      open
      initialFocus={searchInput}
      title="搜索页面与记录"
      dismissOnBackdrop={dismissOnBackdrop}
      onClose={onClose}
      className="workspace-dialog app-find"
    >
      <CommandSearch
        inputRef={searchInput}
        label="输入关键词"
        hideLabel
        placeholder="搜索任务、路由、申请编号或审计事件…"
        value={q}
        onChange={setQ}
        items={results.map((t) => ({ id: key(t), label: t.label, detail: t.detail }))}
        onSelect={(id) => {
          const target = results.find((t) => key(t) === id)
          if (target) go(target.page, target.id)
        }}
        empty={<EmptyState title="没有匹配结果" />}
      />
    </Dialog>
  )
}
