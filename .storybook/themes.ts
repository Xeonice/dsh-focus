import { create } from 'storybook/theming'
import palette from '../dist/catalog.json'
import symbol from '../src/system/brand.json'

type Mode = 'light' | 'dark'
function createTheme(base: Mode) {
  const value = (token: string) => palette.tokens.find((t) => t.name === '--ah-' + token)![base]
  return create({
    base,
    brandUrl: '?path=/docs/设计规范-介绍--使用规范&globals=theme:' + base,
    brandImage:
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="170" height="36" viewBox="0 0 170 36">' +
          '<path transform="translate(0 5)" fill="' +
          value('accent-mark') +
          '" d="' +
          symbol.path +
          '"/>' +
          '<text x="40" y="18" font-family="Arial,sans-serif" font-weight="700" font-size="17" fill="' +
          value('text-primary') +
          '">dsh  /  设计系统</text>' +
          '<text x="40" y="32" font-family="Arial,sans-serif" font-size="11" fill="' +
          value('text-muted') +
          '">Focus · Storybook</text></svg>',
      ),
    brandTitle: 'dsh 设计系统 · Storybook',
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
