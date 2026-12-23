import * as React from 'react'
import { Dialog, CommandSearch } from '@douglas-agent/kijun'

export type SearchResult = {
  id: string
  route: string
  title: string
  section: string
  aliases?: string[]
  text: string
}
export function matching(items: SearchResult[], value: string) {
  const query = value.trim().toLowerCase()
  if (!query) return items.filter((x) => !x.route.startsWith('tokens/') && !x.route.split('/')[2])
  const terms = query.split(/\s+/)
  return items
    .map((row) => {
      const title = row.title.toLowerCase()
      const exact = [row.id, title, row.route, ...(row.aliases ?? [])].some((t) => t.toLowerCase() === query)
      const words = [title, row.id, row.section, row.route, ...(row.aliases ?? [])].join(' ').toLowerCase()
      const body = row.text.toLowerCase()
      const scores: number[] = terms.map((q) =>
        title.startsWith(q) ? 6 : title.includes(q) ? 4 : words.includes(q) ? 3 : body.includes(q) ? 1 : 0,
      )
      return { row, score: exact ? 100 : scores.includes(0) ? 0 : scores.reduce((a, b) => a + b, 0) }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.row)
}

export function SearchDialog({
  items,
  choose,
  close,
  status,
}: {
  items: SearchResult[]
  choose: (entry: SearchResult) => void
  close: () => void
  status?: string
}) {
  const [text, write] = React.useState('')
  const field = React.useRef<HTMLInputElement | null>(null)
  const results = React.useMemo(() => matching(items, text), [items, text])
  const key = (r: SearchResult) => r.route + ':' + r.id
  const select = (result: SearchResult) => {
    close()
    choose(result)
  }
  return (
    <Dialog
      open
      dismissOnBackdrop
      title="搜索设计系统"
      closeLabel="关闭搜索"
      initialFocus={field}
      onClose={close}
    >
      <div className="g-find">
        <CommandSearch
          label="输入组件名或关键词"
          inputRef={field}
          hideLabel
          selectFirst
          value={text}
          onChange={write}
          placeholder="搜索规范、组件、Story ID 或令牌"
          items={results.map((r) => ({ id: key(r), label: r.title, detail: r.section }))}
          onSelect={(id) => {
            const result = results.find((r) => key(r) === id)
            if (result) select(result)
          }}
          empty={null}
        />
        <div className="g-find-note" role="status">
          {status ||
            (results.length
              ? results.length + ' 项结果 · 方向键选择，回车打开，Esc 关闭'
              : '没有匹配项，请尝试更短的关键词。')}
        </div>
      </div>
    </Dialog>
  )
}
