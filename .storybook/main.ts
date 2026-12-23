import type { StorybookConfig } from '@storybook/react-vite'
import remarkGfm from 'remark-gfm'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

// Preserve the order chosen by the design editors, including nested pattern groups.
type Order = (string | Order)[]
const guide: { group: string; title: string }[] = JSON.parse(
  readFileSync('src/guide/design/book.json', 'utf8'),
)
function guideOrder(prefix = ''): Order {
  const order: Order = []
  for (const chapter of guide) {
    const group = chapter.group === '设计指南' ? '' : chapter.group + '/'
    if (!group.startsWith(prefix)) continue
    if (group === prefix) order.push(chapter.title)
    else {
      const name = group.slice(prefix.length).split('/')[0]
      if (!order.includes(name)) order.push(name, guideOrder(prefix + name + '/'))
    }
  }
  return order
}

const manifest = JSON.parse(readFileSync('component-manifest.json', 'utf8'))
const rows: { category: string; kijun: string }[] = manifest.coverage.rows
const library: { kind: string; name: string; title: string; category: string }[] = manifest.components
const byName = new Map(library.map((c) => [c.name, c.name + ' ' + c.title]))
const groupOrder: Order = [...new Set(rows.map((r) => r.category))].flatMap((group) => [
  group,
  rows.filter((r) => r.category === group && byName.has(r.kijun)).map((r) => byName.get(r.kijun)!),
])
const pages: { route: string; section: string; title: string }[] = JSON.parse(
  readFileSync('.storybook/generated/routes.json', 'utf8'),
)
const pageOrder: Order = ['工作台', '管理后台'].flatMap((name) => [
  name,
  pages.filter((page) => page.route.startsWith('pages/') && page.section === name).map((p) => p.title),
])
const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  viteFinal(config, { configType }) {
    // Use the same source entry as the library stories, including before dist exists.
    config.resolve ??= {}
    const aliases = config.resolve.alias ?? []
    config.resolve.alias = [
      { find: /^@douglas-agent\/kijun$/, replacement: resolve('src/system/index.tsx') },
      ...(Array.isArray(aliases)
        ? aliases
        : Object.entries(aliases).map(([find, replacement]) => ({ find, replacement }))),
    ]
    if (configType !== 'DEVELOPMENT') return config
    // Editing a story must update both its live render and the copyable TSX.
    // Serialize rapid saves so two writers cannot race on the generated files.
    let updating: Promise<void> = Promise.resolve()
    config.plugins ??= []
    config.plugins.push({
      name: 'kijun-story-snippets',
      async handleHotUpdate({ file }) {
        if (
          !/(?:stories\/components\/[^/]+\.stories\.tsx|stories\/fixtures\.ts|examples\/Compositions\.tsx|component-manifest\.json|src\/workbench\/product\/domain\.ts)$/.test(
            file.replaceAll('\\', '/'),
          )
        )
          return
        const refresh = async () => {
          await promisify(execFile)(process.execPath, ['scripts/examples.mjs'])
        }
        updating = updating.then(refresh, refresh)
        await updating
      },
    })
    return config
  },
  stories: ['../stories/**/*.stories.tsx', '../stories/docs/*.mdx', './generated/*.mdx'],
  storySorts: [
    {
      order: [
        '设计规范',
        guideOrder(),
        '组件',
        ['组件总览', 'Ant Design 对照'],
        ...groupOrder,
        'Kijun 专用',
        library
          .filter((c) => c.kind === 'react' && !rows.some((r) => r.kijun === c.name))
          .map((c) => byName.get(c.name)!),
        '高级组合',
        library.filter((c) => c.category === '高级组合').map((c) => byName.get(c.name)!),
        '设计基础',
        '业务模式',
        ['操作指南', '产品模式', '高级组合', '任务与治理', '扩展约定'],
        '页面',
        ['页面说明', pageOrder, '工作台', '管理后台'],
        '研发指南',
        ['快速开始', '项目示例', 'Agent 与 MCP'],
        '交付',
        ['使用 Storybook', '项目接入', '设计验收'],
        '手册',
        ['使用指南', '快速规则', '*', '验收清单', '版本记录'],
      ],
    },
  ],
  addons: [
    {
      name: '@storybook/addon-docs',
      options: { mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } } },
    },
    '@storybook/addon-a11y',
    '@storybook/addon-vitest',
  ],
  docs: { defaultName: '使用规范' },
  features: { componentsManifest: true, sidebarOnboardingChecklist: false },
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  staticDirs: [{ from: './generated/files', to: '/bundle' }],
}
export default config
