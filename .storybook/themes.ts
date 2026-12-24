import { create } from 'storybook/theming'
import palette from '../dist/catalog.json'
import symbol from '../src/system/brand.json'

type Mode = 'light' | 'dark'
function createTheme(base: Mode) {
  const value = (token: string) => palette.tokens.find((t) => t.name === '--ah-' + token)![base]
  return create({
    base,
    brandUrl: '?path=/docs/设计规范-介绍--使用规范&globals=theme:' + base,
    // Storybook limits this image to 150px. Keep the wordmark at the same scale as the app.
    brandImage:
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="34" viewBox="0 0 150 34">
          <svg y="3" width="${symbol.wordmarkWidth}" height="${symbol.wordmarkHeight}" viewBox="${symbol.wordmarkViewBox}" fill="${value('accent-mark')}">
            <path d="${symbol.path}"/><path d="${symbol.letters}"/>
          </svg>
          <path d="M81 9 77 25" stroke="${value('border-control')}"/>
          <text x="90" y="22" font-family="system-ui,sans-serif" font-weight="550" font-size="14.5" letter-spacing="-.18" fill="${value('text-primary')}">设计系统</text>
        </svg>`,
      ),
    brandTitle: 'Kijun 设计系统 · Storybook',
    brandTarget: '_self',
    colorPrimary: value('button-bg'),
    colorSecondary: value('accent-fg'),
    appBg: value('bg-surface'),
    appContentBg: value('bg-surface'),
    appPreviewBg: value('bg-canvas'),
    appBorderColor: value('border-default'),
    appBorderRadius: 12,
    textColor: value('text-primary'),
    textInverseColor: value('button-fg'),
    barTextColor: value('text-muted'),
    barSelectedColor: value('accent-fg'),
    barBg: value('bg-surface'),
    fontBase: value('font-sans'),
    fontCode: value('font-mono'),
    inputBg: value('bg-surface'),
    inputBorder: value('field-border'),
    inputTextColor: value('text-primary'),
    inputBorderRadius: 8,
  })
}
export const themes = { light: createTheme('light'), dark: createTheme('dark') }
// The manager renders its toolbar before the preview sends globals. Use the
// requested theme for that first paint, including the link back to the reader.
export function appearance(theme?: unknown): Mode {
  if (theme === 'light' || theme === 'dark') return theme
  const globals = new URLSearchParams(location.search).get('globals')
  return globals?.split(';').includes('theme:dark') ? 'dark' : 'light'
}
