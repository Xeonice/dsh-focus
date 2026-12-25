'use client'
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Button, IconButton, KijunMark } from './core.js'
import { Avatar, Badge, Tag } from './content.js'
import { Icon, type IconProps } from './general.js'
import { ResizeHandle } from './layout.js'
import { Dropdown, Menu, type DropdownProps } from './navigation.js'
import { Drawer } from './overlays.js'
import { useValue } from './shared.js'

export type AccountMenuProps = {
  /** 登录者姓名，始终用于入口的可访问名称。 */
  name: string
  /** 当前角色，只在菜单内显示完整文本。 */
  role?: string
  /** 图片不可用时显示的缩写。 */
  initials?: string
  /** 已获授权的头像地址。 */
  src?: string
  /** 通过主题令牌选取头像底色。 */
  tone?: 1 | 2 | 3
  /** 入口的操作名称，例如“切换身份”。 */
  actionLabel?: string
  /** 菜单中身份下方的简短说明。 */
  description?: string
  /** 可选身份与账户操作，操作项设置 action。不提供时只显示身份与关闭入口。 */
  items?: DropdownProps['items']
  /** 当前选中的身份标识。 */
  value?: string
  /** 将操作标识交回应用，组件不处理授权。 */
  onSelect?: (value: string) => void
}
/** 用头像作为唯一入口，打开后再显示姓名、角色与操作。 */
export function AccountMenu({
  name,
  role,
  initials,
  src,
  tone = 1,
  actionLabel = '账户菜单',
  description,
  items,
  value,
  onSelect,
}: AccountMenuProps) {
  const readOnly = !items?.some((item) => !item.disabled)
  return (
    <div className="ah-account" data-kijun-region="account" data-tone={tone}>
      <Dropdown
        fixed
        align="end"
        width={210}
        variant="quiet"
        className="ws-profile"
        label={(initials ? initials + ' ' : '') + name + '，' + actionLabel + (role ? '，' + role : '')}
        header={
          <div className="ah-account-info" data-kijun-region="identity">
            <strong>
              {name}
              {role && ' · ' + role}
            </strong>
            {description && <span>{description}</span>}
          </div>
        }
        items={
          readOnly ? [...(items ?? []), { label: '关闭菜单', value: '__close', action: true }] : (items ?? [])
        }
        value={value}
        onSelect={readOnly ? undefined : onSelect}
      >
        <Avatar name={name} src={src} initials={initials} />
      </Dropdown>
    </div>
  )
}

export type AppShellProps = {
  /** 当前组织或工作区名称。 */
  workspace: string
  /** 主导航的链接、图标、当前项和待处理计数。 */
  navigation: readonly {
    href: string
    label: string
    icon: IconProps['name']
    current?: boolean
    count?: number
  }[]
  /** 接管普通链接跳转，保留新标签和带修饰键点击。 */
  onNavigate?: (href: string) => void
  /** 点击字标返回首页。省略时字标只作标识。 */
  onHome?: () => void
  /** 共享的账户数据。匿名页面可省略。 */
  account?: AccountMenuProps
  /** 可切换的项目范围，首项表示全部范围。侧栏缺省使用项目首字，同首字的项目可传不同的 icon。也可传固定项目名。 */
  project?: string | { value: string; options: DropdownProps['items']; onChange: (value: string) => void }
  /** 用「生产」「预发」或 PROD、STAGING 等可独立识别的短标记。完整说明放在内容区。 */
  environment?: string
  /** 管理后台标记，与工作台共用同一外框。 */
  admin?: boolean
  /** 在后台与工作台间切换。 */
  onSwitch?: () => void
  /** 打开设置弹层。独立的设置页可作为 navigation 链接。 */
  onSettings?: () => void
  /** 打开应用搜索弹层。可通过应用快捷键调用同一回调。 */
  onSearch?: () => void
  /** 主题切换操作。传入当前主题以更新操作名称。 */
  onToggleTheme?: () => void
  /** 主题由应用根维护，此处仅用于说明切换方向。 */
  theme?: 'light' | 'dark'
  /** 通知的名称、未读数量和打开动作。 */
  notifications?: { label: string; count: number; onOpen: () => void }
  /** 自定义展开、收起和主题操作的可访问名称。 */
  labels?: { expand?: string; collapse?: string; theme?: string }
  /** 默认收起为 60px 导航轨。 */
  defaultCollapsed?: boolean
  /** 受控窄屏抽屉开关，与 onDrawerChange 配对。 */
  drawerOpen?: boolean
  /** 打开、关闭和恢复桌面宽度时通知应用。 */
  onDrawerChange?: (open: boolean) => void
  /** 是否允许点击导航蒙层关闭，默认允许。 */
  dismissOnBackdrop?: boolean
  /** 顶栏之后的全局反馈。 */
  feedback?: ReactNode
  /** 正文区域，直接放置页面内容，不要重复渲染主导航或 main。 */
  children: ReactNode
}

type ProjectOptions = Exclude<AppShellProps['project'], string | undefined>
function ProjectSwitcher({ project }: { project: ProjectOptions }) {
  const option = project.options.find((item) => item.value === project.value)
  const label = option?.label ?? project.value
  return (
    <Dropdown
      fixed
      width={222}
      variant="quiet"
      className="project-picker"
      value={project.value}
      items={project.options}
      label={'选择项目，当前为' + label}
      onSelect={project.onChange}
    >
      {project.options[0]?.value !== project.value && option?.icon}
      <span className="ah-project-name" data-kijun-region="project">
        {label}
      </span>
      <Icon name="ChevronsUpDown" size={15} />
    </Dropdown>
  )
}

/** 工作台和所有管理后台共用的应用外框。完整应用只挂载一次，已有宿主时只渲染内容。 */
export function AppShell({
  workspace,
  navigation,
  onNavigate,
  onHome,
  account,
  project,
  environment,
  admin = false,
  onSwitch,
  onSettings,
  onSearch,
  onToggleTheme,
  theme,
  notifications,
  labels,
  defaultCollapsed = true,
  drawerOpen,
  onDrawerChange,
  dismissOnBackdrop = true,
  feedback,
  children,
}: AppShellProps) {
  const id = useId()
  const [collapsed, collapse] = useState(defaultCollapsed)
  const [mobile, setMobile] = useValue(drawerOpen, false, onDrawerChange)
  const [width, resize] = useState(228)
  const side = useRef<HTMLElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const home = useRef<HTMLButtonElement>(null)
  const changed = useRef(false)
  const compact = collapsed && !mobile
  const other = admin ? '返回工作台' : '管理后台'
  const goHome = admin ? '管理概览' : '工作台首页'
  const close = () => {
    if (mobile) setMobile(false)
  }
  const toggle = () => {
    if (mobile) return close()
    changed.current = true
    collapse(!collapsed)
  }
  const run = (fn: () => void) => {
    close()
    fn()
  }
  useLayoutEffect(() => {
    const target = collapsed ? bar.current : side.current
    if (changed.current) {
      changed.current = false
      target
        ?.querySelector<HTMLButtonElement>(collapsed ? '.expand' : '.collapse')
        ?.focus({ preventScroll: true })
    }
  }, [collapsed])
  const update = useRef(setMobile)
  useLayoutEffect(() => {
    update.current = setMobile
  })
  // Closing the modal detaches its rail. Restore focus only after the
  // desktop rail has been committed, including an already expanded rail.
  const wasOpen = useRef(false)
  useLayoutEffect(() => {
    const main = bar.current!
    if (!mobile) {
      if (wasOpen.current) {
        wasOpen.current = false
        const desktop = main.ownerDocument.defaultView!.matchMedia('(min-width:801px)').matches
        const target = desktop
          ? collapsed
            ? main.querySelector<HTMLButtonElement>('.expand')
            : side.current?.querySelector<HTMLButtonElement>('.collapse')
          : main.querySelector<HTMLButtonElement>('.open-nav')
        target?.focus({ preventScroll: true })
      }
      return
    }
    wasOpen.current = true
    const media = main.ownerDocument.defaultView!.matchMedia('(min-width:801px)')
    const desktop = () => {
      if (media.matches) update.current(false)
    }
    main.inert = true
    media.addEventListener('change', desktop)
    desktop()
    return () => {
      media.removeEventListener('change', desktop)
      main.inert = false
    }
  }, [mobile, collapsed])
  const brand = (
    <span className="brand" data-kijun-region="brand">
      {compact ? <KijunMark width={24} height={21} /> : <KijunMark variant="wordmark" />}
      {admin && <Tag className="admin-badge">Admin</Tag>}
    </span>
  )
  const rail = (
    <aside className="side" data-kijun-region="rail" aria-label="侧栏" id={id} ref={side}>
      <div className="side-top">
        {onHome ? (
          <Button
            ref={home}
            variant="quiet"
            title={goHome}
            className="brand-button"
            onClick={() => run(onHome)}
          >
            {brand}
            <span className="ah-sr">{goHome}</span>
          </Button>
        ) : (
          brand
        )}
        {!compact && (
          <IconButton
            size="sm"
            className="icon-btn collapse"
            data-kijun-region="collapse"
            aria-controls={id}
            aria-expanded
            label={mobile ? '关闭导航' : (labels?.collapse ?? '收起导航')}
            onClick={toggle}
          >
            <Icon name={mobile ? 'X' : 'PanelLeft'} size={17} />
          </IconButton>
        )}
      </div>
      <div className="side-scroll">
        {onSearch && (
          <Button
            className="nav-search"
            data-kijun-region="appSearch"
            aria-haspopup="dialog"
            aria-label="搜索… ⌘ K"
            aria-keyshortcuts="Control+k Meta+k"
            title="搜索"
            onClick={() => run(onSearch)}
          >
            <Icon name="Search" size={17} />
            <span>搜索…</span>
            <kbd>⌘ K</kbd>
          </Button>
        )}
        <Menu
          label="主导航"
          className="nav"
          itemClassName="nav-link"
          items={navigation.map(({ label, href, icon, current, count }) => ({
            label,
            href,
            current,
            title: label,
            icon: <Icon name={icon} size={17} />,
            accessibleLabel: label + (count ? ' ' + count : '') + '，主导航',
            suffix: count ? <Badge label={label} count={count} subtle /> : null,
          }))}
          onNavigate={(href, e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return
            close()
            if (onNavigate) {
              e.preventDefault()
              onNavigate(href)
            }
          }}
        />
        {project && typeof project !== 'string' && project.options.length > 1 && (
          <>
            <div className="sidebar-divider" />
            <nav aria-label="项目" className="nav projects">
              <div className="nav-heading">项目</div>
              {project.options.slice(1).map((o) => (
                <Button
                  variant="quiet"
                  className="nav-link"
                  key={o.value}
                  aria-label={o.label}
                  title={o.label}
                  disabled={o.disabled}
                  aria-pressed={project.value === o.value}
                  onClick={() =>
                    run(() =>
                      project.onChange(project.value === o.value ? project.options[0].value : o.value),
                    )
                  }
                >
                  <span
                    className="ah-project-glyph"
                    aria-hidden="true"
                    data-initial={o.icon ? undefined : Array.from(o.label.trim())[0]?.toUpperCase()}
                  >
                    {o.icon}
                  </span>
                  <span>{o.label}</span>
                  {project.value === o.value && <Icon name="ChevronRight" size={14} />}
                </Button>
              ))}
            </nav>
          </>
        )}
      </div>
      {(onSwitch || onSettings) && (
        <div className="side-bottom nav">
          {onSwitch && (
            <Button
              variant="quiet"
              className="nav-link switch-app"
              aria-label={other}
              title={other}
              onClick={() => run(onSwitch)}
            >
              <Icon name="ArrowLeftRight" size={17} />
              <span>{compact ? (admin ? '工作台' : '后台') : other}</span>
            </Button>
          )}
          {onSettings && (
            <Button
              variant="quiet"
              className="nav-link"
              aria-label="设置"
              aria-haspopup="dialog"
              title="设置"
              onClick={() => run(onSettings)}
            >
              <Icon name="Settings2" size={17} />
              <span>设置</span>
            </Button>
          )}
        </div>
      )}
      {!mobile && !collapsed && (
        <ResizeHandle
          label="调整侧栏宽度"
          controls={id}
          className="resize"
          min={200}
          max={312}
          value={width}
          onChange={resize}
          defaultValue={228}
        />
      )}
    </aside>
  )
  return (
    <div
      className={`ah-app-shell shell ${compact ? 'narrow' : ''} ${mobile ? 'nav-open' : ''}`}
      data-kijun-region="app"
      style={{ '--kijun-width': width + 'px' } as CSSProperties}
    >
      {!mobile && (
        <Button
          variant="primary"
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
          initialFocus={onHome ? home : undefined}
          dismissOnBackdrop={dismissOnBackdrop}
          onChange={setMobile}
        >
          {rail}
        </Drawer>
      ) : (
        rail
      )}
      <div className="work" ref={bar}>
        <header className="top" data-kijun-region="header">
          <div className="breadcrumb">
            <IconButton
              className="icon-btn open-nav"
              size="sm"
              data-kijun-region="openNav"
              aria-haspopup="dialog"
              aria-expanded={mobile}
              label="打开导航"
              onClick={() => setMobile(true)}
            >
              <Icon name="Menu" size={17} />
            </IconButton>
            {collapsed && (
              <IconButton
                label={labels?.expand ?? '展开导航'}
                className="icon-btn expand"
                data-kijun-region="expand"
                aria-expanded={false}
                aria-controls={id}
                size="sm"
                onClick={toggle}
              >
                <Icon name="PanelLeft" size={17} />
              </IconButton>
            )}
            {compact && admin && <Tag className="admin-badge rail-admin">Admin</Tag>}
            <div className="workspace" title={workspace}>
              <span className="team-mark" aria-hidden="true" />
              <span>{workspace}</span>
            </div>
            {project && (
              <>
                <span className="slash" aria-hidden="true" />
                {typeof project === 'string' ? (
                  <span className="ah-project-name" data-kijun-region="project" title={project}>
                    {project}
                  </span>
                ) : (
                  <ProjectSwitcher project={project} />
                )}
              </>
            )}
            {environment && (
              <Tag tone={environment === 'PROD' ? 'danger' : 'neutral'} className="prod">
                <span title={environment}>{environment}</span>
              </Tag>
            )}
          </div>
          <div className="user-tools">
            {onSearch && (
              <IconButton
                className="icon-btn quick-search"
                data-kijun-region="mobileSearch"
                aria-haspopup="dialog"
                size="sm"
                label="搜索"
                onClick={onSearch}
              >
                <Icon name="Search" size={17} />
              </IconButton>
            )}
            {onToggleTheme && (
              <IconButton
                className="icon-btn"
                data-kijun-region="theme"
                size="sm"
                label={
                  labels?.theme ??
                  (theme ? (theme === 'dark' ? '切换到浅色模式' : '切换到深色模式') : '切换主题')
                }
                onClick={onToggleTheme}
              >
                <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={17} />
              </IconButton>
            )}
            {notifications && (
              <IconButton
                className="icon-btn notifications"
                data-kijun-region="notifications"
                size="sm"
                label={notifications.label}
                onClick={notifications.onOpen}
              >
                <Icon name="Bell" size={17} />
                {notifications.count > 0 && <i />}
              </IconButton>
            )}
            {account && <AccountMenu {...account} />}
          </div>
        </header>
        {feedback}
        <main tabIndex={-1} data-kijun-region="content">
          {children}
        </main>
      </div>
    </div>
  )
}
