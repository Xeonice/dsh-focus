import type { Meta, StoryObj } from '@storybook/react-vite'
import { useChannel } from 'storybook/preview-api'
import { expect } from 'storybook/test'
import {
  Colors as Palette,
  Layout as Blueprint,
  Tokens as Library,
  Typography as Fonts,
} from '../src/guide/Foundations'
import { partFor, referenceFor } from '../src/guide/reference'
import { GuideFrame } from './guide-frame'

const meta = {
  tags: ['!manifest'],
  id: 'foundation',
  title: '设计基础/视觉规范',
  parameters: { surface: 'guide' },
  decorators: [
    (Story, ctx) => {
      const emit = useChannel({})
      return (
        <GuideFrame
          search={() => emit('kijun/search')}
          setPart={(part) => emit('kijun/part', { id: ctx.id, part })}
          mode={ctx.globals.theme === 'dark' ? 'dark' : 'light'}
        >
          <Story />
        </GuideFrame>
      )
    },
  ],
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Colors: Story = { name: '色彩与主题', render: () => <Palette /> }
export const Typography: Story = { name: '排版与图标', render: () => <Fonts /> }
export const Layout: Story = { name: '布局与动效', render: () => <Blueprint /> }
function selectedToken() {
  const value = new URLSearchParams(location.search).get('kijunPart')
  return partFor(referenceFor('tokens').entry, value)
}
export const Tokens: Story = {
  name: '设计令牌',
  render: () => <Library selected={selectedToken()} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText(selectedToken() ?? '--ah-queue-selected-bg')).toBeInTheDocument()
  },
}
