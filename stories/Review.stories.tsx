import type { Meta, StoryObj } from '@storybook/react-vite'
import { marked } from 'marked'
import checklist from '../REVIEW_CHECKLIST.md?raw'
import { Checklist, checklistDescription } from '../src/guide/Handbook'
import { Heading } from '../src/guide/Scenes'
import { GuideFrame } from './guide-frame'

const meta = {
  tags: ['!manifest'],
  id: 'review',
  title: '交付/设计验收',
  parameters: { surface: 'guide' },
  decorators: [
    (Story, ctx) => (
      <GuideFrame mode={ctx.globals.theme === 'dark' ? 'dark' : 'light'}>
        <Story />
      </GuideFrame>
    ),
  ],
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
const html = marked.parse(checklist, { async: false, gfm: true })

export const Review: Story = {
  name: '验收清单',
  render: () => (
    <article>
      <Heading title="验收清单" description={checklistDescription} />
      <Checklist html={html} />
    </article>
  ),
}
