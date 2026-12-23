import { useContext, useLayoutEffect, useState, type MouseEvent } from 'react'
import { DocsContext } from '@storybook/addon-docs/blocks'
import { Content } from '../src/guide/Content'
import { GuideContext, type Mode } from '../src/guide/data'
import { useGuideActions, useGuideSearch } from '../src/guide/useGuideActions'
import { Message } from '@douglas-agent/kijun'
import type { Runtime } from '../src/guide/Examples'
import { bookPath, referenceFor, fullPath, partFor } from '../src/guide/reference'
import chapters from './generated/handbook.json'
import rendered from './generated/page-usage.json'
import { ThemeContext } from './Docs'
import css from '../src/guide/styles.css?inline'

// A Docs page may run through the manager or directly via iframe.html.
// Only accept an anchor registered for the mounted page, never one retained
// in the manager from a previous Docs entry.
function initialPart(route: string) {
  const entry = referenceFor(route).entry!
  const read = (q: URLSearchParams) => {
    if (q.get('path') !== '/docs/' + entry.id && q.get('id') !== entry.id) return
    return partFor(entry, q.get('kijunPart'))
  }
  try {
    return (
      read(new URLSearchParams(window.parent.location.search)) ?? read(new URLSearchParams(location.search))
    )
  } catch {
    return read(new URLSearchParams(location.search))
  }
}

export function Reading({ route, runtime }: { route: string; runtime?: Runtime }) {
  const mode = useContext(ThemeContext)
  const { channel } = useContext(DocsContext)
  const { copy, notify, message } = useGuideActions()
  useGuideSearch(window.parent !== window ? () => channel.emit('kijun/search') : undefined)
  const [part, select] = useState(() => initialPart(route))
  const entry = referenceFor(route).entry!
  const url = (path: string, theme: Mode = mode, live = false) =>
    new URL('./' + bookPath(path, theme, live), document.baseURI).href
  function setPart(next?: string) {
    if (next && !entry.parts?.includes(next)) return
    select(next)
    channel.emit('kijun/part', { id: entry.id, part: next })
  }
  function open(href: string) {
    const target = new URL(href, document.baseURI)
    const path = target.searchParams.get('path')
    if (!path || !/^\/(docs|story)\//.test(path) || target.origin !== location.origin) return false
    const id = path.split('/').at(-1)!
    if (id === entry.id) {
      setPart(partFor(entry, target.searchParams.get('kijunPart')))
      return true
    }
    // Keep live Controls, the selected theme and the native navigation stack
    // when a reference opens another page in the manager.
    if (window.parent === window || target.searchParams.has('kijunPart')) window.open(target.href, '_top')
    else channel.emit('kijun/open', id)
    return true
  }
  function follow(e: MouseEvent) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return
    const a = (e.target as Element).closest('a')
    if (a?.target === '_top' && open(a.href)) e.preventDefault()
  }
  useLayoutEffect(() => {
    const update = () => select(initialPart(route))
    channel.on('kijun/restore', update)
    return () => {
      channel.off('kijun/restore', update)
    }
  }, [channel, route])
  return (
    <GuideContext.Provider
      value={{ mode, copy, notify, chapters, rendered, url, setPart, navigate: (to) => open(url(to)) }}
    >
      <div
        className="rf-host fd-reader sb-unstyled"
        data-theme={mode}
        data-route={fullPath(route, part)}
        onClick={follow}
      >
        <style>{css}</style>
        <div className="g-main" role="main">
          <Content route={route} part={part} runtime={runtime} />
        </div>
        <Message floating className="g-toast">
          {message}
        </Message>
      </div>
    </GuideContext.Provider>
  )
}
