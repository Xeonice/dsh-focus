import { useLayoutEffect, useState } from 'react'
import { Collapse, Menu } from '@douglas-agent/kijun'
import { references, type Reference } from './reference'
import { records, toEntry } from './library/model'
import { useCurrentNavigation } from './useCurrentNavigation'

type Branch = {
  name: string
  pages: Reference[]
  groups: Map<string, Branch>
  routes: Set<string>
}

function branch(name: string): Branch {
  return { name, pages: [], groups: new Map(), routes: new Set() }
}

// The same navigation tree serves the desktop sidebar and the small-screen drawer.
// Read published Docs paths and the catalogue's display order, including aliases.
const tree = branch('')
function add(page: Reference, ...parents: string[]) {
  let node = tree
  for (const name of parents) {
    if (!node.groups.has(name)) node.groups.set(name, branch(name))
    node = node.groups.get(name)!
    node.routes.add(page.route)
  }
  node.pages.push(page)
}
for (const page of references.filter((p) => p.route.startsWith('design/')))
  add(page, ...page.mdx!.split('/').slice(0, -1))
for (const page of references.filter((p) => p.section === '组件')) add(page, '组件')
const byRoute = new Map(references.map((p) => [p.route, p]))
for (const item of records) add(byRoute.get(toEntry(item).slice(2))!, '组件', item.group)
for (const page of references.filter((p) => p.section === '设计基础')) add(page, page.section)
for (const page of references.filter((p) => p.route.startsWith('patterns/') && p.section !== '高级组合'))
  add(page, '业务模式', page.section)
for (const page of references.filter((p) => p.route.startsWith('pages/'))) add(page, '页面说明', page.section)
for (const page of references.filter((p) => p.route.startsWith('docs/'))) add(page, '手册')

type NavProps = { current: string; close?: () => void }
function Group({ node, current, close }: NavProps & { node: Branch }) {
  const active = node.routes.has(current)
  const [open, set] = useState(active)
  useLayoutEffect(() => {
    if (active) set(true)
  }, [active, current])
  return (
    <Collapse className="fd-nav-group" title={node.name} plain open={open} onChange={set}>
      {node.pages.length > 0 && (
        <Menu
          label={node.name}
          embedded
          onNavigate={close}
          items={node.pages.map(({ route, title }) => ({
            label: /^docs\/\d{2}$/.test(route) ? route.slice(5) + ' ' + title : title,
            href: '#/' + route,
            current: route === current,
          }))}
        />
      )}
      {[...node.groups.values()].map((child) => (
        <Group key={child.name} node={child} current={current} close={close} />
      ))}
    </Collapse>
  )
}

export function GuideNav({ current, close }: NavProps) {
  const root = useCurrentNavigation(current)
  return (
    <nav className="fd-nav" aria-label="设计规范目录" ref={root}>
      {[...tree.groups.values()].map((node) => (
        <Group key={node.name} node={node} current={current} close={close} />
      ))}
    </nav>
  )
}
