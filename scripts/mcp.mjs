// One local, read-only process per client. Bundle the protocol runtime with
// the executable so React applications do not depend on an SDK at runtime.
import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'
import { loadIndex, lookupDesign } from './design-data.mjs'

const index = await loadIndex()
const query = z.string().trim().min(1).max(220)
const tools = [
  [
    'list_components',
    'list',
    '列出当前安装版本的 React 组件、业务模式、扩展约定和页面。',
    z.strictObject({}),
  ],
  [
    'find_design',
    'find',
    '按业务词、组件名、别名或 Story ID 检索，例如「待审批任务」。',
    z.strictObject({ query }),
  ],
  [
    'get_reference',
    'show',
    '按组件名、模式名、文档或 Story ID 返回 API、用法与相关链接。用 design/approvals 等路径可读取完整设计章节与示例去向。可用 Ant 名称查询对应入口。公开组件和高级组合的具体 Story ID 还会返回可运行的 TSX。',
    z.strictObject({ name: query }),
  ],
  [
    'get_token',
    'token',
    '查询 CSS 语义变量或用途，返回浅色和深色值及 CSS 调用方式。',
    z.strictObject({ query }),
  ],
]

serveStdio(() => {
  const server = new McpServer(
    { name: 'dsh-focus', version: index.db.version },
    {
      capabilities: { tools: {} },
      instructions: '先检索需求，再查所选组件与 Story ID。只导入 kind=react。业务权限由消费项目负责。',
    },
  )
  for (const [name, command, description, inputSchema] of tools) {
    server.registerTool(
      name,
      {
        description,
        inputSchema,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args) => {
        try {
          const data = lookupDesign(index, command, args.query ?? args.name)
          return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data }
        } catch (error) {
          return { isError: true, content: [{ type: 'text', text: error.message }] }
        }
      },
    )
  }
  return server
})
