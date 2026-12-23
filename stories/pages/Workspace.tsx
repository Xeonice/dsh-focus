import { useArgs, useGlobals } from 'storybook/preview-api'
import { App } from '../../src/workbench/product/App'
import { people, type Actor, type DB } from '../../src/workbench/product/domain'
import scenes from '../../src/workbench/product/scenes.json'
import css from '../../src/workbench/styles.css?inline'

export type PageArgs = { path: string; actor: Actor; dismissOnBackdrop?: boolean }
export const controls = {
  path: { control: false as const, table: { disable: true } },
  dismissOnBackdrop: { name: '点击蒙层关闭', control: 'boolean' as const },
  actor: { name: '演示身份', options: Object.keys(people), control: 'select' as const },
}
export function renderPage({ path, actor, dismissOnBackdrop }: PageArgs, seed?: (db: DB) => void) {
  const [globals, update] = useGlobals()
  const [, setArgs] = useArgs<PageArgs>()
  const hash = '#/' + (scenes.find((item) => item.id === path)?.path ?? path)
  return (
    <div data-kijun="">
      <style>{css}</style>
      <App
        key={hash}
        snapshot={{
          hash,
          actor,
          dismissOnBackdrop,
          seed,
          mode: globals.theme === 'dark' ? 'dark' : 'light',
          anchor: new Date(2026, 11, 23, 10, 42).getTime(),
          onActorChange: (actor) => setArgs({ actor }),
          onBackdropChange: (dismissOnBackdrop) => setArgs({ dismissOnBackdrop }),
          onThemeChange: (theme) => update({ theme }),
        }}
      />
    </div>
  )
}
