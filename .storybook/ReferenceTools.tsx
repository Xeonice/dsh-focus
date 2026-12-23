import { navigationStyles } from './manager-navigation'
import * as React from 'react'
import { useGlobals, useStorybookApi, useStorybookState } from 'storybook/manager-api'
import { Icon, Link, Button } from '@dsh/focus'
import manifest from '../component-manifest.json'
import palette from '../dist/catalog.json'
import { appearance } from './themes'
import { SearchDialog, type SearchResult } from '../src/guide/Search'
import { partFor, referenceFor, routeForId, readingPath, bookPath, fullPath } from '../src/guide/reference'
import extra from './generated/extra.json'

const version = manifest.version
const fallback: Record<string, string> = {
  '业务模式-扩展约定--使用规范': 'patterns/BulkActionBar',
  '业务模式-操作指南--使用规范': 'patterns/AppShell',
  'integration--task-inbox-example': 'docs/08',
  ...Object.fromEntries(extra.map((x) => [x.id, x.route])),
  ...Object.fromEntries(
    manifest.components.flatMap((i) => (i.additionalStories ?? []).map((id) => [id, 'patterns/' + i.name])),
  ),
}
export function ReferenceTools() {
  const api = useStorybookApi()
  const { storyId, viewMode } = useStorybookState()
  const [globals] = useGlobals()
  const mode = appearance(globals.theme)
  const color = (key: string) => palette.tokens.find((t) => t.name === '--ah-' + key)![mode]
  const base = routeForId(storyId) ?? fallback[storyId]
  const { entry, route, part } = referenceFor(base ?? 'design/introduce')
  const value = api.getQueryParam('focusPart')
  const selection = entry?.id === storyId ? partFor(entry, value) : undefined
  const current = fullPath(route, part ?? selection)
  React.useEffect(() => {
    if (!storyId || !value || selection || !api.getData(storyId)) return
    // During a transition wait until the manager and address bar agree.
    const here = new URLSearchParams(location.search).get('path')
    if (here?.split('/').at(-1) === storyId) api.applyQueryParams({ focusPart: null }, { replace: true })
  }, [api, storyId, selection, value])
  const [visible, show] = React.useState(false)
  const [index, setIndex] = React.useState<SearchResult[]>([])
  const [status, setStatus] = React.useState('')
  const open = React.useCallback(async () => {
    show(true)
    if (index.length) return
    setStatus('正在检索文档…')
    try {
      const res = await fetch('./bundle/focus-search.json')
      if (!res.ok) throw Error('search')
      setIndex(await res.json())
      setStatus('')
    } catch {
      setStatus('索引加载失败，关闭后重新打开可重试。')
    }
  }, [index])
  React.useEffect(() => {
    api.on('dsh/search', open)
    return () => {
      api.off('dsh/search', open)
    }
  }, [api, open])
  function choose(result: SearchResult) {
    const dest = referenceFor(result.route)
    if (dest.part) {
      location.assign(bookPath(result.route, mode))
    } else api.selectStory(result.id)
  }
  return (
    <div className="dsh-tools" data-theme={mode} data-view={viewMode}>
      <Button
        size="sm"
        aria-label="搜索文档"
        aria-keyshortcuts="Meta+K Control+K"
        aria-haspopup="dialog"
        onClick={open}
        title="搜索设计规范与组件"
      >
        <Icon name="Search" size={15} />
        <span className="dsh-search-label">搜索规范</span>
      </Button>
      <Link
        variant="inline"
        href={readingPath(current, mode)}
        title={routeForId(storyId) ? '在阅读版中查看本页' : '在阅读版中查看相关章节'}
        className="dsh-reader"
        aria-label={routeForId(storyId) ? '在阅读版中查看本页' : '在阅读版中查看相关章节'}
      >
        <Icon name="BookOpen" size={15} />
        <span>阅读版</span>
      </Link>
      <Button
        size="sm"
        variant="primary"
        title={'查看版本记录 v' + version}
        aria-label={'版本记录 ' + version}
        onClick={() => api.selectStory('手册-版本记录--使用规范')}
      >
        <Icon name="History" className="dsh-history-icon" size={14} />
        <span className="dsh-version-label">v{version}</span>
      </Button>
      {visible && <SearchDialog items={index} choose={choose} close={() => show(false)} status={status} />}
      <style>{`
 ${navigationStyles(color)}
 .dsh-tools,.dsh-reader{display:flex;align-items:center;gap:6px}
 .dsh-tools{margin-inline:4px}
 .dsh-tools[data-view=docs] > :is(.ah-button,.dsh-reader){min-height:34px}
 .dsh-tools[data-view=docs]>.ah-button[aria-haspopup=dialog]{color:${color('text-muted')};box-shadow:inset 0 0 0 1px ${color('border-default')}}
 .dsh-tools>.ah-button,.dsh-reader{flex:none;min-height:28px;height:28px;padding-inline:9px}
 .dsh-tools>.ah-button>.ah-button-label{gap:6px}
 .dsh-tools .ah-dialog{width:min(580px,94vw);max-height:80dvh}
 .dsh-tools .ah-field{min-width:0}
 .dsh-tools .ah-dialog-body{gap:var(--ah-space-12)}
 .dsh-tools :is(button,a):focus-visible{outline:2px solid ${color('focus-ring')};outline-offset:1px}
 .dsh-tools svg{flex:none}
 .dsh-tools .dsh-history-icon{display:none}
 .dsh-reader{font-size:13px;text-decoration:none;font-weight:500;color:${color('text-primary')};border-radius:6px}
 .dsh-reader:hover{background:${color('bg-hover')}}
 .sb-bar:has(.dsh-tools){container:focus-tools/inline-size}
 @container focus-tools (max-width:620px){.dsh-search-label{display:none}}
 @container focus-tools (max-width:880px){.dsh-tools[data-view=story] .dsh-search-label{display:none}}
 @container focus-tools (max-width:486px){
  [role=toolbar] > div:has(>.dsh-tools[data-view=story]){display:contents}
  .dsh-tools[data-view=story]{flex:none;position:sticky;inset-inline-end:0;z-index:1;isolation:isolate;background:${color('bg-surface')};box-shadow:-6px 0 0 ${color('bg-surface')}}
 }
 @container focus-tools (max-width:170px){.dsh-tools[data-view=story] button[title^='查看版本']{display:none}}
 @container focus-tools (max-width:620px){.dsh-tools .dsh-history-icon{display:block}.dsh-version-label,.dsh-reader span{display:none}[role=toolbar]:has(.dsh-tools){gap:4px}.dsh-tools{gap:2px;margin-inline:0}.dsh-tools>.ah-button,.dsh-reader{padding-inline:6px}}
 `}</style>
    </div>
  )
}
