import { demos } from '../../../.storybook/generated/playground'
import { sourceFor } from '../../../stories/guidance'
import type { DemoProps, Runtime } from '../Examples'

// Snapshots are generated from CSF during the same build that records the Story IDs.
// No Storybook runtime, eval or remote assets are needed to open the exported file.
const byID = new Map(demos.map((d) => [d.id, d]))
function PortableExample({ story, render }: DemoProps) {
  const { View } = byID.get(story.id)!
  return render(
    <div data-surface="example">
      <View />
    </div>,
    sourceFor(story.id, {}),
  )
}
export function portable(id: string): Runtime {
  return { variants: demos.filter((d) => d.component === id), Demo: PortableExample }
}
