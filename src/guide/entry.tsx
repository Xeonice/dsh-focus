import { createRoot } from 'react-dom/client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Icon,
  Link,
  Drawer,
  Message,
  KijunMark,
  IconButton,
  Button,
  Typography as Text,
} from '@douglas-agent/kijun'
import { db, go, GuideContext, pageUrl, path, sceneById, type Mode } from './data'
import { useGuideActions, useGuideSearch } from './useGuideActions'
import { Content } from './Content'
import { SearchDialog } from './Search'
import search from '../../.storybook/generated/search.json'
import { bookPath, bookRoot, fullPath, referenceFor } from './reference'
import { portable } from './library/Portable'
import { GuideNav } from './Nav'
import { topicFor } from './design/model'

function readRoute() {
  const [name, requested, variant] = path()
  const id = name === 'components' && requested === 'DshMark' ? 'KijunMark' : requested
  const part =
    name === 'components'
      ? variant?.replace(/^focus-(?=[a-z0-9]+--)/, 'kijun-').replace(/^kijun-dshmark--/, 'kijun-kijunmark--')
      : variant
  const { entry, part: section } = referenceFor([name, id, part].filter(Boolean).join('/'))
  const route = entry?.route ?? 'design/introduce'
  const [key, selected = ''] = route.split('/')
  return { route, key, id: selected, section }
}
function Site() {
  const [{ route, key, id, section }, setPath] = useState(readRoute)
  const [mode, theme] = useState<Mode>(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  const [modal, open] = useState<'search' | 'menu' | null>(null)
  const { message, copy, notify } = useGuideActions()
  useGuideSearch(() => open('search'))
  const [collapsed, collapse] = useState(false)
  const [layoutScene, previewScene] = useState('home')
  const main = useRef<HTMLElement>(null)
  const close = () => open(null)
  const ctx = useMemo(
    () => ({
      mode,
      copy,
      notify,
      previewScene,
      setPart: (part?: string) => {
        const hash = '#/' + fullPath(route, part)
        if (location.hash === hash) return
        try {
          history.replaceState(history.state, '', hash)
          setPath(readRoute())
        } catch {
          location.hash = hash
        }
      },
    }),
    [mode, copy, notify, route],
  )
  const root = bookRoot()
  const native = bookPath(fullPath(route, section), mode)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode
  }, [mode])
  function toggle() {
    const next = mode === 'light' ? 'dark' : 'light'
    const url = new URL(location.href)
    url.searchParams.set('theme', next)
    theme(next)
    try {
      history.replaceState(null, '', url)
      sessionStorage.setItem('kijun.theme', next)
    } catch {}
  }
  const topic = key === 'design' ? topicFor(id) : undefined
  const sample =
    topic?.id === 'layout'
      ? layoutScene
      : (topic?.sections.find((part) => part.figure?.startsWith('screen:'))?.figure?.slice(7) ??
        topic?.related.find((r) => r.to.startsWith('pages/'))?.to.slice(6))
  const scene =
    key === 'patterns' && id === 'CommandPalette'
      ? { ...sceneById('tasks'), path: 'tasks?palette=1' }
      : sceneById(
          key === 'pages'
            ? id
            : key === 'components' || key === 'patterns'
              ? db.components.find((i) => i.name === id)?.scene
              : (sample ?? (key === 'docs' && id === '06' ? 'admin' : 'home')),
        )
  const title = referenceFor(route).entry?.title
  useLayoutEffect(() => {
    document.title = (title || '页面示例') + ' · Kijun 设计系统'
    main.current?.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [route, title])
  useEffect(() => {
    const route = () => {
      setPath(readRoute())
      open(null)
    }
    window.addEventListener('hashchange', route)
    return () => {
      window.removeEventListener('hashchange', route)
    }
  }, [])
  return (
    <GuideContext.Provider value={ctx}>
      <div className={'g-app fd-reader' + (collapsed ? ' g-fold' : '')}>
        <Link
          variant="inline"
          className="g-skip"
          href="#g-main"
          onClick={(e) => {
            e.preventDefault()
            main.current?.focus()
          }}
        >
          跳至正文
        </Link>
        <header className="g-top">
          <div className="g-identity">
            <IconButton className="g-mobile-toggle" label="打开导航" onClick={() => open('menu')}>
              <Icon name="Menu" size={19} />
            </IconButton>
            <Link variant="inline" className="g-brand" href="#/design/introduce">
              <KijunMark variant="wordmark" label="Kijun" />
              <span>设计系统</span>
            </Link>
            <Link variant="inline" className="g-version" href="#/docs/history">
              v{db.version}
            </Link>
            <IconButton
              className="g-fold-toggle"
              size="sm"
              label={collapsed ? '展开侧栏' : '收起侧栏'}
              aria-expanded={!collapsed}
              onClick={() => collapse(!collapsed)}
            >
              <Icon name="PanelLeft" size={16} />
            </IconButton>
          </div>
          <div className="g-actions">
            <div className="g-search-wrap">
              <Button
                className="g-search"
                size="sm"
                aria-label="搜索规范"
                aria-keyshortcuts="Meta+K Control+K"
                aria-haspopup="dialog"
                onClick={() => open('search')}
              >
                <Icon name="Search" size={16} />
                <span>搜索规范</span>
              </Button>
              <kbd aria-hidden="true">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
            </div>
            <IconButton label={mode === 'light' ? '切换深色' : '切换浅色'} onClick={toggle}>
              {mode === 'light' ? <Icon name="Moon" size={18} /> : <Icon name="Sun" size={18} />}
            </IconButton>
            {root ? (
              <Link
                variant="inline"
                className="g-book"
                href={root + native}
                aria-label="在 Storybook 中查看本页"
                title="在 Storybook 中查看本页"
              >
                <Icon name="BookOpen" size={16} />
                <span>Storybook</span>
              </Link>
            ) : (
              <Button
                variant="quiet"
                size="sm"
                className="g-book"
                title="离线阅读 · 复制对应 Storybook 路径"
                aria-label="复制 Storybook 路径"
                onClick={() => copy(native)}
              >
                <Icon name="BookOpen" size={16} />
                <span>Storybook 路径</span>
              </Button>
            )}
            <Text as="a" action href={pageUrl(scene, mode)} className="g-product" target="_blank">
              打开原型 <Icon name="ArrowUpRight" size={15} />
            </Text>
          </div>
        </header>
        <aside className="g-sidebar">{modal !== 'menu' && <GuideNav current={route} />}</aside>
        <main className="g-main" ref={main} id="g-main" tabIndex={-1}>
          <Content
            route={route}
            part={section}
            runtime={key === 'components' && id && id !== 'coverage' ? portable(id) : undefined}
          />
        </main>
      </div>
      {modal === 'search' && (
        <SearchDialog items={search} close={close} choose={(row) => go('#/' + row.route)} />
      )}
      {modal === 'menu' && (
        <Drawer dismissOnBackdrop open placement="start" title="导航" onChange={close}>
          <GuideNav current={route} close={close} />
        </Drawer>
      )}
      <Message floating className="g-toast">
        {message}
      </Message>
    </GuideContext.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<Site />)
