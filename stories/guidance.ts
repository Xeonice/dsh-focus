import manifest from '../component-manifest.json'
import snippets from '../.storybook/generated/examples.json'
import { exampleCode, type Recipe } from './snippet'

// Only plain values may be changed in Storybook's generic editor. Composite
// inputs and event handlers are documented separately from the Controls pane.
export const structured =
  /^(on[A-Z].*|ref|key|className|style|initialFocus|rowKey|action|footer|icon|queue|columns|lines|items|options|sort|empty|files|marked|steps|defaultExpanded)$/

// Storybook's object editor cannot safely change a React element, a render function
// or one member of an ID array. List those as typed composition props instead.
export function structuredKeys(name: string) {
  const item = manifest.components.find((item) => item.name === name)!
  const slots = (item.props ?? []).flatMap(([key, type]) =>
    key.split(' / ').filter((prop) => {
      if (prop === 'columns' && name !== 'DataTable' && name !== 'QueryTable') return false
      if (prop === 'children')
        return /^(App|AppShell|QueuePage|RecordBrowser|DetailLayout|FormPreviewLayout|ReviewLayout|Affix|ConfigProvider|BorderBeam|Transfer|Drawer|Form|Flex|Grid|Layout|Space|Splitter|Tour|Watermark|SelectField|SplitView)$/.test(
          name,
        )
      return !/^on[A-Z]/.test(prop) && (structured.test(prop) || /(?:ReactNode|\[\])/.test(type))
    }),
  )
  const keys = [...new Set([...slots, 'ref', 'className', 'key', 'style'])]
  return {
    slots: new RegExp('^(?:' + slots.join('|') + ')$'),
    controls: new RegExp('^(?:on[A-Z].*|' + keys.join('|') + ')$'),
  }
}

export function sourceFor(id: string, args: Record<string, unknown>) {
  const recipe = (snippets as unknown as Record<string, Recipe>)[id]
  if (!recipe) throw new Error('Missing public example for ' + id + '. Run npm run build:core.')
  return exampleCode(recipe, args)
}

// Only literal bindings in this particular CSF render can round-trip through
// Controls, the live example and the portable TSX. Keep other API rows readable.
export function exampleInputs(id: string) {
  return (snippets as unknown as Record<string, Recipe>)[id]?.values
}

// Storybook 11 can load inferred props after the preview enhancer runs.
// Mark public properties up front, before an unset controlled value gets an editor.
export function publicProps(name: string) {
  const item = manifest.components.find((c) => c.name === name)
  return item?.props?.flatMap(([key]) => key.split(' / ')) ?? []
}

export function guidance(name: string) {
  const item = manifest.components.find((row) => row.name === name && row.kind === 'react')
  if (!item) throw new Error('Unknown React component ' + name)
  return {
    docs: {
      description: { component: item.purpose + ' ' + item.guidance },
      source: {
        language: 'tsx',
        transform: (_code: string, context: { id: string; args: Record<string, unknown> }) =>
          sourceFor(context.id, context.args),
      },
    },
    controls: { exclude: structuredKeys(name).controls },
    kijun: { name },
  }
}
