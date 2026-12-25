import type { ReactNode } from 'react'
import { AppShell, type IconProps, type AccountMenuProps } from '@douglas-agent/kijun'
import { isAdmin, pages, projects, type Page, type Scope } from './data'
import { ProjectMark } from './ui'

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
  setMobile: (open: boolean) => void
  mobile: boolean
  dismissOnBackdrop: boolean
  openTool: (tool: Tool) => void
  feedback?: ReactNode
  account: AccountMenuProps
  children: ReactNode
}

export function Shell(p: ShellProps) {
  const admin = isAdmin(p.page)
  const linksForPage = admin ? adminLinks : links
  const routes = new Map(linksForPage.map(([page]) => [p.link(page), page]))
  return (
    <AppShell
      workspace="Orbit Labs"
      navigation={linksForPage.map(([page, icon]) => ({
        icon,
        href: p.link(page),
        label: page === 'home' || page === 'admin' ? '概览' : pages[page],
        current: page === p.page,
        count: page === 'approvals' || page === 'changes' ? p.notify : undefined,
      }))}
      onNavigate={(href) => {
        const page = routes.get(href)
        if (page) p.go(page)
      }}
      onHome={() => p.go(admin ? 'admin' : 'home')}
      account={p.account}
      project={{
        value: p.project,
        onChange: (v) => p.selectProject(v as Scope),
        options: (['all', ...projects] as Scope[]).map((value) => ({
          label: value === 'all' ? '全部项目' : value,
          value,
          icon: <ProjectMark project={value} />,
        })),
      }}
      admin={admin}
      environment={admin ? 'PROD' : undefined}
      onSwitch={() => p.go(admin ? 'home' : 'admin')}
      onSettings={() => p.openTool('settings')}
      onSearch={() => p.openTool('palette')}
      theme={p.dark ? 'dark' : 'light'}
      onToggleTheme={p.toggleTheme}
      notifications={{
        label: admin ? '变更审核，' + p.notify + ' 项待审核' : '通知，' + p.notify + ' 项待审批',
        count: p.notify,
        onOpen: () => p.openTool('inbox'),
      }}
      labels={{ expand: '展开侧栏', collapse: '收起侧栏' }}
      drawerOpen={p.mobile}
      onDrawerChange={p.setMobile}
      dismissOnBackdrop={p.dismissOnBackdrop}
      feedback={p.feedback}
    >
      {p.children}
    </AppShell>
  )
}
