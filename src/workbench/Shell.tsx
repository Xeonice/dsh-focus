import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Icon, type IconProps, Badge, Tag, Button, Drawer, Menu as KijunMenu, ResizeHandle } from '@douglas-agent/kijun'
import { isAdmin, pages, projects, type Page, type Scope } from './data'
import { Brand, IconButton, Picker, ProjectMark } from './ui'

const links: [Page, IconProps['name']][] = [
  ['home', 'House'],
  ['tasks', 'Layers'],
  ['approvals', 'Inbox'],
  ['agents', 'CodeXml'],
  ['sandboxes', 'Box'],
  ['usage', 'ChartNoAxesColumn'],
]
const adminLinks: [Page, IconProps['name']][] = [
  ['admin', 'House'],
  ['routes', 'Waypoints'],
  ['changes', 'ShieldCheck'],
  ['audit', 'FileClock'],
]
export type Tool = 'palette' | 'settings' | 'inbox' | 'shortcuts'
export type ShellProps = {
  page: Page
  go: (p: Page) => void
  link: (p: Page) => string
  project: Scope
  selectProject: (p: Scope) => void
  notify: number
  dark: boolean
  toggleTheme: () => void
  collapsed: boolean
  toggleNav: () => void
  mobile: boolean
  dismissOnBackdrop: boolean
  closeNav: () => void
  openTool: (tool: Tool) => void
  feedback?: ReactNode
  account: ReactNode
  children: ReactNode
}

export function Shell({
  page,
  go,
  link,
  project,
  selectProject,
  notify,
  dark,
  toggleTheme,
  collapsed,
  toggleNav,
  mobile,
  dismissOnBackdrop,
  closeNav,
  openTool,
  children,
  account,
  feedback,
}: ShellProps) {
  const admin = isAdmin(page)
  const navItems = admin ? adminLinks : links
  const previousCollapsed = useRef(collapsed)
  useLayoutEffect(() => {
    if (previousCollapsed.current !== collapsed && !matchMedia('(max-width:800px)').matches)
      (collapsed ? bar : side).current
        ?.querySelector<HTMLButtonElement>(collapsed ? '.expand' : '.collapse')
        ?.focus({ preventScroll: true })
    previousCollapsed.current = collapsed
  }, [collapsed])
  const [width, setWidth] = useState(228)
  const resize = (px: number) => setWidth(Math.max(200, Math.min(px, 312)))
  const side = useRef<HTMLElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!mobile) return
    const target = bar.current
    if (target) target.inert = true
    return () => {
      if (target) target.inert = false
      target?.querySelector<HTMLButtonElement>('.open-nav')?.focus({ preventScroll: true })
    }
  }, [mobile])
  const navLabel = mobile ? '关闭导航' : collapsed ? '展开侧栏' : '收起侧栏'
  const other = admin ? '返回工作台' : '管理后台'
  const sidebar = (
    <aside className="side" id="nav" ref={side} aria-label="侧栏">
      <div className="side-top">
        <Button
          ref={first}
          variant="quiet"
          title={admin ? '管理概览' : '工作台首页'}
          className="brand-button"
          onClick={() => go(admin ? 'admin' : 'home')}
        >
          <Brand compact={collapsed && !mobile} />
          {admin && <Tag className="admin-badge">Admin</Tag>}
          <span className="sr-only">{admin ? '管理概览' : '工作台首页'}</span>
        </Button>
        <IconButton className="collapse" label={navLabel} onClick={toggleNav}>
          {mobile ? <Icon name="X" size={17} /> : <Icon name="PanelLeft" size={17} />}
        </IconButton>
      </div>
      <div className="side-scroll">
        <Button
          className="nav-search"
          aria-label="搜索… ⌘ K"
          aria-keyshortcuts="Control+k Meta+k"
          title="搜索任务、项目或操作"
          onClick={() => openTool('palette')}
        >
          <Icon name="Search" size={17} />
          <span>搜索…</span>
          <kbd>⌘ K</kbd>
        </Button>
        <KijunMenu
          label="主导航"
          className="nav"
          itemClassName="nav-link"
          onNavigate={(target, e) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
            const entry = navItems.find(([p]) => link(p) === target)
            if (entry) {
              e.preventDefault()
              go(entry[0])
            }
          }}
          items={navItems.map(([p, symbol]) => {
            const label = p === 'home' || p === 'admin' ? '概览' : pages[p]
            const count = p === 'approvals' || p === 'changes' ? notify : 0
            return {
              href: link(p),
              label,
              title: label,
              current: p === page,
              icon: <Icon name={symbol} size={17} />,
              accessibleLabel: label + (count ? ' ' + count : '') + '，主导航',
              suffix: count ? <Badge label={label} count={count} subtle /> : null,
            }
          })}
        />
        <div className="sidebar-divider" />
        <nav aria-label="项目" className="nav projects">
          <div className="nav-heading">项目</div>
          {projects.map((p) => (
            <Button
              variant="quiet"
              className="nav-link"
              key={p}
              aria-label={p}
              title={p}
              aria-pressed={project === p}
              onClick={() => selectProject(project === p ? 'all' : p)}
            >
              <ProjectMark project={p} />
              <span>{p}</span>
              {project === p && <Icon name="ChevronRight" size={14} />}
            </Button>
          ))}
        </nav>
      </div>
      <div className="side-bottom nav">
        <Button
          variant="quiet"
          className="nav-link"
          aria-label={other}
          title={other}
          onClick={() => go(admin ? 'home' : 'admin')}
        >
          <Icon name="ArrowLeftRight" size={17} />
          <span>{collapsed && !mobile ? (admin ? '工作台' : '后台') : other}</span>
        </Button>
        <Button
          variant="quiet"
          className="nav-link"
          aria-label="设置"
          title="设置"
          onClick={() => openTool('settings')}
        >
          <Icon name="Settings2" size={17} />
          <span>设置</span>
        </Button>
      </div>
      {!collapsed && !mobile && (
        <ResizeHandle
          className="resize"
          label="调整侧栏宽度"
          controls="nav"
          min={200}
          max={312}
          value={width}
          defaultValue={228}
          onChange={resize}
        />
      )}
    </aside>
  )
  return (
    <div
      className={`shell ${collapsed ? 'narrow' : ''} ${mobile ? 'nav-open' : ''}`}
      style={{ '--sidebar-size': width + 'px' } as CSSProperties}
    >
      {!mobile && (
        <Button
          variant="primary"
          type="button"
          className="skip-workspace"
          onClick={() => bar.current?.querySelector('main')?.focus()}
        >
          跳至主内容
        </Button>
      )}
      {mobile ? (
        <Drawer
          title="侧栏"
          open
          variant="navigation"
          className="workspace-nav"
          customHeader
          initialFocus={first}
          dismissOnBackdrop={dismissOnBackdrop}
          onChange={(open) => {
            if (!open) closeNav()
          }}
        >
          {sidebar}
        </Drawer>
      ) : (
        sidebar
      )}
      <div className="work" ref={bar}>
        <header className="top">
          <div className="breadcrumb">
            <IconButton className="open-nav" label="打开导航" onClick={toggleNav}>
              <Icon name="Menu" size={17} />
            </IconButton>
            {collapsed && (
              <IconButton label="展开侧栏" className="expand" onClick={toggleNav}>
                <Icon name="PanelLeft" size={17} />
              </IconButton>
            )}
            {collapsed && admin && <Tag className="admin-badge rail-admin">Admin</Tag>}
            <div className="workspace">
              <span className="team-mark" aria-hidden="true" />
              <span>Orbit Labs</span>
            </div>
            <span className="slash" aria-hidden="true" />
            <Picker
              className="project-picker"
              value={project}
              onSelect={(v) => selectProject(v as Scope)}
              label={`选择项目，当前为${project === 'all' ? '全部项目' : project}`}
              width={222}
              options={(['all', ...projects] as Scope[]).map((p) => ({
                value: p,
                label: p === 'all' ? '全部项目' : p,
                icon: <ProjectMark project={p} size={16} />,
              }))}
            >
              {project !== 'all' && <ProjectMark project={project} size={17} />}
              <span>{project === 'all' ? '全部项目' : project}</span>
              <Icon name="ChevronsUpDown" size={15} />
            </Picker>
            {admin && (
              <Tag tone="danger" className="prod">
                PROD
              </Tag>
            )}
          </div>
          <div className="user-tools">
            <IconButton className="quick-search" label="搜索" onClick={() => openTool('palette')}>
              <Icon name="Search" size={17} />
            </IconButton>
            <IconButton label={dark ? '切换到浅色模式' : '切换到深色模式'} onClick={toggleTheme}>
              {dark ? <Icon name="Sun" size={17} /> : <Icon name="Moon" size={17} />}
            </IconButton>
            <IconButton
              label={admin ? `变更审核，${notify} 项待审核` : `通知，${notify} 项待审批`}
              className="notifications"
              onClick={() => openTool('inbox')}
            >
              <Icon name="Bell" size={17} />
              {notify > 0 && <i />}
            </IconButton>
            {account}
          </div>
        </header>
        {feedback}
        <main tabIndex={-1}>{children}</main>
      </div>
    </div>
  )
}
