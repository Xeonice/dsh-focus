import type { Meta, StoryObj } from '@storybook/react-vite'
import { QRCode } from '../../src/system'
import { guidance } from '../guidance'
import { expect } from 'storybook/test'

/** 在本地将短文本编码为可扫描的二维码。 */
const meta = {
  id: 'kijun-qrcode',
  title: '数据展示/QRCode 二维码',
  component: QRCode,
  tags: ['autodocs'],
  parameters: guidance('QRCode'),
  args: { label: '运行编号', value: 'run_7a94c112', size: 144, level: 'M' },
} satisfies Meta<typeof QRCode>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  name: '基本用法',
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: '运行编号' })).toBeVisible()
    await expect(canvas.getByText('run_7a94c112')).toBeVisible()
  },
}
export const Alternative: Story = { name: '空值提示', args: { value: '' } }
