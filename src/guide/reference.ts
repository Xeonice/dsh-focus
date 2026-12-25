import source from '../../.storybook/generated/routes.json'
import type { Mode } from './data'

export type Reference = {
  route: string
  id: string
  title: string
  mdx?: string
  section: string
  canvas?: string
  parts?: string[]
  prefix?: string
}
export const references: Reference[] = source
const routes = new Map(references.map((r) => [r.route, r]))
const reverse = new Map<string, string>()
for (const item of references) {
  reverse.set(item.id, item.route)
  if (item.canvas) reverse.set(item.canvas, item.route)
  // Each Canvas retains the matching component variant on return.
  if (item.route.startsWith('components/')) {
    for (const id of item.parts ?? []) reverse.set(id, item.route + '/' + id)
  }
}
export function referenceFor(path: string) {
  const raw = path.replace(/^#\//, '').replace(/^patterns\/(AppShell|QueryTable)$/, 'patterns/$1Example')
  const [kind, name] = raw.split('/')
  const route =
    kind === 'tokens'
      ? 'tokens'
      : raw === 'pages'
        ? 'pages/home'
        : raw === 'patterns'
          ? 'patterns/AppShellExample'
          : raw === 'design'
            ? 'design/introduce'
            : [kind, name].filter(Boolean).join('/')
  const entry = routes.get(route)
  const part = raw.slice(route.length + 1)
  return { entry, route, part: entry?.parts?.includes(part) ? part : undefined }
}
export const routeForId = (id: string) => reverse.get(id)
export const fullPath = (route: string, part?: string) => (part ? route + '/' + part : route)
// Storybook keeps custom query parameters while navigating. Scope a
// subsection to its chapter so that two s1 headings can never collide.
export function encodePart(route: string, part?: string) {
  if (!part) return undefined
  return (routes.get(route)?.prefix ?? '') + part
}
export function partFor(entry: Reference | undefined, value?: string | null) {
  if (!value || !entry?.parts) return undefined
  return entry.parts.find((p) => encodePart(entry.route, p) === value)
}
export function storyPath(id: string, mode: Mode, part?: string) {
  return (
    '?path=/' +
    (id.endsWith('--使用规范') ? 'docs' : 'story') +
    '/' +
    id +
    '&globals=theme:' +
    mode +
    (part ? '&kijunPart=' + encodeURIComponent(part) : '')
  )
}
export function bookPath(path: string, mode: Mode, live = false) {
  const { entry, part } = referenceFor(path)
  if (!entry) throw Error('Unknown Kijun reference: ' + path)
  const id = live
    ? ((part && /^kijun-[a-z0-9]/.test(part) && part.includes('--') ? part : undefined) ??
      entry.canvas ??
      entry.id)
    : entry.id
  return storyPath(id, mode, live ? undefined : encodePart(entry.route, part))
}
export function readingPath(path: string, mode: Mode) {
  return './bundle/preview/spec.html?theme=' + mode + '#/' + path
}
// The HTTP companion is served relative to the same Storybook (including a
// deployment prefix). A downloaded file must not assume a localhost server.
export function bookRoot() {
  if (!/^https?:$/.test(location.protocol) || !location.pathname.endsWith('/bundle/preview/spec.html')) return
  return new URL('../../', location.href).href
}
