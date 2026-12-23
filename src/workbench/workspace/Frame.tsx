import { Icon, Avatar } from '@douglas-agent/kijun'
import { useState, useLayoutEffect } from 'react'
import { type Page } from '../data'
import { KijunHome, type QueueState } from '../Kijun'
import { Shell, type ShellProps } from '../Shell'
import { Picker } from '../ui'
import { parent } from '../product/App'
import { adminPage, Notice, useWorkspace } from '../product/common'
import { people, type Actor } from '../product/domain'
import { homeProps } from './model'
import { KijunPane } from './details'

function Account() {
  const { db, switchActor, settings } = useWorkspace()
  const who = people[db.actor]
  return (
    <Picker
      header={
        <div className="account">
          <strong>
            {db.actor} · {who.role}
          </strong>
          <span>切换演示身份</span>
        </div>
      }
      className="ws-profile"
      label={who.initials + ' ' + db.actor + '，切换身份，' + who.role}
      align="right"
      value={db.actor}
      width={210}
      options={[
        ...Object.entries(people).map(([label, o]) => ({ value: label, label, hint: o.role })),
        { value: 'settings', label: '工作区设置', icon: <Icon name="Settings2" size={16} />, action: true },
      ]}
      onSelect={(v) => {
        if (v === 'settings') return settings()
        switchActor(v as Actor)
      }}
    >
      <Avatar name={db.actor} initials={who.initials} />
    </Picker>
  )
}
export function Product({
  menu: mobile,
  setMenu: setMobile,
  content,
  selectScope,
  openSearch,
  count,
  feedback,
}: {
  menu: boolean
  setMenu: (v: boolean) => void
  content: React.ReactNode
  selectScope: (s: ShellProps['project']) => void
  openSearch: () => void
  count: number
  feedback?: React.ReactNode
}) {
  const kit = useWorkspace()
  const { page, scope, dark, toggle, go, write, notify, settings } = kit
  const [collapsed, collapse] = useState(true)
  const admin = adminPage(page)
  const [views, remember] = useState<Record<string, QueueState>>({})
  const viewKey = [kit.db.actor, scope, page].join(':')
  useLayoutEffect(() => {
    remember({})
  }, [scope, kit.db.actor])
  const isHome = page === 'home' || page === 'admin'
  const create = () =>
    write ? go(admin ? 'add' : 'new') : notify('观察者仅可查看。请通过账户菜单切换为所有者或管理员。')
  const common: Omit<ShellProps, 'children'> = {
    page: (parent[page] || page) as Page,
    link: kit.link,
    go: (p) => {
      setMobile(false)
      go(p)
    },
    project: scope,
    selectProject: selectScope,
    notify: count,
    dark,
    toggleTheme: toggle,
    collapsed,
    toggleNav: () => {
      if (matchMedia('(max-width:800px)').matches) setMobile(!mobile)
      else collapse(!collapsed)
    },
    mobile,
    dismissOnBackdrop: kit.dismissOnBackdrop,
    closeNav: () => setMobile(false),
    openTool: (key) => {
      setMobile(false)
      if (key === 'inbox') go(admin ? 'changes' : 'approvals')
      else if (key === 'palette') openSearch()
      else settings()
    },
    account: <Account />,
    feedback,
  }
  const pane = ['run', 'route', 'event', 'edit', 'new', 'add'].includes(page)
  return (
    <Shell {...common}>
      {isHome ? (
        <>
          {!write && <Notice>正在使用观察者身份。可通过账户菜单切换身份。</Notice>}
          <KijunHome
            key={viewKey}
            {...homeProps(kit, create)}
            view={views[viewKey]}
            updateView={(patch) =>
              remember((previous) => ({ ...previous, [viewKey]: { ...previous[viewKey], ...patch } }))
            }
          />
        </>
      ) : (
        <div className={'ws-body app-shell' + (pane ? ' ws-split' : '')} data-scene={page}>
          {pane && <KijunPane key={kit.db.actor + scope} />}
          <div className="ws-page">{content}</div>
        </div>
      )}
    </Shell>
  )
}
