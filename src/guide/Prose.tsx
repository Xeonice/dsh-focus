import { createElement, useMemo, type ReactNode } from 'react'
import { Link, Checkbox, DataTable } from '@douglas-agent/kijun'
import { useGuide, useLinks } from './data'
import { CopyBlock } from './CopyBlock'

// Render the local Markdown snapshot with the same components as the illustrated
// chapters. Only prose elements pass through, including link and code semantics.
const prose = new Set([
  'p',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'code',
  's',
  'del',
  'blockquote',
  'kbd',
  'sup',
  'sub',
  'span',
  'div',
])
const children = (node: Node): ReactNode => Array.from(node.childNodes, renderNode)

function DocumentTable({ table }: { table: HTMLTableElement }) {
  const headers = Array.from(table.tHead?.rows[0]?.cells ?? [])
  const rows = Array.from(table.tBodies[0]?.rows ?? [])
  let heading = table.parentElement?.previousElementSibling
  while (heading && !heading.matches('h2,h3')) heading = heading.previousElementSibling
  const caption = heading?.textContent || headers.map((th) => th.textContent).join('、')
  return (
    <DataTable<HTMLTableRowElement>
      caption={caption}
      rows={rows}
      rowKey={(r) => String(r.rowIndex)}
      columns={headers.map((header, i) => ({
        label: header.textContent,
        key: String(i),
        rowHeader: i === 0,
        cell: (row) => (row.cells[i] ? children(row.cells[i]) : null),
      }))}
    />
  )
}

function ReferenceLink({ node }: { node: HTMLAnchorElement }) {
  const { link } = useLinks()
  const { url, mode } = useGuide()
  const href = node.getAttribute('href') ?? ''
  if (href.startsWith('#/'))
    return (
      <Link variant="inline" {...link(href)}>
        {children(node)}
      </Link>
    )
  if (url && /^(?:\.\.\/|index\.html)/.test(href)) {
    const path = href.startsWith('../') ? href.slice(3) : 'preview/' + href
    const ref = new URL('./bundle/' + path, document.baseURI)
    if (/\.(md|css|tsx?)$/.test(ref.pathname)) ref.pathname += '.html'
    if (ref.pathname.endsWith('.html')) ref.searchParams.set('theme', mode)
    return (
      <Link variant="inline" href={ref.href} target="_blank" rel="noopener">
        {children(node)}
      </Link>
    )
  }
  return (
    <Link variant="inline" href={href} target={node.target || undefined} rel={node.rel || undefined}>
      {children(node)}
    </Link>
  )
}

function renderNode(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (!(node instanceof HTMLElement)) return null
  const tag = node.localName
  if (node.classList.contains('doc-table')) return children(node)
  if (node instanceof HTMLTableElement) return <DocumentTable table={node} key={key} />
  if (tag === 'pre') {
    const lang = node.querySelector('code')?.className.replace(/^language-/, '')
    return (
      <CopyBlock key={key} lang={lang?.toUpperCase() || '示例'} code={node.textContent.replace(/\n$/, '')} />
    )
  }
  if (tag === 'li' && node.firstElementChild instanceof HTMLInputElement) {
    return (
      <li key={key}>
        <Checkbox disabled checked={node.firstElementChild.checked} label={node.textContent.trim()} />
      </li>
    )
  }
  if (node instanceof HTMLAnchorElement) return <ReferenceLink node={node} key={key} />
  if (tag === 'br' || tag === 'hr') return createElement(tag, { key })
  if (prose.has(tag)) return createElement(tag, { key, id: node.id || undefined }, children(node))
  return null
}

export function Prose({ html }: { html: string }) {
  const body = useMemo(() => children(new DOMParser().parseFromString(html, 'text/html').body), [html])
  return <div className="g-prose">{body}</div>
}
