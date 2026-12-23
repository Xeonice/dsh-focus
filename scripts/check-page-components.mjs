// Check authoring boundaries, including states absent from the default page snapshot.
import { globSync, readFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { inspectUI } from './ui-source.mjs'
import manifest from '../component-manifest.json' with { type: 'json' }

const pages = 'src/workbench/'
const dependencies = new Set(['@douglas-agent/kijun', 'react', 'react-dom', 'react-dom/client'])
const library = new Set(manifest.components.filter((item) => item.kind === 'react').map((item) => item.name))
export function inspectPage(file, source, imports = new Set()) {
  const issues = []
  const flag = (node, message) =>
    issues.push(file + ':' + source.slice(0, node.start).split('\n').length + ' · ' + message)
  const product = file.startsWith(pages)
  const checkImport = (node, name) => {
    if (typeof name !== 'string') return
    if (name === 'lucide-react' && !product) flag(node, '公共图标请使用 @douglas-agent/kijun 的 Icon')
    if (name.startsWith('.')) {
      const path = resolve(dirname(file), name)
      if (
        path === resolve('src/system') ||
        path.startsWith(resolve('src/system') + sep) ||
        (product && !path.startsWith(resolve(pages) + sep))
      )
        flag(node, '请通过 @douglas-agent/kijun 公开入口访问组件，检查 ' + name)
    } else if (product && !dependencies.has(name)) flag(node, '页面出现未核对的外部依赖 ' + name)
    if (product && name === '@douglas-agent/kijun' && node.importKind !== 'type') {
      for (const part of node.specifiers ?? []) {
        const key = part.imported?.name
        if (part.importKind === 'type' || key === 'statusText') continue
        if (library.has(key)) imports.add(key)
        else flag(part, '请按清单命名导入公开组件，检查 ' + (key ?? name))
      }
    }
  }
  inspectUI(file, source, {
    strict: product,
    checkImport,
    flag: (node, rule, message) => flag(node, message),
  })
  return issues
}

export function inspectPages() {
  const files = globSync([
    'src/workbench/**/*.{ts,tsx}',
    'stories/pages/**/*.tsx',
    'src/guide/**/*.tsx',
    '.storybook/{Reading,DocParts,ComponentReference,ReferenceTools}.tsx',
  ])
  if (!files.includes('src/workbench/product/App.tsx') || !files.includes('src/guide/Scenes.tsx'))
    throw Error('请在设计系统仓库根目录执行')
  const imports = new Set()
  const issues = files.flatMap((file) => inspectPage(file, readFileSync(file, 'utf8'), imports))
  return { files, issues, components: [...imports].sort() }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, issues, components } = inspectPages()
  if (issues.length) {
    console.error(issues.join('\n'))
    process.exitCode = 1
  } else
    console.log(
      'Kijun · ' +
        files.length +
        ' page, story and guide sources checked · ' +
        components.length +
        ' public page imports',
    )
}
