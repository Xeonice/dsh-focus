import { encodePart, referenceFor, routeForId } from '../src/guide/reference'
import { ReferenceTools } from './ReferenceTools'
import { addons, types } from 'storybook/manager-api'
import { appearance, themes } from './themes'

addons.setConfig({
  theme: themes[appearance()],
  sidebar: {
    // Keep existing URLs for clients that already link to a deployed Docs page.
    renderLabel: (item) => {
      if (/^kijun-[a-z0-9]/.test(item.id)) {
        if (item.type === 'docs') return 'Docs'
        if (item.id.endsWith('--default')) return 'Default'
      }
      return item.name
    },
  },
  layout: {
    panelPosition: 'right',
    rightPanelWidth: 354,
    navSize: 248,
    bottomPanelHeight: 280,
    recentVisibleSizes: { navSize: 248, bottomPanelHeight: 280, rightPanelWidth: 354 },
  },
  layoutCustomisations: {
    showPanel: (state, normal) =>
      /^(kijun|admin|foundation|flow|compose|review|integration)--/.test(state.storyId || '') ? false : normal,
  },
})
addons.register('kijun/appearance', (api) => {
  addons.add('kijun/docs', {
    type: types.TOOLEXTRA,
    title: '查阅设计系统',
    match: ({ viewMode }) => viewMode === 'docs' || viewMode === 'story',
    render: ReferenceTools,
  })
  api.on('kijun/open', (id: string) => {
    if (api.getData(id)) api.selectStory(id)
  })
  api.on('kijun/part', ({ id, part }: { id: string; part?: string }) => {
    const state = api.getUrlState()
    if (state.storyId !== id) return
    const route = routeForId(id)
    if (!route || (part && !referenceFor(route).entry?.parts?.includes(part))) return
    const encoded = encodePart(route, part)
    if (state.queryParams.kijunPart !== encoded)
      api.applyQueryParams({ kijunPart: encoded ?? null }, { replace: true })
  })
  window.addEventListener('popstate', () => api.emit('kijun/restore'))
  // A dev-server preparation message can omit args when they share an
  // object with initialArgs. Ask the preview for its current values once
  // after render, without replacing URL overrides or resetting state.
  const syncArgs = new Set<string>()
  api.on('storyPrepared', ({ id, args, initialArgs }) => {
    if (/^kijun-[a-z0-9]/.test(id) && !args && initialArgs) syncArgs.add(id)
    else syncArgs.delete(id)
  })
  api.on('storyRendered', (id: string) => {
    if (!syncArgs.delete(id)) return
    const entry = api.getData(id)
    if (entry?.type === 'story') api.updateStoryArgs(entry, {})
  })
  api.on('globalsUpdated', ({ globals }) => {
    const mode = appearance(globals.theme)
    api.setOptions({ theme: themes[mode] })
    try {
      sessionStorage.setItem('kijun.theme', mode)
    } catch {}
  })
})
