import {
  createContext,
  isValidElement,
  useContext,
  type ComponentProps,
  useLayoutEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { AnchorMdx, DocsContainer, type DocsContainerProps } from '@storybook/addon-docs/blocks'
import { appearance, themes } from './themes'
import { CopyBlock } from '../src/guide/CopyBlock'
import '../src/guide/code.css'
import '../src/guide/syntax.css'

export const ThemeContext = createContext<'light' | 'dark'>('light')

// Storybook routes relative Markdown links in the manager. Assets are real files.
export function DocLink(props: ComponentProps<typeof AnchorMdx>) {
  const mode = useContext(ThemeContext)
  if (!props.href?.startsWith('./bundle/')) return <AnchorMdx {...props} />
  const asset = new URL(props.href, document.baseURI)
  if (/\.(md|css|tsx?)$/.test(asset.pathname)) asset.pathname += '.html'
  if (asset.pathname.endsWith('.html')) asset.searchParams.set('theme', mode)
  return <AnchorMdx {...props} href={asset.href} target="_blank" {...{ rel: 'noopener noreferrer' }} />
}

// Preserve ordinary preformatted content. Render fenced MDX through the handbook's code block.
export function DocPre({ children, ...props }: ComponentProps<'pre'>) {
  if (isValidElement<ComponentProps<'code'>>(children) && typeof children.props.children === 'string') {
    const lang = children.props.className?.match(/\blanguage-([\w-]+)/)?.[1]
    if (lang) return <CopyBlock lang={lang.toUpperCase()} code={children.props.children.replace(/\n$/, '')} />
  }
  return <pre {...props}>{children}</pre>
}

export default function Docs({ context, children }: PropsWithChildren<DocsContainerProps>) {
  const { channel } = context
  const [mode, set] = useState(() =>
    appearance(
      channel.last('globalsUpdated')?.[0]?.globals.theme ?? channel.last('setGlobals')?.[0]?.globals.theme,
    ),
  )
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const sync = ({ globals }: { globals: { theme?: string } }) => set(appearance(globals.theme))
    channel.on('globalsUpdated', sync)
    return () => {
      channel.off('globalsUpdated', sync)
    }
  }, [channel])
  useLayoutEffect(() => {
    const root = host.current
    if (!root) return
    const size = new ResizeObserver((rows) => {
      for (const { target } of rows) {
        const parent = target.parentElement
        if (!parent) continue
        const scroll = target.clientWidth > parent.clientWidth + 1
        if (scroll) {
          parent.setAttribute('tabindex', '0')
          parent.setAttribute('role', 'region')
          parent.setAttribute('aria-label', '组件属性，可水平滚动')
        } else if (parent.hasAttribute('tabindex')) {
          for (const attr of ['tabindex', 'role', 'aria-label']) parent.removeAttribute(attr)
        }
      }
    })
    const watch = () => {
      root.querySelectorAll('table.docblock-argstable').forEach((t) => size.observe(t))
    }
    const changes = new MutationObserver(watch)
    changes.observe(root, { subtree: true, childList: true })
    watch()
    return () => {
      size.disconnect()
      changes.disconnect()
    }
  }, [context])
  return (
    <div data-theme={mode} className="kijun-docs" ref={host}>
      <ThemeContext.Provider value={mode}>
        <DocsContainer context={context} theme={themes[mode]}>
          {children}
        </DocsContainer>
      </ThemeContext.Provider>
    </div>
  )
}
