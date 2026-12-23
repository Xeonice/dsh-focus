import { sampleWordmark } from '../fixtures'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DshMark } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 标识 dsh 工作空间，前后台保持同一几何形态。 */
const meta = {
  id: 'focus-dshmark',
  title: 'Focus 专用/DshMark 品牌标记',
  component: DshMark,
  tags: ['autodocs'],
  parameters: guidance('DshMark'),
  argTypes: { width: { control: false }, height: { control: false }, color: { control: false } },
  args: { label: 'dsh', width: 30, height: 26 },
} satisfies Meta<typeof DshMark>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  name: '独立标记',
  render: (args) => (
    <span style={sampleWordmark}>
      <DshMark {...args} />
    </span>
  ),
}
export const Lockup: Story = {
  name: '与名称组合',
  render: () => (
    <div style={sampleWordmark}>
      <DshMark />
      <strong style={{ color: 'var(--ah-text-primary)', fontSize: 'var(--ah-type-form)' }}>dsh</strong>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('img')).toBeNull()
    await expect(canvas.getByText('dsh')).toBeVisible()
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
      <DshMark label="dsh" />
    </div>
  ),
}
