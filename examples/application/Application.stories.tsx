import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect } from 'storybook/test'
import Application from './Application'
import './root.css'

const meta = {
  id: 'workspace-application',
  title: '工作区/应用首页',
  component: Application,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Application>
export default meta
export const Home: StoryObj<typeof meta> = {
  play: async ({ canvas, userEvent }) => {
    const profile = canvas.getByRole('button', { name: /账户菜单/ })
    profile.focus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByRole('menu')).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await expect(profile).toHaveFocus()
  },
}
