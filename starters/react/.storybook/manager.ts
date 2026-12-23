import { addons } from 'storybook/manager-api'
import { create } from 'storybook/theming'
import palette from '@douglas-agent/kijun/catalog'

const base = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
const value = (name: string) => palette.tokens.find((token) => token.name === '--ah-' + name)![base]
addons.setConfig({
  layout: { navSize: 248 },
  layoutCustomisations: {
    showPanel: (state, normal) => (state.storyId?.startsWith('workspace-inbox--') ? false : normal),
  },
  theme: create({
    base,
    brandTitle: 'Kijun · 项目示例',
    brandUrl: '?path=/story/workspace-inbox--default',
    brandTarget: '_self',
    colorPrimary: value('button-bg'),
    colorSecondary: value('accent-fg'),
    textColor: value('text-primary'),
    textInverseColor: value('button-fg'),
    appBg: value('bg-surface'),
    appContentBg: value('bg-surface'),
    barBg: value('bg-surface'),
    barSelectedColor: value('accent-fg'),
    fontBase: value('font-sans'),
    fontCode: value('font-mono'),
  }),
})
