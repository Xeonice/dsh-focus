import { useContext, useState, useLayoutEffect } from 'react'
import { ArgTypes, Controls, DocsContext, DocsPage, Story } from '@storybook/addon-docs/blocks'
import { sourceFor, structuredKeys } from '../stories/guidance'
import { Reading } from './Reading'
import type { DemoProps } from '../src/guide/Examples'
import manifest from '../component-manifest.json'

function LiveExample({ story: variant, render }: DemoProps) {
  const context = useContext(DocsContext)
  const stories = context.componentStories()
  const story = stories.find((s) => s.id === variant.id)!
  const [args, setArgs] = useState(() => context.getStoryContext(story).args)
  const { channel } = context
  useLayoutEffect(() => {
    const refresh = ({ storyId, args }: { storyId: string; args: Record<string, unknown> }) => {
      if (storyId === story.id) setArgs(args)
    }
    // The update is dispatched before Storybook waits for the React render.
    // Re-read the live context to keep the code in sync during that interval.
    const changing = ({ storyId }: { storyId: string }) => {
      if (storyId === story.id) queueMicrotask(() => setArgs(context.getStoryContext(story).args))
    }
    channel.on('updateStoryArgs', changing)
    channel.on('resetStoryArgs', changing)
    channel.on('storyArgsUpdated', refresh)
    return () => {
      channel.off('updateStoryArgs', changing)
      channel.off('resetStoryArgs', changing)
      channel.off('storyArgsUpdated', refresh)
    }
  }, [channel, story, context])

  return render(
    <Story of={story.moduleExport} inline autoplay={false} __primary={story.id === stories[0].id} />,
    sourceFor(story.id, args),
    () => sourceFor(story.id, context.getStoryContext(story).args),
    () => channel.emit('resetStoryArgs', { storyId: story.id }),
  )
}

// Only the CSF runtime and live Controls require a Storybook
// adapter. The reference layout, examples menu and documentation are shared.
export default function ComponentReference() {
  const context = useContext(DocsContext)
  const stories = context.componentStories().filter((s) => s.tags.includes('autodocs'))
  const item = manifest.components.find((c) => c.name === stories[0]?.parameters.kijun?.name)
  if (!item || !stories.length) return <DocsPage />
  const name = item.name
  const structured = structuredKeys(name)
  const hasSlots = item.props?.some(([key]) =>
    key.split(' / ').some((k) => structured.slots.test(k) && !k.startsWith('on')),
  )
  const hasEvents = item.props?.some(([key]) => /^on[A-Z]/.test(key))
  return (
    <Reading
      key={name}
      route={'components/' + name}
      runtime={{
        variants: stories.map((s) => ({ id: s.id, label: s.name })),
        Demo: LiveExample,
        properties: ({ id, label }) => {
          const selected = stories.find((s) => s.id === id)!
          const of = selected.moduleExport
          const locked = selected.parameters.controls?.disable
          return (
            <div key={id} className="ds-reference rf-editor">
              <p className="rf-note">
                {locked
                  ? '「' + label + '」示例的参数由故事固定。'
                  : '可编辑项会同步更新「' + label + '」示例和 TSX。其余属性仅展示接口说明。'}
              </p>
              <div className="ds-controls" data-controls={id}>
                {locked ? (
                  <ArgTypes of={of} exclude={structured.controls} />
                ) : (
                  <Controls of={of} exclude={structured.controls} />
                )}
              </div>
              {hasSlots && (
                <>
                  <h3>组合属性</h3>
                  <ArgTypes of={of} include={structured.slots} />
                </>
              )}
              {hasEvents && (
                <>
                  <h3>事件回调</h3>
                  <ArgTypes of={of} include={/^on[A-Z]/} />
                </>
              )}
            </div>
          )
        },
      }}
    />
  )
}
