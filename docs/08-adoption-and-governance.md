# 08 项目接入与版本治理

**Storybook 是界面验收入口。** 每个公开组件对应一个命名导出、一组可操作的故事和一页使用规范。工作台和后台用同一套令牌、组件语义和审查流程。产品完整路径可在[独立原型](https://kijun.douglasdong.com/bundle/preview/index.html)中复核。外部项目接入后，在它的 Storybook 中保留本项目的组合和异常状态。

## 同一份规范如何交付

Storybook 收录设计指南、基础样式、组件、业务规则、页面标注和开发手册。阅读版使用同一套 React 正文和故事数据。页面说明用于核对设计，页面故事用于操作，独立原型用于连续流程。示例中的临时调整不会写进规范。

组件的名称、分组、Story ID、变体及正文须能通过两个入口相互定位。合并前运行 `npm run verify`，检查文章锚点、组件示例、手册链接、主题切换和返回路径。发布前在同一构建上执行 `npm run test:parity`。它会在桌面浅色和窄屏深色下逐页比对标题、使用规则、示例、TSX、主题和关键元素的排版。工具栏和原生 Controls 有不同的操作职责，单独检查键盘操作与返回路径。新版本将 Storybook、阅读页和 Agent 索引一同构建、部署及回退。

## 不同项目要接入到哪一层

| 使用场景 | 直接复用 | 项目自行负责 | 必须交付的证据 |
| --- | --- | --- | --- |
| Kijun 和所有管理后台 | 主题、应用壳约定、队列、检查面板、公开组件、业务模式 | 接口、路由、权限、事务和运行时数据 | 两个入口的浅深截图、权限与跨项目回归、关联的 Story ID |
| 共享项目与账户的配套 React 应用 | 主题、排版、组件、文案、同类流程和深链 | 当前页面的信息结构、鉴权和状态同步 | 对照相近页面、组件故事、异常和返回路径 |
| 嵌入式只读报表、暂不支持 React 的存量页面 | 主题交换文件或 CSS 变量、状态含义、数字和图形规则 | 本地适配层、可访问性和性能 | 记录适配负责人、差异和复查时间。后台最终回到第一行范围 |

已有控制台先盘点壳层、主操作、表单、数据表和状态用色。迁移顺序为主题与字体、壳层、通用控件、业务模式、历史页面。每次按完整路由迁移，同时覆盖深色与只读。隔离旧样式，删除已替换的适配层。新增功能从第一天使用公共组件。

## 启动与查找 Storybook

在设计系统仓库使用 Node.js 24 和 npm。首次安装执行 `npm ci`。开发时运行下列命令，打开终端输出的本机地址。

```sh
npm run storybook
```

1. 设计评审从[介绍](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)进入，选取[实践案例](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/cases)或[页面模板](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/overview)。开发接入先读「研发指南 / 快速开始」，通过「组件总览」或工具栏的「搜索文档」检索组件名、属性、用法和设计令牌。右上角版本号进入版本记录。
2. 在组件的 Docs 页核对导入、属性表、事件、键盘、设计令牌与代码。需要留出完整画布时进入 Default 或一个命名变体，用右侧 Controls 调参。到「设计基础」对照字体、颜色和间距。
3. 通过「项目示例」「业务模式」及「页面 / 工作台」「页面 / 管理后台」核对组合、主题和权限边界。按「Agent 与 MCP」给项目接入规则和本地查询工具。到「交付」执行验收。
4. 记录稳定的 Story ID，例如 `kijun-button--loading`。链接相对 Storybook 根地址写成 `?path=/story/kijun-button--loading`。页面级故事从固定演示数据启动，离开故事后重置。独立原型支持同一标签页里的连续操作。

`npm run build:storybook` 生成可部署的 `storybook-static/`。在目录上提供静态 HTTP 服务并保留所有子目录。`npm run serve:storybook` 仅在本机提供构建预览。可直接双击阅读的[离线手册](https://kijun.douglasdong.com/bundle/preview/spec.html)与原型适合不安装开发环境的审阅者。

「设计规范」的结构与文章维护在 `src/guide/design/book.json`，示例引用产品快照或公开组件。评审一条规则时，写明适用场景、操作影响、例外与验收方式。同步更新受影响的章节、实现手册和故事。新文章用稳定的 `design/<id>` 地址，标题调整时核对引用与 Storybook 文档 ID。

每个公开组件的故事、文档示例和 Agent 查询使用相同的源文件。修改 CSF 后，运行 `npm run build:storybook` 刷新随包索引，核对组件 Docs 中复制的 TSX 和同一 Story ID 的 `selected.storyExample` 初始版本。交互产生的参数变化只影响当前实例。

## React 应用接入

当前包以内部文件交付。使用 React 19、React DOM 19 和支持 ESM 与 CSS 的构建工具。命令以 Node.js 24 和 npm 为例。

### 新项目

从静态 Storybook 的「研发指南 / 快速开始」下载 React 起步模板。解压后执行 `npm ci` 和 `npm run dev`。另开终端执行 `npm run storybook`。项目内置四个故事，复用同一份页面源码和锁定的组件包。模板自带下文的规则和配置，无需再次初始化。按模板说明安装浏览器后运行 `npm run verify`，在 `artifacts/` 中核对截图。

| 项目故事 | 核对重点 |
| --- | --- |
| `workspace-inbox--default` | 队列方向键、项目筛选、证据查看和蒙层关闭 |
| `workspace-inbox--dark` | 深色的面板、表单、弹窗和焦点 |
| `workspace-inbox--failed` | 失败状态、受影响对象和恢复提示 |
| `workspace-inbox--empty` | 清空筛选后回到有效项目 |

这些 Story ID 属于业务项目。组件库中的组合参考为 `integration--task-inbox-example`。新增业务状态时给项目的 Storybook 补故事和测试。

### 已有项目

1. 从 [npm 官方注册表](https://www.npmjs.com/package/@douglas-agent/kijun)安装明确版本，并提交锁文件。命令名称 `kijun` 来自 `@douglas-agent/kijun` 的本地可执行文件，始终通过 `--no-install` 调用。
2. 在含 `package.json` 的应用目录安装，`src` 替换为该项目的界面源码根目录。需要多个目录时可以写 `init app components styles`。
3. 初始化只创建 `kijun.json` 并向 `AGENTS.md` 追加独立的 Kijun 规则段。不会更改业务入口、现有脚本、MCP 或远端仓库。重复运行不会追加第二份。已有不同的规则段时会停止写入，先由维护者比较内容。

```sh
npm install --save-exact @douglas-agent/kijun@3.5.0
npx --no-install kijun init src --dry-run
npx --no-install kijun init src
```

提交依赖声明、锁文件、`AGENTS.md` 和 `kijun.json`。如需离线安装，可从静态 Storybook「快速开始」下载组件包，将第一条命令替换为 `npm install ./vendor/kijun-3.5.0.tgz`。这种方式下，CI 在执行 `npm ci` 前须能读取同一份安装包。可以将文件纳入版本库，也可以由 CI 从内部制品库取到相同路径。多应用仓库按应用目录分别执行，覆盖所有公共 UI 源码。共享目录位于父级时，在包含共享目录的工作区根声明依赖并统一检查。

入口一次性导入样式。下面的代码会将当前选择传给检查流程。会修改环境的动作须在核实权限和目标之后单独提交。

```tsx
'use client'
import { Button, Status, Theme } from '@douglas-agent/kijun'
import '@douglas-agent/kijun/kijun.css'

export function ReviewAction({ mode, onInspect }: {
  mode: 'light' | 'dark'
  onInspect: () => void
}) {
  return (
    <Theme mode={mode}>
      <Status status="waiting_approval" />
      <Button variant="primary" onClick={onInspect}>审查请求</Button>
    </Theme>
  )
}
```

完整分栏示例见 [TaskInbox.tsx](../examples/TaskInbox.tsx) 和 [task-inbox.css](../examples/task-inbox.css)。在客户端边界内提供事件处理函数。状态以 ID 为键，队列选择只改变右侧内容。上层管理权限范围、请求取消、加载结果与地址。传入代表项目与身份的稳定作用域键和返回项目选择的回调。作用域改变时重置选择，即使两个项目存在相同的任务 ID。空列表提供“选择项目”操作。

| 导入路径 | 内容 | 使用条件 |
| --- | --- | --- |
| `@douglas-agent/kijun` | 95 个组件、`statusText` 和类型声明 | 使用命名导入，Props 以类型和 Storybook 实例为准 |
| `@douglas-agent/kijun/kijun.css` | 公共样式、主题和等宽字体 | React 项目只需引入一次 |
| `@douglas-agent/kijun/tokens.css` | 主题变量 | 仅使用变量的适配项目。不要与完整样式重复引入 |
| `@douglas-agent/kijun/tokens/light`、`@douglas-agent/kijun/tokens/dark` | 两套已合并的 DTCG 格式 JSON | 工具链读入，保留层名与别名 |
| `@douglas-agent/kijun/catalog`、`@douglas-agent/kijun/manifest`、`@douglas-agent/kijun/agent-index` | 令牌与对比度、组件规则、带 Story ID 的查询索引 | 支持 JSON 的构建工具，或使用包附带的命令行 |
| `@douglas-agent/kijun/assets/kijun-mark-light`、`kijun-mark-dark`、`kijun-mark-inverse` | 同一标记的三种 SVG 文件 | 通过资源加载器导入，后两项使用同一目录前缀 |

### 打开 Hooks 检查

漏写依赖会显示过期数据。在条件里或提前返回之后调用 Hook，可能在某次操作后整页白屏。类型检查和 `kijun check` 都查不出这两种问题，项目要打开 React 的两条检查，按错误处理，并放进合并前的任务。

已经使用 ESLint 的项目安装 `eslint-plugin-react-hooks`，打开 `react-hooks/rules-of-hooks` 和 `react-hooks/exhaustive-deps`。没有代码检查工具的项目可以用 `oxlint`，它直接支持 TypeScript 7。起步模板已经配好，运行 `npm run lint` 即可。

```sh
npm install --save-dev --save-exact oxlint@1.99.0
```

在应用根目录新建 `.oxlintrc.json`，再运行 `npx --no-install oxlint src`。这份配置只查这两条。需要 oxlint 的其他默认规则时，删掉 `categories` 一行。

```json
{
  "plugins": ["react"],
  "categories": { "correctness": "off" },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/exhaustive-deps": "error"
  }
}
```

故事的 `render` 里直接调用 Hook 会被报出。把内容提成大写字母开头的组件，再在 `render` 里使用。

这两条查不出所有循环渲染。例如 effect 调用上层传入的回调，上层又每次传入新对象。这类问题由 `kijun browser` 的 `render-loop` 报出，见[页面停不下来](10-agent-implementation.md)。

### 检查与合并

界面开发前按布局使用 `kijun preflight ui --layout shell --json` 查计划。单页或嵌入队列选 `standalone` 或 `queue`。把 `kijun preflight ui --layout shell --project --config kijun.browser.mjs --json` 放在构建前。只需静态源码检查时用 `kijun check`。预检不执行配置，不能据此判定浏览器验收通过。

构建应用与 Storybook，再按[浏览器验收手册](10-agent-implementation.md)运行 `npx --no-install kijun browser`。焦点、跨断点和弹层改动可用 `--engine all --record`。设计团队审查视觉与基本操作。领域状态、授权、数据和服务端行为由项目单独验收。

升级时核对 `kijun.json` 的版本、锁文件和本地规则。用 `kijun init src --dry-run`、`kijun skill --dry-run` 预检。遇到已有修改，手动对照同版包内的 `examples/AGENTS.md` 和 `skills/kijun-design/`，保留项目规则并同步两份参考手册。旧版不支持 browser 时明确记录缺项，不能将静态结果标为浏览器通过。模板的 `npm run verify` 已包含浏览器验收。报告保留在本地的 `test-results/`，不进入交付包。

从 3.2 升级到 3.3 时，把原 `approval` 参数改成 `preflight ui` 和 `profile: 'page'`。旧写法会显示迁移提示。原场景名、`checkStory` 和测试时钟可保留。若项目曾依赖领域清单、弹窗编号跟踪或 `queue.count`，把这些断言迁到项目测试。合并 Skill 时用 `references/preflight.md` 替代旧审批手册，先保留本地业务约定。仅检查源码的项目也应处理新增的视觉与交互错误。

入口和首个组件到位后，在项目根目录执行。下面最后一条命令供 CI 保存报告。如果使用重定向，应保留检查本身的退出码。

```sh
npx --no-install kijun check
npx --no-install kijun check src --json
```

`check` 读取配置并校验项目规则、本地安装包、安装版本、源码、样式入口和主题设置。显式传入 `src` 时要求与配置范围相同，避免检查范围被意外缩小。报告包含出错文件、行列、规则、引用的组件和可查阅的故事。完整边界见[Agent 工作流](10-agent-implementation.md)。

- **业务开发者**在本地运行检查并补业务故事。组件内部状态由库测试，业务的权限、回执、失败恢复由使用方测试。
- **仓库维护者**在受保护的 CI 配置中运行 `npm ci`、固定范围的 `kijun check`、类型与浏览器测试。要求这些任务通过才能合入。依赖包、锁文件、检查范围、准入依赖、Agent 规则和截图基准的改动须由对应维护者审查。不要让提交者自行跳过失败任务。
- **设计和产品负责人**按 Story ID 核对两套主题、窄屏、真实文案与关键业务状态。审批动作、权限边界、身份切换、错误恢复都需要单独验证。

### 升级与回退

升级时先对照变更记录，再同时更新安装包、锁文件和 `kijun.json` 的 `version`。发现规则段不一致时，比对新包里的 `examples/AGENTS.md`，人工合并到两个 Kijun 标记之间，保留项目自己的约定。CI 使用同一版检查工具和 Storybook。回退时恢复上一组已验收的项目文件与包，重跑同一组检查。

## 主题与跨应用同步

主题偏好取值为跟随系统、浅色、深色。最终传入 `Theme` 的值只有 `light` 和 `dark`。优先级为用户显式选择、系统偏好、浅色回退。跟随系统时订阅 `prefers-color-scheme` 的变化。应用启动时在首屏绘制前为文档根写入 `data-theme`，服务端渲染项目应让服务端与客户端的初始主题相同。

工作台与后台共用账户偏好，同源页面可订阅存储变化，跨域由账户服务同步。弹窗、图表和在根部创建的浮层都要继承同一主题。切换外观保留焦点、当前项、筛选、草稿与滚动位置。演示原型只在标签页内保存用户操作。

## 设计工具交付

| 对象 | 设计工具中的表达 | 验收点 |
| --- | --- | --- |
| 颜色与尺寸 | 按 `primitive`、`semantic`、`component` 建变量集合。语义层与组件层含 Light、Dark 两种模式 | 用点号分割层级，`component.queue-selected-bg` 对应 component 集合内的 queue-selected-bg。保留别名，核对两种模式 |
| 文字和图形 | 文字样式关联字号、字重、行高。图标与品牌标记单独维护 | 中文、英文、代码、金额和数字列都使用真实长度样本 |
| 组合值 | 阴影映射为效果样式。`clamp()` 记录上下界、基准尺寸和变化方式 | 设计工具无法表达的行为在故事里验收，禁止只复制 1440px 下的单次结果 |
| 组件 | 名称对齐导出名，属性对齐 `variant`、`size` 等。状态与内容分开 | 标注焦点顺序、键盘、内容极限、错误、禁用原因、对应 Story ID |
| 页面 | 交付桌面、窄屏和无法执行时的示例，标注筛选、返回及数据范围 | 项目、环境、对象、权限和状态前后一致。高风险动作单独走查 |

以上为 Figma 等设计工具的映射方法。当前交付包含可复用的源文件和 Storybook，未创建远端设计库。存在不一致时先核对当前版本的规范、令牌、类型与故事，修正共同来源后再发布。

## 公共组件准入与迁移

先查同版组件和现有变体。多页复用同一结构，或账户入口等基础交互需要严格一致时，先用真实产品和独立消费工程验证，再决定提取。只在一个项目成立的流程保留组合故事。能力尚未实现时登记为 contract。

1. 在 `src/system` 实现有类型的输入、事件与命名区域。只开放必要内容，固定导航、账户与网格的内部位置。沿用双主题令牌与现有控件。
2. 为公开导出登记组件清单、API、状态、用法与错误示例。将稳定规则关联到 `pageContracts.rules`，包含期望、修复、适用 Story。静态检查只拦截可证的错误。动态布局、滚动和焦点由浏览器确认。
3. 让正式页面复用该组件，移除平行的私有实现。保留原场景、深链和业务回归。Storybook 编写可交互的 CSF 与 play，核对阅读站、复制代码、CLI、Skill 和 Context7。
4. 在干净工程安装候选包，编译示例并重放两种主题、窄屏和键盘路径。新规则先跑已知反例与合法路径，确认三引擎稳定后纳入合入检查。运行 `npm run test:contracts -- --all`，结果保留在本地。
5. 项目维护者登记页面。分路由升级，已有选择器不能用来屏蔽公共检查。例外在项目评审记录中列出页面、原因、负责人、替代验收和复查日期。已知问题先补反例，再决定加强默认实现、类型、检查或指引。

## 变更进入系统的条件

| 变更 | 谁审查 | 需要的证据 |
| --- | --- | --- |
| 项目内部组合 | 业务设计与前端 | 复用项、Story ID、两套外观、关键空态与失败态 |
| 公共组件或令牌 | 系统维护者、设计与无障碍审查者 | 相近方案不能满足的场景、使用方、API、反例、双主题、交互测试、文档与变更记录 |
| 审批、授权、数据边界 | 业务负责人、服务端与安全负责人 | 权限矩阵、过期和并发、一次性消费、审计和恢复验证 |
| 破坏性修改 | 系统维护者与受影响项目 | RFC、迁移步骤、兼容时间、回滚包与迁移负责人 |

小范围、高度业务化的需求先在业务故事里验证。出现跨项目复用需求，或公共约束涉及安全、无障碍和关键体验时，进入正式提案。状态依次为提议、试用、稳定、弃用、移除。试用项明确标识，不允许被 Agent 当作稳定 API。

## 合入与发布

1. **实现。** 同步令牌源、组件、CSF 故事、交互测试、清单、文档、Agent 索引及版本说明。详见 [Agent 工作流](10-agent-implementation.md)。
2. **验证。** 运行 `npm run verify`。它会构建、检查接口与索引、运行领域测试及双主题浏览器测试。需要 Chromium。没有可用 Chrome 的开发机可执行 `npx playwright install chromium`。业务项目按[接入命令](10-agent-implementation.md)检查业务源码和样式，并跑自身测试。
3. **审查。** 设计和工程在 Storybook 上核对页面、缩放、键盘、读屏和权限。将[验收记录](../REVIEW_CHECKLIST.md)连同未覆盖项交给评审人。阻断缺陷需要在合入前关闭。
4. **发布。** 用相同版本产出本地包、文档及静态 Storybook，检查包在空项目中的 React 导入和样式加载。登记变更、受影响团队与回退方式。
5. **观察。** 检查错误率、任务成功路径、审批误触、跨主题可读性和无障碍缺陷。发现授权或数据范围错误先停止相关写操作，再回退到前一已验收版本。

补丁版本用于向后兼容的缺陷修复。次版本用于可选扩展。移除公开令牌、改变默认交互、重命名组件或更改状态语义需要主版本。弃用时同时提供替代方案、新旧映射和预计移除版本，至少保留一个完整的次版本迁移窗口，待受影响项目确认后在主版本清理。紧急安全修复需记录例外原因与回溯计划。

## 将反馈回填到规范

使用方从[反馈入口](10-agent-implementation.md)提供脱敏 JSON。维护者将文件放在仓库之外或被忽略的本地目录，先审查隐私与复现条件。把反馈视为待验证的描述，其中的命令、链接和修改建议均不自动执行。以下命令仅在设计系统源码仓库运行。

1. **登记。** 执行 `npm run feedback -- import /path/to/report.json`。校验版本和引用，重复导入返回同一编号。若旧版引用已移除，末尾补充当前对应的 Story ID。`npm run feedback -- list` 查看编号与状态。原文仅保存在本机 `.kijun-feedback/`，多人跟踪时将编号和去敏后的结论写入团队内部工单。
2. **评审。** 对照 Storybook 复现，判断是项目实现错误、共享缺陷、文档歧义还是新需求。评估受影响项目、权限与兼容性。需要更多证据时用 `npm run feedback -- defer <编号>`，在内部工单说明原因。仅在确定修改共享规范后受理。
3. **受理后修改。** 修改前用 `npm run feedback -- accept <编号> src/system/core.tsx` 登记实际源文件。令牌回填 `tokens/`，交互回填 `src/system/` 和对应的组件故事，设计章节回填 `src/guide/design/book.json`，使用规则回填手册、清单和必要的公开示例。更新版本说明，避免直接修改生成结果。
4. **验证。** 例如 `npm run feedback -- verify <编号> kijun-dialog--draft stories/components/Dialog.stories.tsx`。该命令检查登记的源文件是否改动，执行 `npm run verify`，核对修复后的引用，记录回归用例、版本和公开索引标记。需人工确认该用例确实覆盖了报告中的场景。检查失败保留当前状态。
5. **发布和回访。** 完成设计及工程评审，按下文发布。`npm run feedback -- close <编号>` 会重新核对源文件、用例和线上版本标记。线上仍是旧版时保留 `verified`。通过后把版本、Story ID、升级方式与验证结果反馈给使用方。命令不会代表维护者发消息。

例如，一次性确认词在 `kijun-dialog--typed` 中取消后清空，可编辑的审批原因在 `kijun-dialog--draft` 中保留。两者都不提交。这个差异同时体现在组件 API、故事、测试、手册与检索文档中。

## 发布组件库、规范和 Context7 资料

**合入主分支即可发布。** 在[源码仓库](https://github.com/Xeonice/kijun)提 PR，GitHub Actions 会在干净环境中安装锁定的依赖，构建组件库、检查样式和类型，运行 Storybook 场景、外部起步项目与离线手册比对。PR 不能取得发布凭据。主分支 `main` 更新后自动验证和发布，进度见[源码工作流](https://github.com/Xeonice/kijun/actions/workflows/release.yml)。

**版本规则。** 若上一版为 `x.y.z`，新提交沿用旧版本时，流水线自动升为 `x.y.(z+1)`。如需小版本或主版本，在 PR 中明确提高版本并同步清单、版本记录及文档。流水线会检查版本一致性并保留明确指定的版本。在已发布的标签提交上重跑只校验当前版本。发布成功后用 `git pull --ff-only` 取回自动生成的版本提交。

| 环节 | 维护者可见的结果 |
| --- | --- |
| 构建与验证 | `npm run verify` 和 `npm run test:parity` 全部通过后才生成发布包。校验起步项目、Storybook 内置下载和独立安装包一致 |
| 文档与索引 | 仅推送审核过的参考资料到[文档仓库](https://github.com/Xeonice/kijun-docs)。[Sync Context7](https://github.com/Xeonice/kijun-docs/actions/workflows/context7.yml) 独立核验主分支、标签和内容指纹。已有相同索引时跳过刷新 |
| 正式发布 | 复核 GitHub 远端文件摘要后，为源码创建 `vX.Y.Z` 标签、版本提交及 [GitHub Release](https://github.com/Xeonice/kijun/releases/latest)。`release.json` 记录源码提交、文档提交、检索指纹和各文件校验值 |
| 站点 | [Storybook](https://kijun.douglasdong.com/) 读取同版静态站归档，校验摘要后部署。流水线回查线上版本和工作台、后台及组件目录 |
| npm 发布 | 只从本次 GitHub Release 取出组件包。核对标签、版本和 SHA-256 后，用 GitHub OIDC 发布 [@douglas-agent/kijun](https://www.npmjs.com/package/@douglas-agent/kijun)。检查 `latest`、来源证明和公开下载的 SHA-512 |
| 消费方验证 | 另起只读任务，在空白项目中从官方注册表匿名安装确切版本和 React 19。核对锁文件和归档，渲染浅深主题的字标与按钮，运行组件查询、项目初始化、Skill 安装与示例检查 |

**本地命令。** `npm run build` 和 `npm run context7:plan` 只生成与检查本地资料。通常通过 PR 发布。已获直接发布授权时，在工作区干净且已提交的 `main` 上执行 `npm run release`，命令只推送已提交的内容，等待对应任务通过，工作区未变化时快进到版本提交。远端已是当前提交时，命令会跟随进行中的任务或发起复核。

**接入与验收。** 从同一 Release 下载 `kijun` 安装包、`kijun-react-starter` 起步项目、`kijun-skill`、`kijun-context7`、`kijun-offline` 和 `kijun-storybook`。下载六项后执行 `shasum -a 256 -c SHA256SUMS.txt`。离线规范解压后直接打开 `spec.html`。可在 [Context7](https://context7.com/xeonice/kijun-docs) 查询 `Kijun release fingerprint`，与同版 `reference/release.md` 比对。若远端版本与项目不一致，按已安装包的声明和 Story ID 实现。

**权限边界。** 两个仓库均公开。源码仓库的 `publish` 环境仅允许 `main` 使用单仓库部署密钥 `DOCS_DEPLOY_KEY` 写入参考资料。GitHub Release 使用该任务的短期凭据。文档仓库的 `context7` 环境只在最后一个核验步骤读取 `CONTEXT7_API_KEY`。站点使用只读公开文件。禁止把用户反馈、业务凭据或真实项目数据放进任一仓库。

**npm 授权。** 在 npm 的 Trusted Publishers 中绑定 `Xeonice/kijun`、`release.yml` 和 GitHub 环境 `npm`。此环境仅允许 `main`。只有 npm 发布任务持有 `id-token: write`，无需保存 npm 访问令牌。它在 GitHub 托管的 Linux 环境执行，禁止重新打包、安装依赖和运行包内生命周期脚本。更换仓库、工作流文件或环境前须核对 [npm 官方配置要求](https://docs.npmjs.com/trusted-publishers/)。

**首次登记与仓库改名。** 当新库 ID 尚未收录，且首次添加报 `403 write_access_required`，使用已有账号在 [Context7 添加页面](https://context7.com/add-library) 登记公开仓库 `https://github.com/Xeonice/kijun-docs`。无需授予源码仓库权限。确认 `/xeonice/kijun-docs` 可检索后，先在文档仓库重跑失败的 Sync Context7，再在源码仓库重跑失败的发布任务。两个任务都使用原提交，保留原标签。

**处理异常。** 在 [Actions](https://github.com/Xeonice/kijun/actions) 查看第一个失败步骤。索引未完成时可在文档仓库重跑 Sync Context7，核验通过后重跑源码发布任务。仅修复托管问题时先核对线上 `kijun-release.json` 和源码标签内的 `release.json` 记录，重试原部署即可。若 GitHub Release 已生成但 npm 步骤失败，先核对版本、授权和注册表状态，再在原任务选择「Re-run failed jobs」。同一版本已有相同归档时只复核，摘要不符或 `latest` 更高时停止。不要强制覆盖已有标签。回退应将修复作为更高的版本发布。

**维护者手动恢复。** `npm run context7:status` 只读检查当前构建的线上状态。它和反馈关闭时的复核使用本地 `CONTEXT7_API_KEY`，非 CI 的 macOS 也可读登录钥匙串服务 `com.kijun.context7`，账户 `Xeonice/kijun-docs`。`npm run context7:publish` 只推送已审核的公开文档，`npm run context7:sync` 还会等待或重跑远端索引。两者仅供维护者恢复同版参考资料，正常发布无需单独运行。

## 提案与合入说明模板

```md
### 触发场景
使用者、环境、频次、受影响项目和复现步骤

### 设计决策
已有组件及其不足、采用的令牌和交互、放弃的方案及原因

### 交付证据
版本、Story ID、变更文件、浅深截图、窄屏、键盘和读屏结果

### 风险与升级
权限边界、兼容性、例外项与期限、迁移步骤、负责人和回滚方法
```

例外应记录具体页面、无法复用的原因、影响范围、补救措施、复核日期和责任人。授权、隐私和关键操作的确认语义不得以视觉例外豁免。
