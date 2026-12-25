# Kijun 设计系统

**Kijun 3.5.0** 是工作台和管理后台共用的正式设计系统。浅色和深色共享一套黑白灰规范。主操作依靠明暗反差，当前对象使用灰底与短竖线。状态与风险同时使用文字和语义色。

[在线 Storybook](https://kijun.douglasdong.com/) · [版本与下载](https://github.com/Xeonice/kijun/releases/latest) · [构建与发布](https://github.com/Xeonice/kijun/actions/workflows/release.yml) · [Context7](https://context7.com/xeonice/kijun-docs)

## 阅读设计规范

**Storybook 是设计规范的主入口。** 设计语言、组件用法、业务模式、页面说明、实现手册和验收规则都可以在其中查阅。无需开发环境时直接打开[同版阅读页](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)。

| 我想了解 | 阅读入口 |
| --- | --- |
| 组件与覆盖范围 | [组件总览](https://kijun.douglasdong.com/bundle/preview/spec.html#/components) · [Ant Design 对照](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/coverage) · [选型与高级组合](docs/11-component-coverage.md) |
| 设计依据与真实使用场景 | [设计价值观](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/values) · [实践案例](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/cases) |
| 全局样式 | [色彩](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/colors) · [布局](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/layout) · [字体](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/font) · [图标](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/icons) · [暗黑模式](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/dark) · [边框与阴影](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/shadow) |
| 操作规则与页面模板 | [设计模式](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/overview) · [数据录入](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/data-entry) · [工作台](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/workbench) · [详情页](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/detail) |
| 工作台和后台如何做决定 | [生产审批](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/approvals) · [恢复与重试](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/recovery) · [配置变更](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/governance) · [审计追溯](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/audit) |
| 外部项目与 Agent | [项目 Skill、Context7 与反馈](docs/10-agent-implementation.md) · [维护者回填与发布](docs/08-adoption-and-governance.md) · [公开参考资料](https://github.com/Xeonice/kijun-docs) |
| 专项规则与下载 | [数据可视化](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/charts) · [图形化](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/graphics) · [动效](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/motion) · [无障碍](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/accessibility) · [资源索引](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/resources) |

在 Storybook 工具栏选择「阅读版」，或在随 Storybook 提供的阅读页选择「Storybook」，可带着当前主题、章节与示例切换。临时修改的 Controls 和未保存的示例输入只在当前实例生效。直接打开本地文件时，「Storybook 路径」可复制匹配的相对地址。

两端均使用侧栏作为主导航，窄屏可从菜单打开同一份目录。组件页通过「本页目录」跳转到示例、属性、事件或设计令牌。示例下方的图标支持查看代码、复制代码、复制 Story ID、重置、独立调试和反馈。悬停或用 Tab 聚焦即可看到操作名称。离线文件使用前四项操作。在阅读版或 Storybook 的文档正文中按 ⌘ K 或 Ctrl K 搜索章节、组件、页面和令牌。可直接输入 `kijun-button--loading` 打开「提交中」的用法和示例。Storybook 侧栏保留原生故事搜索。

## 选择页面结构

工作台和后台复用 `AppShell` 与 `AccountMenu`。完整首页的正文直接放 `QueuePage`，嵌入已有页面的队列用 `SplitView`。记录摘要、查询比较、详情、编辑预览和审阅的组件选择见[组件手册](docs/04-core-components.md)。从[完整应用示例](examples/application/README.md)开始，用同版 CLI 提取可编译的首页和浏览器配置。

按[路由检查说明](docs/10-agent-implementation.md)在 `kijun.json` 分开登记外框、内容和能力。新项目可先用 `npx --no-install kijun preflight ui --frame app --content queue --json` 查示例和规则。起步包默认演示嵌入式任务收件箱。旧版命令和两个历史场景入口继续可用。

## 业务项目接入

在 React 19 项目根目录安装 [Kijun 组件包](https://www.npmjs.com/package/@douglas-agent/kijun)，按实际源码目录调整 `src`。将锁文件和 `kijun.json` 一同提交，确保开发机和 CI 使用同一版本。

```sh
npm install --save-exact @douglas-agent/kijun@3.5.0
npx --no-install kijun init src
npx --no-install kijun skill
```

**新项目**从静态 Storybook「研发指南 / 快速开始」下载 React 起步模板，解压并执行 `npm ci` 和 `npm run dev`。`npm run storybook` 打开项目自己的四个故事。按模板 README 准备测试浏览器后执行 `npm run verify`，检查组件、类型、构建、交互与双主题。生成模板时，`starters/react/` 中的源码会与同版组件包、项目规则及锁文件一起打包。

**离线接入**可下载[同版安装包](https://github.com/Xeonice/kijun/releases/download/v3.5.0/kijun-3.5.0.tgz)到 `vendor/`，将上面的安装命令替换为 `npm install ./vendor/kijun-3.5.0.tgz`。只选一种安装方式。

在入口引入一次 `@douglas-agent/kijun/kijun.css`，用 `Theme` 或 `data-theme` 设置主题，再导入公开组件。参见[接入步骤](docs/08-adoption-and-governance.md)与[任务收件箱](examples/TaskInbox.tsx)。

```sh
npx --no-install kijun show admin--edit --json
npx --no-install kijun preflight ui --layout queue --json
npx --no-install kijun check src
```

**构建前**按[视觉与交互预检](skills/kijun-design/references/preflight.md)选择单页 `standalone`、嵌入队列 `queue` 或完整首页 `shell`。已有项目先用 `npx --no-install kijun browser --init` 生成并适配示例。用 `npx --no-install kijun preflight ui --layout queue --project --config kijun.browser.mjs --json` 同时检查源码和验收声明。起步模板已将这一步放在构建前。

**构建后**按[浏览器验收](skills/kijun-design/references/browser.md)运行 `npx --no-install kijun browser --json`。焦点、弹层和跨断点改动可用 `--engine all --record`。在 `test-results/kijun-browser-*/report.html` 查看实拍、断言和未判定项。报告只留本地。

**检查范围**包括同版组件与令牌、浅深主题、布局、控件名称、键盘、表单和弹层。业务流程、权限和数据由消费项目单独验收。升级已有项目请按[迁移说明](docs/08-adoption-and-governance.md)合并规则并保留项目测试。

## 打开 Storybook

使用 Node.js 24。在仓库根目录执行以下命令。首次启动时安装依赖，日常迭代只需最后一行。

```sh
npm ci
npm run storybook
```

打开终端给出的本地地址，默认端口为 6006。「设计规范」下有 45 篇读者指南。「研发指南 / 快速开始」提供安装方式和可操作的首个示例。在「页面」的示例下方查看本页直接使用的组件，点击名称打开对应文档。用 `npm run --silent design -- show admin--edit --json` 查询同一份清单。

从「组件 / 组件总览」按名称、用途或令牌筛选 95 个 React 组件和 6 个组合示例。两边的侧栏都采用通用、布局、导航、数据录入、数据展示、反馈、其他、Kijun 专用和高级组合的分类。

1. 打开「通用 / Button 按钮 / Docs」。查看导入方式和用法，在「属性」中将 `variant` 切成 `danger`。展开「查看代码」，核对语法高亮后的属性和文案。修改属性会同步更新代码，复制所得是可直接使用的 TSX 纯文本。文档也列出适用的事件、结构、键盘行为、其他示例和令牌。
2. 进入「Default」或点击「独立调试」。在桌面右侧用 Controls 调整参数，在 Actions 查看已连接的回调。在「Kijun 专用 / Queue 对象队列」直接切换任务，检查属性表与当前选项是否一致。
3. 打开「项目示例」，对照工作台和管理后台。页面直接渲染产品 React 源码，各故事的状态独立。需要连续操作时使用[完整原型](https://kijun.douglasdong.com/bundle/preview/index.html)。
4. 打开「Agent 与 MCP」，按[实现手册](docs/10-agent-implementation.md)接入随包的本地命令或只读 MCP 服务，按同一个 Story ID 获取示例。
5. 从「组件总览」切到「Ant Design 对照」，选择「1.3 新增」或「原有对应」查看具体差异。搜索 `Modal` 可进入 `Dialog`，搜索 `ProTable` 可查看 `QueryTableExample` 的组装方式与完整代码，搜索 `QueryTable` 可查公开 API。

| 入口 | 故事或文档 | 用途 |
| --- | --- | --- |
| 研发指南 | 快速开始、项目示例、Agent 与 MCP | 安装、检索、组合与自动化接入 |
| 工作台与后台 | `kijun--home`、`admin--admin` | 对照两个首页，查看全部 16 个页面 |
| 设计基础 | `foundation--colors`、`foundation--tokens` | 查看颜色、对比度及令牌用法 |
| 组件调试 | `kijun-button--default`、`kijun-queue--keyboard` | 查类型、使用规范、边界与键盘行为 |
| 高级组合 | `compose--query-table`、`compose--editable-table` | 复制完整的查询、分页或行内编辑示例，按本项目的权限接入数据 |
| 业务模式 | `flow--approval-review`、`flow--route-editor` | 走查目标校验、授权及生产配置 |
| 跨项目接入 | `integration--task-inbox-example` | 切换存在相同任务 ID 的两个项目，再验证空项目的返回路径 |
| 交付 | `review--review` | 记录评审结果、复制清单 |

`npm run build:storybook` 生成静态站和 Agent 索引。`npm run serve:storybook` 在本机浏览已构建版本。静态站应通过 HTTP 打开。无开发环境时可以使用下方的本地 HTML。

## 独立原型与离线资料

| 想做什么 | 打开哪里 | 首先看什么 |
| --- | --- | --- |
| 体验完整工作台 | [工作台首页](https://kijun.douglasdong.com/bundle/preview/index.html) | 切换任务，查看审批证据、执行过程与恢复点 |
| 对照后台 | [后台首页](https://kijun.douglasdong.com/bundle/preview/index.html#/admin) | 选择异常路由，检查延迟、分流、申请与审计 |
| 查视觉和交互细则 | [设计规范站](https://kijun.douglasdong.com/bundle/preview/spec.html) | 16 个页面示例、双主题、组件、模式和可勾选的验收清单 |
| 在项目中复用 | [开发接入](docs/08-adoption-and-governance.md) | 本地 React 包、CSS、令牌、接入示例与版本策略 |
| 让 Coding Agent 遵循 | [AGENTS.md](AGENTS.md) · [快速规则](DESIGN.md) | 先定位 Story ID，再查[组件清单](component-manifest.json)和[机器可读索引](https://kijun.douglasdong.com/bundle/dist/agent-index.json) |

两个 HTML 入口都可以直接在本地浏览器打开，不需要启动开发服务器。二者放在同一目录，规范里的「打开原型」会进入对应的可交互页面。仓库内源码和 Markdown 链接需要保留仓库的目录结构。

**试用弹窗。** 从[变更审核](https://kijun.douglasdong.com/bundle/preview/index.html#/changes/chg_204)点「拒绝」并输入原因。拖选文字到蒙层，输入会保留。单击蒙层取消，原申请仍待处理。进入侧栏的「设置」，关闭「点击蒙层关闭弹窗」，再点蒙层会留在当前输入框，按 Esc 仍能取消。独立原型在当前标签页保存偏好，Storybook 以各自的页面故事为准。React 组件使用 `dismissOnBackdrop={false}` 保留旧行为。见[迁移说明](CHANGELOG.md)。

## 一轮完整走查

1. 从[任务队列](https://kijun.douglasdong.com/bundle/preview/index.html#/home)选择待审批任务。点击「审查请求」，核对生产环境、工具、实际目标、预检和完整请求。批准只授权一次。回到任务详情再模拟执行。
2. 打开[执行详情](https://kijun.douglasdong.com/bundle/preview/index.html#/run/run_7a94c112)，切换代码变更、运行日志和结果。再到[沙箱恢复](https://kijun.douglasdong.com/bundle/preview/index.html#/sandboxes/run_4e11b209)查看内存上限、前一次执行和快照位置。
3. 从[后台首页](https://kijun.douglasdong.com/bundle/preview/index.html#/admin)选择 `auth-eval`，进入[编辑路由](https://kijun.douglasdong.com/bundle/preview/index.html#/edit/auth-eval?example=1)。提交之后检查生效值。通过账户菜单切换成另一位管理员，审核该申请，再从审计回看修改前后的值。
4. 切换浅深主题，确认阅读上下文保留。切换观察者身份，确认上一个身份的搜索和草稿不再显示，写操作受限。需要回到初始数据时，在工作区设置中重置演示。

原型使用本地模拟数据。它不访问真实仓库、不调用模型、不执行生产操作，也不代替服务端鉴权和持久审计。规范内的页面标本使用固定示例时钟，独立原型使用当前演示会话的时间基准。示例时刻不同属于预期行为。

## 实现手册目录

| 章节 | 核心决策 |
| --- | --- |
| [01 设计原则与词汇](docs/01-principles-and-glossary.md) | 品牌、对象模型、任务与运行、授权与执行 |
| [02 视觉基础与令牌](docs/02-foundations-and-tokens.md) | 颜色、字体、间距、光影、图标、层级、动效和主题 |
| [03 布局与导航](docs/03-layout-and-dashboard-shell.md) | 应用壳、页面模板、断点、选择保持、深链与快捷键 |
| [04 组件规范](docs/04-core-components.md) | 部件、状态、交互、可访问名称、接口与用法 |
| [05 运行与审批](docs/05-agent-harness-patterns.md) | 任务、沙箱、一次性授权、恢复、流式日志和评测 |
| [06 后台与审计](docs/06-admin-console-patterns.md) | 资源、路由、生产变更、双人审核、权限与历史事实 |
| [07 内容与无障碍](docs/07-content-a11y-and-performance.md) | 文案、数值、数据图形、键盘、读屏、性能和国际化 |
| [08 接入与治理](docs/08-adoption-and-governance.md) | 设计交付、React 接入、Figma 映射、贡献和升级 |
| [09 参考与适用边界](docs/09-references.md) | 官方设计系统、标准依据及其在 Kijun 中的落点 |
| [10 Agent 实现](docs/10-agent-implementation.md) | 读 Storybook、查索引、复用组件、补故事、验收和提交证据 |
| [11 组件对照](docs/11-component-coverage.md) | 按场景查 Ant Design 对应项、类型工具、迁移范围和六个高级组合 |

[验收清单](REVIEW_CHECKLIST.md)用于功能合入与版本发布。[版本记录](CHANGELOG.md)说明本次交付范围及旧入口的迁移方式。

## 维护与构建

开发环境使用 Node.js 24 和 npm。首次安装按锁文件运行。浏览器测试使用 Chromium。没有可用 Chrome 的开发机先运行 `npx playwright install chromium`。浏览独立原型无需安装依赖。

```sh
npm ci
npm run verify
npm pack
```

- `npm run tokens` 编译主题、检查别名与批准的颜色组合，并更新 `dist/tokens.css` 和目录数据。
- `npm run build` 检查 TypeScript，生成 React 包、类型、主题、离线 HTML、Storybook、可复制的代码示例和 Agent 查询数据。
- `npm test` 运行源码级回归测试。`npm run verify` 还会检查构建、链接、示例、导出、样式、Story ID、双主题浏览器用例、双端首页视觉基准和静态站交互。
- `npm run test:interactions` 在构建后重放六组跨页面操作。需要留存录屏时，先运行 `npx --no-install playwright install ffmpeg`，再执行 `KIJUN_RECORDINGS=/tmp/kijun-review npm run test:interactions`。每次写入单独的本地目录，不会录制浏览器以外的内容。
- `npm run test:pages` 在构建后检查列表返回、任务草稿、审批执行、双人发布、拒绝重提、弹窗关闭、短屏输入和触屏图表。使用 `KIJUN_RECORDINGS=/tmp/kijun-review npm run test:pages` 可保存每条路径的 WebM。录屏使用项目内置的示例数据。
- `npm run test:parity` 对刚构建的静态站逐页检查。在相同的正文宽度下对照 Storybook 和阅读版的内容、示例代码与关键元素布局，按页面路径和窗口宽度定位差异。
- `npm run check:pages` 检查工作台、管理后台、规范站和页面故事中的原生控件与私有导入。
- 静态 Storybook「快速开始」可下载 Agent Skill。同版文件 `kijun-skill-3.5.0.zip`、`kijun-context7-3.5.0.zip` 位于 `storybook-static/bundle/`。`npm run build` 自动生成检索资料，合入 `main` 后由[发布工作流](https://github.com/Xeonice/kijun/actions/workflows/release.yml)自动验证、发布六个交付包、刷新 Context7、部署同版 Storybook，再通过 GitHub OIDC 发布到 npm 并检查匿名安装。参阅[版本规则与恢复流程](docs/08-adoption-and-governance.md)。
- 构建完成后可在 `storybook-static/bundle/kijun-3.5.0.tgz` 取得同版组件包。同一目录的 `kijun-react-starter-3.5.0.zip` 是已完成初始化的项目。在根目录执行 `npm pack` 可以单独生成本地测试包。正式版由 CI 使用已核对摘要的归档发布。

两个入口共用 `src/guide/Content.tsx` 与 `src/guide/Examples.tsx`。组件示例以 `stories/components/*.stories.tsx` 为准，组合以 `examples/Compositions.tsx` 为准。构建时从 `scripts/publication.mjs` 生成路由和搜索记录，并用 Storybook 的实际索引验证。请勿独立编辑生成的 HTML。

「设计规范」的文章、顺序和关联链接维护在 `src/guide/design/book.json`，图例由同目录的 React 组件渲染。Storybook、离线页与 Agent 按同一来源生成。新增或调整文章后运行 `npm run build:storybook`，检查全文检索、上一页与下一页、章节链接和关联示例。通过 `npm run design -- show design/approvals` 可以直接读取对应规则。

维护时编辑 `tokens/`、`src/`、`stories/`、`.storybook/` 配置、`component-manifest.json`、`docs/` 和根目录 Markdown。`dist/` 与 `preview/` 是可直接交付的构建结果，修改源文件后重新生成。打包前检查[验收清单](REVIEW_CHECKLIST.md)，避免单独修改生成文件。

## 交付边界

组件清单将交付物分为三种。`react` 对应包中 95 个可导入的组件，`pattern` 对应 11 个产品内模式和 6 个高级组合，`contract` 对应批量操作、权限矩阵、流式日志和评测对照四项扩展约定。扩展约定需要业务方实现与验证。本项目不包含 Figma 团队库或生产业务后端。
