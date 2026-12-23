import { useArgs, useRef } from 'storybook/preview-api'
import type { Preview } from '@storybook/react-vite'
import { useLayoutEffect, lazy, type ReactNode, Suspense } from 'react'
import type { DocsContainerProps } from '@storybook/addon-docs/blocks'
import '../src/system/styles.css'
import './preview.css'
import { exampleInputs, publicProps, structured } from '../stories/guidance'

const ComponentReference = lazy(() => import('./ComponentReference'))
const Docs = lazy(() => import('./Docs'))
const DocPre = lazy(() => import('./Docs').then((m) => ({ default: m.DocPre })))
const DocLink = lazy(() => import('./Docs').then((m) => ({ default: m.DocLink })))

function Surface({ mode, children, frame }: { mode: 'light' | 'dark'; children: ReactNode; frame: string }) {
  useLayoutEffect(() => {
    if (document.body.classList.contains('sb-show-docs')) return
    const root = document.documentElement
    const old = { mode: root.dataset.theme, lang: root.lang }
    root.dataset.theme = mode
    root.lang = 'zh-CN'
    return () => {
      root.lang = old.lang
      if (old.mode) root.dataset.theme = old.mode
      else delete root.dataset.theme
    }
  }, [mode])
  return (
    <div data-theme={mode} data-surface={frame}>
      {children}
    </div>
  )
}

const preview: Preview = {
  beforeAll() {
    // A manually opened Canvas must start with the same data as Docs. Storybook
    // 11 uses the iframe's embed flag for autoplay. Vitest runs play separately.
    if (typeof window === 'undefined' || !window.location.pathname.endsWith('/iframe.html')) return
    const url = new URL(window.location.href)
    if (url.searchParams.has('embed')) return
    url.searchParams.set('embed', 'true')
    window.history.replaceState(window.history.state, '', url)
  },
  argTypesEnhancers: [
    ({ id, argTypes, parameters }) => {
      const inputs = exampleInputs(id)
      if (!inputs) return argTypes
      const props = { ...argTypes }
      for (const name of [...publicProps(parameters.kijun?.name), ...Object.keys(props)]) {
        if (!Object.hasOwn(inputs, name) && !structured.test(name))
          props[name] = { ...(props[name] ?? { name }), control: false }
      }
      return props
    },
  ],
  globalTypes: {
    theme: {
      description: '切换 Kijun 工作台与管理后台的外观',
      toolbar: {
        title: '主题',
        icon: 'paintbrush',
        dynamicTitle: true,
        items: [
          { value: 'light', title: '浅色', icon: 'sun' },
          { value: 'dark', title: '深色', icon: 'moon' },
        ],
      },
    },
  },
  initialGlobals: { theme: 'light' },
  parameters: {
    layout: 'fullscreen',
    // Set both roots. Addon Docs and its embedded stories otherwise each default to English.
    htmlLang: 'zh-CN',
    docs: {
      lang: 'zh-CN',
      components: { a: DocLink, pre: DocPre },
      page: () => (
        <Suspense fallback={<div role="status">正在载入组件…</div>}>
          <ComponentReference />
        </Suspense>
      ),
      container: (props: DocsContainerProps) => (
        <Suspense fallback={<div role="status">正在载入规范…</div>}>
          <Docs {...props} />
        </Suspense>
      ),
    },
    controls: {
      expanded: false,
      exclude: structured,
    },
    backgrounds: { disable: true },
    a11y: { test: 'error' },
    viewport: {
      options: {
        desk: { name: '桌面 · 1440', styles: { width: '1440px', height: '900px' } },
        laptop: { name: '笔记本 · 1280', styles: { width: '1280px', height: '800px' } },
        tablet: { name: '平板 · 1024', styles: { width: '1024px', height: '768px' } },
        phone: { name: '手机 · 390', styles: { width: '390px', height: '844px' }, type: 'mobile' },
        narrow: { name: '最小宽度 · 320', styles: { width: '320px', height: '812px' }, type: 'mobile' },
      },
    },
  },
  decorators: [
    (Story, ctx) => {
      // Reflect a direct selection back into Docs, Canvas controls and copied
      // TSX. The CSF render still owns a usable standalone controlled example.
      const [, updateArgs] = useArgs()
      const choice = /^(kijun-checkbox|kijun-switch)--default$/.test(ctx.id)
      const select = /^kijun-(queue|tabs|segmentedcontrol)--/.test(ctx.id)
      // On two quick changes the first render can arrive after the second
      // click. Ignore only values still in flight from this same story.
      const pending = useRef<(string | boolean)[]>([])
      const key = choice ? 'checked' : 'value'
      const received = pending.current.indexOf(ctx.args[key])
      if (received === -1) pending.current = []
      else pending.current.splice(0, received + 1)
      const storyArgs =
        select || choice
          ? {
              ...ctx.args,
              [key]: pending.current.at(-1) ?? ctx.args[key],
              onChange: (event: string | { currentTarget: { checked: boolean } }) => {
                const value = typeof event === 'string' ? event : event.currentTarget.checked
                pending.current.push(value)
                ctx.args.onChange?.(event)
                updateArgs({ [key]: value })
              },
            }
          : ctx.args
      return (
        <Surface
          mode={ctx.globals.theme === 'dark' ? 'dark' : 'light'}
          frame={ctx.parameters.surface ?? 'example'}
        >
          <Story
            args={storyArgs}
            key={JSON.stringify([
              ctx.id,
              ctx.args.defaultValue,
              ctx.args.defaultPage,
              ctx.args.defaultIndex,
              ctx.args.defaultOpen,
            ])}
          />
        </Surface>
      )
    },
  ],
}
export default preview
