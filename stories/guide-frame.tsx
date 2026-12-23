import type { ReactNode } from 'react'
import { GuideContext, type Mode } from '../src/guide/data'
import { bookPath } from '../src/guide/reference'
import { useGuideActions, useGuideSearch } from '../src/guide/useGuideActions'
import { Message } from '../src/system'
import css from '../src/guide/styles.css?inline'

export function GuideFrame({
  children,
  mode,
  setPart,
  search,
}: {
  children: ReactNode
  mode: Mode
  setPart?: (part?: string) => void
  search?: () => void
}) {
  const { notify, copy, message } = useGuideActions()
  useGuideSearch(window.parent !== window ? search : undefined)
  return (
    <GuideContext.Provider
      value={{
        mode,
        copy,
        notify,
        setPart,
        url: (to, theme = mode, live = false) => './' + bookPath(to, theme, live),
      }}
    >
      <style>{css}</style>
      <div className="rf-host fd-reader">
        <main className="g-main">{children}</main>
        <Message floating className="g-toast">
          {message}
        </Message>
      </div>
    </GuideContext.Provider>
  )
}
