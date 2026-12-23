import sceneLinks from '../workbench/product/scene-links.json'
import { createContext, useContext } from 'react'
import manifest from '../../component-manifest.json'
import catalog from '../../dist/catalog.json'
import scenes from '../workbench/product/scenes.json'
export type Mode = 'light' | 'dark'
export type Scene = { id: string; path: string; admin: boolean; label: string; help: string }
export type Kind = 'react' | 'pattern' | 'contract'
export type Item = {
  name: string
  title: string
  category: string
  kind: Kind
  scene: string
  purpose: string
  tokens: string[]
  composeWith?: string[]
  aliases?: string[]
  ant?: string
  storyId?: string
  anatomy: string[]
  states: string[]
  keyboard: string
  guidance: string
  avoid: string
  props?: [string, string, string][]
  example?: string
}
export type Token = {
  id: string
  name: string
  description: string
  type: string
  light: string
  dark: string
  lightRef: string | null
  darkRef: string | null
}
export type Pair = { fg: string; bg: string; light: number; dark: number; min: number }
export type Section = { key: string; label: string }
export type Chapter = { id: string; file: string; title: string; html: string; contents: Section[] }
type Catalog = {
  version: string
  tokens: Token[]
  contrast: Pair[]
  scenes: Scene[]
  components: Item[]
  definition: Record<Kind, string>
  workbench: { screens: Record<string, string>; css: string; rendered: Record<string, string[]> }
  docs: Chapter[]
  downloads: Record<string, string>
}
const attached = document.getElementById('catalog')?.textContent
export const db = {
  ...catalog,
  ...manifest,
  scenes,
  ...(attached
    ? JSON.parse(attached)
    : { docs: [], downloads: {}, workbench: { screens: {}, css: '', rendered: {} } }),
} as Catalog
export const tokens = new Map(db.tokens.map((t) => [t.name, t]))
export const sceneById = (id?: string) => db.scenes.find((s) => s.id === id) ?? db.scenes[0]
export const pageUrl = (s: Scene, mode: Mode) => 'index.html?theme=' + mode + '#/' + s.path
export const itemLink = (i: Item) => '#/' + (i.kind === 'react' ? 'components' : 'patterns') + '/' + i.name
export const pageTitle = (s: Scene) =>
  s.id === 'home' ? '工作台首页' : s.id === 'admin' ? '后台首页' : s.label
type GuideAPI = {
  mode: Mode
  rendered?: Record<string, string[]>
  previewScene?: (id: string) => void
  url?: (target: string, mode?: Mode, canvas?: boolean) => string
  /** The open section or CSF example stays addressable in either host. */
  setPart?: (part?: string) => void
  navigate?: (path: string) => void
  chapters?: Chapter[]
  copy: (value: string) => void
  notify: (msg: string) => void
}
export const GuideContext = createContext<GuideAPI>({ mode: 'light', copy: () => {}, notify: () => {} })
export const useGuide = () => useContext(GuideContext)

export function useLinks() {
  const { url, mode, navigate } = useGuide()
  return {
    link: (to: string, live = false) => (url ? { href: url(to, mode, live), target: '_top' } : { href: to }),
    product: (scene: Scene) => (url ? './bundle/preview/' + pageUrl(scene, mode) : pageUrl(scene, mode)),
    visit: (to: string) => (navigate ? navigate(to) : go(to)),
  }
}
export const go = (route: string) => {
  location.hash = route
}
export const path = () =>
  location.hash
    .slice(2)
    .split('/')
    .map((v) => {
      try {
        return decodeURIComponent(v)
      } catch {
        return v
      }
    })
export const links: Record<string, string[]> = sceneLinks
export const findItem = (name: string) => db.components.find((x) => x.name === name)!
export const icons = { size: 16 }
