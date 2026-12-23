import { sampleWordmark } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { KijunMark } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 标识 Kijun 工作空间，前后台保持同一几何形态。 */
const meta = {
  id: 'kijun-kijunmark',
  title: 'Kijun 专用/KijunMark 品牌标记',
  component: KijunMark,
  tags: ['autodocs'],
  parameters: guidance('KijunMark'),
  argTypes: { width: { control: false }, height: { control: false }, color: { control: false } },
  args: { label: 'Kijun', variant: 'symbol' },
} satisfies Meta<typeof KijunMark>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '独立标记',
  render: (args) => (
    <span style={sampleWordmark}>
      <KijunMark {...args} />
    </span>
  ),
}
export const Lockup: Story = {
  name: '完整字标',
  args: { variant: 'wordmark', label: 'Kijun' },
  render: (args) => (
    <span style={sampleWordmark}>
      <KijunMark {...args} />
    </span>
  ),
  play: async ({ canvas }) => {
    const logo = canvas.getByRole('img', { name: 'Kijun' })
    await expect(logo).toBeVisible()
    await expect(logo).toHaveAttribute('data-kijun-logo', 'wordmark')
    await expect(logo.querySelectorAll('path')).toHaveLength(2)
  },
}
export const Inverse: Story = {
  name: '主操作色反白',
  render: () => (
    <div
      style={{
        background: 'var(--ah-button-bg)',
        color: 'var(--ah-button-fg)',
        padding: 'var(--ah-space-16)',
        borderRadius: 'var(--ah-radius)',
      }}
    >
      <KijunMark label="Kijun" />
    </div>
  ),
}
