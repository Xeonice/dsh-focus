# 10 让 Coding Agent 遵循设计系统

Kijun 约束基础视觉与交互。业务状态机、身份与权限、时效、写入结果由项目独立定义和测试。每次实现都留下可以重放的 Story ID。入口文件为仓库的 [AGENTS.md](../AGENTS.md)。业务项目用 `npm install --save-exact @douglas-agent/kijun@3.5.0` 安装同版本组件包后，在应用根目录执行 `npx --no-install kijun init src`。命令将[消费方规则](../examples/AGENTS.md)附加到项目已有的 `AGENTS.md`。如果 Agent 读取其他项目规则入口，在原入口要求先读取本项目 `AGENTS.md`。业务权限和原有测试要求继续生效。

## 业务项目的必过检查

先按本章「视觉与交互预检」确认布局，构建前核对源码和验收声明。构建后按「在浏览器里验收」验证真实画面和项目故事。

先按[接入步骤](08-adoption-and-governance.md)安装及接入主题。以下示例使用 `src` 目录。Agent 在编码前读取版本和规则，在改动后执行同一版检查，CI 在干净环境复验。

```sh
npx --no-install kijun preflight ui --layout queue --json
npx --no-install kijun show kijun--home --json
npx --no-install kijun show kijun-queue--keyboard --json
npx --no-install kijun token queue-selected
npx --no-install kijun check src
```

初始化默认寻找应用根目录下的 `src`、`app`、`pages`、`components`、`styles`。显式参数优先。应用可在 `kijun.json` 中审查下列配置。示例中的 `approvedPackages` 仅在项目使用这些非 UI 依赖时填写。

```json
{
  "version": "3.5.0",
  "roots": ["src"],
  "approvedPackages": ["react-router-dom"]
}
```

| 问题 | 处理方式 |
| --- | --- |
| 应用没有使用正确的包 | 校验直接依赖、安装位置、本地包是否存在、清单、索引及配置版本。应用根目录有新版 npm 锁文件时对照依赖和安装版本，有 SHA-512 记录时还校验本地包内容。CI 仍须执行干净安装 |
| 只挂了主题，页面仍手写控件 | 检查实际出现的公开组件 JSX 或元素调用、原生控件、模拟角色与原生元素自定义交互。命名导入支持别名。普通标题、文字、布局和数据图形保留自身语义 |
| 引用私有路径、非组件或其他 UI 库 | 使用公开导出，不能把模式当组件。React 及本地模块可以直接使用。其他运行时包由维护者核实用途并按包名登记，常见 UI 库及图标库不可登记 |
| 颜色、层级或组件样式分叉 | 核对一次样式引入及主题设置。检查普通 CSS、静态内联样式、令牌覆盖、未知变量、颜色字面量、数字层级和私有样式类 |
| 规则被删除、目录为空或语法错误 | 检查失败。CI 固定命令中的完整目录列表，防止只检查一个临时文件。禁止自动跳过失败的路径或改写评审基准 |

**CI 示例**。将下面两行加入应用已有的受保护任务。不要在管道或捕获错误时丢失退出码。其他构建、类型、测试和人工审查任务继续执行。React 的 Hooks 检查也放进这个任务，配置见[接入手册](08-adoption-and-governance.md)的「打开 Hooks 检查」。

```sh
npm ci
npx --no-install kijun check src --json
```

退出码 `0` 表示本次静态检查通过，`1` 表示发现违规，`2` 表示命令、配置、安装或路径问题。CI 对两个非零状态都阻止合并。`files` 按文件列出静态引用，`stories` 给出同版参考故事，`issues` 指出出错行列。它们帮助定位实现，不能证明 Agent 阅读了规范或运行了故事。

**覆盖边界**。扫描指定根路径内的 JS、JSX、TS、TSX 及普通 CSS，跳过声明文件、隐藏目录、依赖和构建产物。测试、模拟数据和故事仍检查违规。常见的 `*.test.*`、`*.spec.*`、`*.stories.*`、`*.story.*` 以及 `test/`、`tests/`、`__tests__/`、`__mocks__/`、`__fixtures__/`、`stories/` 中的文件不计入业务应用的主题、组件和样式接入证明。路径别名对应的实际源码也应包含在 `roots`。检查不执行项目代码，无法穷举动态样式、复杂转发、运行时生成的 DOM、其他模板语言或根目录以外的实现。CSS 预处理器等未覆盖实现应单独审查。验证真实渲染需保留业务故事、交互回归、双主题截图和评审记录。

## 从其他项目检索与实现

**先识别项目安装的版本。** 起步模板带有项目级 Skill。已有项目在安装组件包、执行 `init` 后，用下面的命令检查并安装。命令只写入当前项目，已有同名文件不一致时会停止，保留本地修改。

```sh
npm ls @douglas-agent/kijun --depth=0
npx --no-install kijun skill --dry-run
npx --no-install kijun skill
```

Skill 位于 `.agents/skills/kijun-design/`。也可以从 Storybook「研发指南 / 快速开始」下载独立 ZIP，把里面的 `kijun-design` 文件夹放进客户端认可的 Skill 目录。未使用 Skill 的客户端从 `AGENTS.md` 进入同一套规则。升级时将旧目录与新包的 `skills/kijun-design/` 对比后合并。正式包从团队渠道获取，[公开资料仓库](https://github.com/Xeonice/kijun-docs)只分发参考文档与 Skill。

**远程找方向，本地核对实现。** 在允许使用外部服务的项目中，按 [Context7 客户端说明](https://context7.com/docs/installation)启用 MCP。使用 `query-docs` 时直接指定库 ID [`/xeonice/kijun-docs`](https://context7.com/xeonice/kijun-docs)，例如查询 `Dialog dismissOnBackdrop busy Storybook`。客户端只支持库名搜索时，应核实返回的库 ID 和来源仓库。只发送公开 API 名和版本，禁止附带客户数据、源码、路径、日志、草稿或反馈。

| 要确认的问题 | 在项目中核对 |
| --- | --- |
| 远端是否对应这个版本 | 查询 `Kijun release fingerprint`，与相应版本标签下 `reference/release.md` 的标记及本地版本比对 |
| 应用怎样组合队列和详情 | `npx --no-install kijun show kijun-queue--keyboard --json`，核对 `selected.storyExample` 与焦点顺序 |
| 审批原因能否保留 | 对比 `kijun-dialog--draft` 与 `kijun-dialog--typed`，确认关闭、草稿和提交行为 |
| 筛选后审的是哪一条 | 查 `kijun-splitview--filtered-approval`，用两条同名申请分别验证批准与驳回 |
| 关闭后如何继续核实 | 查 `kijun-dialog--receipt-recovery`，确认决定与执行回执分离 |
| 窄屏主导航怎么实现 | 查 `kijun-drawer--navigation` 与 `nav-drawer-width`，核对展开名称、计数、背景和焦点 |
| 实现能否合入 | `npx --no-install kijun check --json`，再运行应用自己的类型检查和浏览器测试 |

查不到库、版本不符、网络受限或结果不完整时，直接查已安装包的 CLI、类型、只读 MCP 和对应版本 Storybook。不要拿远端最新的 Props 填进旧版项目。项目规则、锁文件和必过的 CI 检查持续有效。

## 报告示例或规范问题

在组件示例工具栏点铅笔图标「反馈此示例」。设计章节、手册、工作台和后台页面说明均有「反馈」。核对版本和引用，填写场景、实际行为、预期与影响，选择「下载反馈」。下载内容只在本地生成。同一示例弹窗关闭后重开可继续编辑，离开页面或切换示例前先下载。

没有浏览器时可用以下命令生成同样结构的草稿。先选择未使用的文件名，填写完成后再执行第二行。用组件名查到对应 Story ID 后再定位具体变体，章节可使用 `design/approvals` 或 `docs/10`。

```sh
npx --no-install kijun feedback kijun-dialog--draft > kijun-report.json
npx --no-install kijun feedback --check kijun-report.json
```

校验只拦截部分常见敏感内容。人工检查并去除身份、真实业务对象和生产数据后，经项目批准的内部渠道交给维护者。不要上传公开仓库、Context7 或未经批准的服务。维护者按[接入与治理手册](08-adoption-and-governance.md)受理、回填和复验。

## 先找故事

在本仓库运行。查询直接读取已构建的本地文件，支持在末尾加 `--json`。程序读取时使用 `npm run --silent design` 屏蔽 npm 的命令标题。

```sh
npm run design -- find 待审批任务
npm run --silent design -- show design/approvals --json
npm run design -- show ApprovalReview
npm run --silent design -- show Queue --json
npm run design -- show kijun-button--loading
npm run --silent design -- show compose--query-table --json
npm run --silent design -- show GetProps --json
npm run design -- token queue-selected
```

设计系统以 Storybook 为主入口。先打开[图文规范](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)对应的 Docs。以[生产审批](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/approvals)为例，`design.sections` 返回决策依据、表格和正反例，`design.destinations` 对应 Storybook 中的原型、组件与关联文档链接。通过 `design.offline` 能在包内打开相同的文章。实现时继续查具体页面及组件的故事。

输入 `npm run --silent design -- show components/Button --json` 可同时获取 `docsHref` 与 `offline`。也可直接传入 Storybook 或阅读页复制的链接，命令只在包内查询，不会访问该链接。查公开组件的具体 Story ID 时，`selected.docsHref` 和 `selected.offline` 可直接定位到该变体。产品模式和扩展约定各有独立 Docs，只有已实现的模式才提供交互 Story。需要新增展示内容时，维护同一份 CSF 与章节源，禁止在阅读页另写一套交互。

| 收到的任务 | 首先查看 | 然后核对 |
| --- | --- | --- |
| 工作台增加待处理对象 | `kijun--home`、`kijun-appshell--default` | `AppShell`、`QueuePage`、`EvidenceBlock`。切换对象只更新选择，详情和主操作同步 |
| 把生产审批加入详情 | `kijun--approvals`、`flow--approval-review` | `ApprovalReview` 是模式。完整证据、目标确认、一次性授权和执行回执由业务方衔接 |
| 修改后台路由配置 | `admin--edit`、`admin--changes` | 权重预览、保护上限、双人审核、当前生效版和审计事件 |
| 新增批量权限设置 | `PermissionMatrix`、`BulkActionBar` | 两者都是扩展约定。组合 `Checkbox`、`DataTable`、`Dialog` 和明确的服务端权限校验 |
| 处理深色下的选中项 | `kijun-queue--keyboard`、`foundation--colors` | 查 `queue-selected`、`focus-inverse`，核对当前项、悬停和焦点的独立表达 |

实现弹窗时先查 `npm run --silent design -- show Dialog --json` 和 `show Drawer`。2.0 起默认点击蒙层请求取消。取消回调不能复用业务提交函数。需保护编辑时显式传入 `dismissOnBackdrop={false}`，等待回执时使用 `busy` 并锁定自定义页脚。用鼠标拖选、触屏点按、Esc 和 Tab 复验，再检查焦点返回位置。页面流程可在构建后运行 `npm run test:pages`。

从其他设计系统迁移时先查[组件对照](11-component-coverage.md)。可以执行 `npm run --silent design -- show Modal --json` 查到 Dialog，也可以用 `show ProTable` 查看 QueryTableExample 的组合方式，再用 `show QueryTable` 查组件。对照名只用于检索，生成代码时只采用返回的 `publicImport` 和当前版本的 API。执行 `show Util` 或 `show GetProp` 可得到 `typeOnly` 与 `typeImport`。GetProps、GetProp、GetRef 只做类型导入。维护规范站同样需要复用公开组件，先查已有的 Field、SelectField、Menu、Collapse、Anchor、Button 和 DataTable。

高级组合的 Story ID 返回可复制的 `selected.storyExample`。例如 `compose--query-table` 用 QueryTable 组合了 Field、DataTable、Pagination、EmptyState 与 Status，调用方负责真实查询。对 `typeOnly` 结果采用 `typeImport`，避免将类型作为运行时对象导入。

消费项目安装本地包后，把 `npm run design --` 换成 `npx --no-install kijun`。无需安装远程插件或向外部提供源文件。查询无结果或组件缺失时，先检查版本与同义名，禁止猜测属性。需要新增公共组件时按[治理流程](08-adoption-and-governance.md)提交。

## 连接只读 MCP 服务

命令行与 MCP 查询同一个已安装版本。业务项目安装组件包后，可在支持 stdio 的客户端注册服务。以下配置适用于使用 `mcpServers` 的客户端。使用 Node.js 24，工作目录为业务项目根目录。从其他目录启动时用 `mcp.mjs` 的绝对路径。

```json
{
  "mcpServers": {
    "kijun": {
      "command": "node",
      "args": ["./node_modules/@douglas-agent/kijun/dist/mcp.mjs"]
    }
  }
}
```

本设计系统仓库先执行 `npm run build:storybook`，将路径换成 `./dist/mcp.mjs`。升级包后重启客户端中的服务。进程通过标准输入输出接收协议消息，只读取包内索引和令牌目录，不打开网络端口，不读取业务文件，也不执行示例代码。安装组件包不会自动修改任何客户端配置。

| 工具 | 输入 | 下一步 |
| --- | --- | --- |
| `list_components` | 无参数 | 核对版本、可用组件、业务模式、扩展约定和页面 |
| `find_design` | `query` 传入「待审批任务」 | 按需求定位名称及 Story ID |
| `get_reference` | `name` 传入 `design/approvals` | 读取与评审人相同的章节、示例地址和相关规则 |
| `get_reference` | `name` 传入 `Queue` | 核对 `kind`、`api`、`stories`、`docsId` 和可用令牌 |
| `get_reference` | `name` 传入 `kijun-queue--keyboard` | 读 `selected.storyExample` 的 TSX、关联页面与键盘约定 |
| `get_token` | `query` 传入 `queue-selected` | 在业务 CSS 使用返回的变量，检查两种主题 |

示例下方的「复制 Story ID」可直接提供查询名。返回的 `docsHref` 相对于同一版本的 Storybook 根目录。需要独立示例时，等价命令为 `npm run --silent design -- show kijun-queue--keyboard --json`。公开组件和高级组合的具体故事包含 `selected.storyExample`。它与同一故事在 Docs 中未调参时复制的内容一致。图标示例使用 `@douglas-agent/kijun` 的 `Icon`，可从 `Icon.names` 查询可用名称。Agent 应替换演示数据和回调，按业务权限实现写操作，用本项目的测试验证行为。接入服务不自动强制代码风格，仍需使用项目规则和提交前检查。

## 以什么为准

| 要解决的问题 | 依据 | 禁止推断 |
| --- | --- | --- |
| 能导入什么 | 当前版本的包、[类型](https://kijun.douglasdong.com/bundle/dist/index.d.ts)和[组件清单](../component-manifest.json) | 必须三者相符。页面标题、图标名和内部文件名不代表公开导出 |
| 如何使用和验证 | 对应 CSF 故事的 `args`、`render`、`play` 与文档 | 不把示例的假数据、测试回调或测试依赖带进产品 |
| 什么颜色和几何尺寸 | `tokens/` 源、[令牌目录](https://kijun.douglasdong.com/bundle/dist/catalog.json)、两套主题画布 | 相同的浅色值可能在深色下分开。按用途选择变量 |
| 业务行为 | 领域规则、真实 API 及[运行](05-agent-harness-patterns.md)与[后台](06-admin-console-patterns.md)规范 | 不以按钮可见性代替权限校验，不以模拟成功代替服务端回执 |
| 文字与可达性 | [内容与无障碍](07-content-a11y-and-performance.md)及组件键盘测试 | 不把自动化结果写成读屏实测结论 |

## 在系统仓库读 Storybook 的最新数据

仅用原生命令获取 `kijun-*` 公开组件。页面、业务模式与扩展约定不提供可导入的组件，使用 `npm run --silent design -- show flow--approval-review --json` 等查询定位故事源码。检查原生输出中的 `error` 字段，成功退出并不保证每个故事都能抽取代码。原生故事片段可能省略数据、含有测试函数或引用仓库私有样式。使用随包查询中的 `selected.storyExample` 作为消费项目的起点，完整类型以安装包内声明为准。

修改中的源码可能比随包索引更新。下面的 Storybook 11 原生命令在本仓库内使用，不需要打开开发服务器。各命令只读本地项目，输出适合程序读取的 JSON。

```sh
npx --no-install storybook tools docs list --no-attach --json
npx --no-install storybook tools docs show --id kijun-queue --no-attach --json
npx --no-install storybook tools docs show-story --storyId kijun-button--loading --no-attach --json
```

`npm run build:storybook` 会从静态构建的 `index.json`、组件清单和 Storybook 生成的文档数据构建[随包索引](https://kijun.douglasdong.com/bundle/dist/agent-index.json)。索引记录版本、组件种类、调用片段、参数、状态、页面及 Story ID。`file` 和 `source` 指向同版本设计系统仓库内的相对路径。随包提供的 `examples/` 可直接查阅，其他项目不应依赖这些内部路径。业务仓库按包版本读取它，避免绑定 Storybook 内部文件布局。若源码、故事、清单或包出现不一致，修复来源后重新运行验证。

## 核对页面的真实依赖

执行 `npm run --silent design -- show admin--edit --json`。先读 `rendered`，再对需要复用的名称执行 `show InputNumber` 等命令。Storybook 与离线「页面示例」共用这份结果。

- `rendered` 记录固定示例初次渲染直接调用的公开组件，包含外壳和经过业务封装的组件。组件内部依赖不重复计入。两种主题的结果需要一致。
- `related` 是重点组件与业务模式的阅读入口。模式由多个组件组合，不能按模式名导入。页面示例只列在该状态中实际出现的 React 组件。
- 蒙层、移动导航、菜单和失败反馈等交互状态需用真实点击及键盘路径检查。即便该状态未出现在默认画面，源码检查仍会扫描对应文件。
- 页面源码从包入口导入。录入、链接、弹层、表格、游标等契约先在组件库实现并添加 Story，然后再接入业务页面。不要直接拼原生控件、模拟交互角色或从系统私有文件导入。

## 实现范例

需求是为「待审批任务」加一列可浏览的队列。在 `integration--task-inbox-example` 中切换项目，体验选择重置与空态返回。先记录项目范围、读写身份、任务 ID 与运行状态。选择 `SplitView` 和 `Queue`，以列表中有效 ID 驱动检查面板。无权、空结果和上次选择失效时提供返回路径。只有显式点击「审查请求」才打开证据。

1. 从 [TaskInbox.tsx](../examples/TaskInbox.tsx) 复用组合方式。传入 `scopeKey`、`rows`、`mode`、`onInspect`、`onBack`。用项目、环境与身份组成稳定键，切换时取消在途请求，一并清理旧数据和选择。空态支持返回项目选择。数据由项目注入，组件不持有服务端权限。
2. 为长标题、键盘、无数据和观察者补故事。编辑视觉时同时看 `kijun--home` 和 `admin--admin`，检查滚动、动作顺序和选中态。
3. 在 `play` 中先限定顶栏、队列、详情或对话框，再按角色和完整的可访问名称查控件，模拟用户操作，再断言实际面板内容、焦点和禁用状态。风险操作需要反例，至少包含错误目标和拒绝路径。
4. 将新增的概念贡献给组件库前，区分已有组件组合、领域模式和可跨项目复用的组件。

## 命令与检查范围

| 命令 | 覆盖范围 |
| --- | --- |
| `npm run check` | 工作台、组件、规范站和 Storybook 的 TypeScript |
| `npm run test:stories -- stories/components/Queue.stories.tsx` | 在浏览器中对指定故事执行两套主题的渲染与交互测试 |
| `npm run test:starter` | 在独立目录解压同版项目模板，干净安装，验证规则、类型、应用、四个业务故事及浅深色交互。用 `KIJUN_SHOTS` 指定保留截图的目录 |
| `npm run test:static` | 在构建后检查 Storybook 文档检索、目录、参数双向同步、复制代码、独立调试、双首页视觉基准、窄屏布局与离线规则页 |
| `npm run check:pages` | 用语法树检查页面、CSF 页面故事和阅读界面。完整构建还会在公开入口记录实际渲染并校验说明页引用 |
| `npm run verify` | 构建、令牌、领域测试、示例、文档、索引、导出一致性与浏览器回归 |
| `npx --no-install kijun init src --dry-run` | 预览要新增的项目配置和 Agent 规则文件 |
| `npx --no-install kijun preflight ui --layout queue --project --config kijun.browser.mjs --json` | 在构建前合并检查源码与验收配置，不执行配置 |
| `npx --no-install kijun check src --json` | 项目版本与范围、Agent 规则、组件、主题与样式检查，生成结构化结果 |
| `npx --no-install kijun-check src` | 消费方普通 CSS 中未知变量、重写系统变量、十六进制与常见函数颜色、非零数字层级 |

桌面基准保存在设计系统仓库的 `tests/focus-reference.json`。以 1440 × 900 核对工作台与后台主区域位置、尺寸、圆角以及选中项、面板和主操作的前景与背景。Storybook 与独立原型分别验证浅色和深色。几何读数允许 0.6 CSS px 的亚像素误差，色值要求完全匹配。测试无法判断信息层级、文案和真实员工的使用体验，仍需人工复核。出现偏差先查来源，只有已评审的规范变更才能更新基准。

旧命令 `kijun-check` 只检查传入路径中的普通 CSS 文件，会跳过依赖和构建目录。它无法判断所有 CSS 语法、命名颜色、内联样式和业务语义。必须另做类型检查、故事交互、键盘与视觉复核。不要扫描系统自己的令牌定义文件。

## 交付给审查者

```md
需求与影响范围
采用的设计系统版本、组件、令牌和 Story ID
新故事或更新的故事
浅深、桌面、窄屏截图与交互步骤
已执行的命令及结果
仍需人工确认的权限、读屏、真实数据或异常路径
```

业务方装包和版本策略见[接入规范](08-adoption-and-governance.md)。无法使用浏览器时可先提交清单与源码比对结果，明确列出未验证的画面，不将其标成已验收。

## 按路由选择页面组件

先选外框，再选内容。项目维护者将路由登记在 `kijun.json`，保留原有的 version、roots、approvedPackages。下面的 pages 放在同一层。`entry` 指页面源码，`root` 可指向不同的父布局，省略时与 entry 相同。配置路径默认 `kijun.browser.mjs`。没有注册表的消费项目仍可在各自的浏览器配置中声明 frame 和 content。

```json
{
  "pages": {
    "home": {
      "entry": "src/Application.tsx",
      "root": "src/main.tsx",
      "frame": "app",
      "content": "queue",
      "capabilities": { "account": true, "project": true },
      "config": "kijun.application.mjs",
      "route": "/"
    }
  }
}
```

| 决策 | 可选值 | 实现边界 |
| --- | --- | --- |
| 外框 | `app`、`hosted`、`standalone` | app 在应用根使用一次 AppShell。复用宿主或独立单页无需重复导航 |
| 内容 | `queue`、`records`、`queryTable`、`detail`、`formPreview`、`review`、`custom` | 分别使用 QueuePage、RecordBrowser、QueryTable、DetailLayout、FormPreviewLayout、ReviewLayout 或自定义内容。嵌入队列使用 SplitView |
| 能力 | `account`、`project`、`notifications`、`search`、`theme` | app 默认有账户，匿名应用显式设置 account 为 false。其他能力按项目已有操作声明。工作台传 account，宿主可以直接使用 AccountMenu |
| 验收地址 | `/` 或项目内路径 | 使用静态产物可直接打开的路径，例如 `/#/records`。多个入口用 `--page` 分别运行 |

```sh
npx --no-install kijun preflight ui --page home --json
npx --no-install kijun show kijun-appshell--default --json
npx --no-install kijun show kijun-appshell--expanded --json
npx --no-install kijun show kijun-accountmenu--opened --json
npx --no-install kijun preflight ui --page home --project --json
npm run typecheck
npm run build
npm run build:storybook
npx --no-install kijun browser --page home --engine all --record --json
```

从 `examples` 里的具体故事进入 `selected.storyExample`。页面结构来自[组件选择表](04-core-components.md)，正式页面提供可对照的渲染结果。采用 `AppShell` 与 `QueuePage` 的完整首页可按[独立工程示例](../examples/application/README.md)复现。应用 CSS 只引入一次。保留 body 零外边距，直接放入页面组件，避免额外列宽。项目故事声明了 storybook 依赖时可用 `storybook/test`。

**未登记路由。** 动工前先用 `kijun preflight ui --frame app --content queue --json` 得到 `page.rules`、尺寸和真实示例。已写入项目源码和验收配置后追加 `--project --config kijun.browser.mjs`。原项目要求选择器时可复制计划中的 `shell` 与 `queue.rows`。配置中的声明和登记值必须一致。业务方不得通过减少能力、修改定位标识、导入未使用组件、隐藏空外框或改窄 roots 规避验收。

**逐步定位。** 首次保存后先查 `kijun check --json` 和项目类型检查。检查器会跟踪本地模块、别名、实际使用与明确的嵌套冲突。Flex、Grid、Masonry、Space 的静态 `gap` 按同版 API 中的数字集合校验。`spacing` 会给出可选值和源码位置。若值由未解析的变量或后续展开决定，应由类型检查和实际渲染再确认。动态包装和路径别名如无法判定会记录 `resolve-layout`。浏览器再查实际区域、可访问名称、相对位置和交互。`checks[].probes` 按状态记录结果，在 HTML 报告对照实测、预期、修复与截图。

**等待状态变化。** 在 CSF 的 `play` 里用 `waitFor` 验证弹窗可见、关闭和焦点返回。只查到对话框节点不能证明入场动画已完成。按键滚动后等位置稳定才检查日志末行。

**提供覆盖数据。** 完整首页至少用两条可选记录和长详情或可滚动日志，在 951 × 720、1024 × 720 下用 Tab 进入详情并连续 PageDown 读到日志末行，再 Shift+Tab 返回队列，检查标题、搜索与焦点行完整可见。把末行滚到只露出一部分，按 End、Home 时焦点行应完整进入列表边界。检查 1440px 与 320px 的账户开关、菜单和焦点，390px 打开导航后切到桌面。用 `kijun-queuepage--evidence` 对照详情滚动。给 `EvidenceBlock` 外再加限高或独立纵向滚动，会让键盘停在外层底部却看不到日志结尾。短样例无法证明长内容时应增加项目样例。其他页面只启用适用项，服务端查询还要覆盖实际加载阶段。验证排序后回到表头、翻页后回到当前页、重试后回到结果，等待期间移到其他控件后不被抢焦。窄屏用 Tab 到最后一个排序列，等待实际滚动完成再测表名文字与排序按钮的焦点框是否都在表格可视区。用项目 play 或 scenarios 核对错误定位和移除入口后的回焦。数据、权限、写入与恢复由项目独立判定。

## 视觉与交互预检

**旧命令继续兼容。** `standalone` 对应独立内容，`queue` 对应内嵌队列，`shell` 对应带导航的队列首页。运行第一条命令查看 `visual`、`interaction`、`references` 与 `selectors`。按界面实际包含的控件查同版示例，不要求项目实现全部示例。第二条命令用于写完源码、准备构建时。

```sh
npx --no-install kijun preflight ui --layout queue --json
npx --no-install kijun preflight ui --layout queue --project --config kijun.browser.mjs --json
```

**构建前按需选择检查。** `--project` 使用与 `kijun check` 同一套源码规则，读取 `kijun.json` 中的完整范围。`--config` 只解析项目内的本地声明。可以单用任一参数，也能一起收集问题。React 起步模板的 `npm run preflight` 同时核对两项。没有项目源码和配置参数时只生成计划。

| 检查 | 构建前能判定的错误 | 浏览器确认 |
| --- | --- | --- |
| 排版和布局 | 固定字号、字重、间距、圆角、阴影、时长与错误类型的语义令牌。例如 `border-radius: var(--ah-space-4)` | 长文本、断点、缩放与最终位置 |
| 文字对比度 | 同组 `color` 与纯色背景直接引用同版不透明令牌时，分主题验算。小于 18.67px 或明确为非粗体且小于 24px 的文字按 4.5∶1 检查。字号、字重不明时低于 3∶1 拦截，其余临界配色提示复核 | 继承、叠加、渐变、悬停、禁用和选中内层文字 |
| 名称与可达性 | 根据同版 API 检查必需的 `label`、`title`、`caption`，以及无名称的按钮、覆盖可见文字的静态 `aria-label`、空链接、直接嵌套的操作控件、隐藏的可操作控件和正数 `tabIndex` | 动态名称、无障碍树、读屏与真实按键顺序 |
| 焦点与目标 | 显式清除键盘轮廓且未提供替代样式，按钮内联尺寸小于 `--ah-target-min` | 实际焦点可见度、返回位置和最终点击面积 |
| 输入与弹层 | 同时传受控值和初始值、可编辑受控输入缺少更新路径、受控弹层缺少关闭回调或仅传空函数 | 输入、只读、加载、错误、Esc 和蒙层策略 |
| 验收计划 | 缺布局选择器、重复或缺失的故事、`play` 不属于 `stories`、空场景或解构 `check` 后未使用或直接传入常量 | 元素可见、故事实际运行、断言与中间状态截图 |

静态检查可识别 JSX、元素工厂、文件内常量和可解析的对象展开。动态样式、翻译和复杂包装可能无法判定。弹层内的聚焦控件在交互中被禁用、隐藏或移除时，验证焦点回到标题。用户已切换到其他可用控件时应保留当前位置，参见 `kijun-dialog--busy`。

**结果要分开读。** `mode: plan` 只列清单，`mode: static` 检查声明。二者的 `executed: false` 都表示未执行项目代码或浏览器。退出码 1 时沿 `issues` 的文件、行号、规则或字段修复。退出码 2 表示参数、路径、版本或静态解析等错误。静态配置可用文件内常量、对象展开、本地函数、故事 ID 数组或本地对象的 `Object.keys`。动态工厂无法证明通过。保留原有逻辑，在评审后显式实测。

**迁移旧配置。** 旧 `approval` 命令参数和配置档兼容运行并给出 `warnings`。统一改用 `preflight ui` 和 `profile: 'page'`。保留项目自定义的 `scenarios`、`play` 与 `checkStory`。如果项目依赖原有审批结果、弹窗目标或 `queue.count` 数据条数检查，迁入本项目测试。UI 工具不再跟踪工单和审批结果。

## 在浏览器里验收

查 `kijun check --json` 的 `browserReview.targets` 或组合预检的 `project.browserReview.targets`。例如 `text-contrast` 对应字号未定的临界配色，`queue-keyboard` 对应方向键，`dialog-focus` 与 `dialog-dismiss` 对应焦点和关闭策略。`accessible-name`、`expanded-navigation-name` 对照实际显示的文字与计数，`panel-scroll` 检查面板内滚动。

### 页面切换后的阅读起点

完整视图切换由路由宿主管理。Kijun 工作台按页面、对象和作用域识别页面变化。独立页面可在稳定挂载的根布局用 `useLayoutEffect` 比较前后视图键。仅在新整页需要从头阅读时把实际滚动区回到起点，再聚焦 `main` 或 `PageHeader` 的主标题。单纯使用 `preventScroll` 可能留下一个在屏幕外的焦点。已有弹层、证据锚点或历史记录恢复时，交给对应的定位逻辑。同对象数据刷新不得强制回顶或抢焦点。

验收时先在 320px 和 390px 视口向下滚动，再切换页面。分别检查目标角色、焦点和目标可见边界。重复刷新同一页，确认阅读位置保留。表格位于窄栏时还要核对 `kijun-changesummary--values` 的零值、空字符串与布尔值。内容宽度不足 220px 时聚焦表格，用方向键查看最右列。

### 准备应用和故事

React 起步模板已经带有依赖、四个业务故事、交互断言与 `kijun.browser.mjs`。在安装浏览器后运行 `npm run verify`。使用已有项目时，先核对 Node 24、组件包版本、Storybook 版本和测试环境。下面是首次配置时的参考命令。已有同类依赖时沿用锁文件，浏览器版本须与 Playwright 对应。

```sh
npx --no-install kijun browser --help
npm install -D --save-exact playwright@1.66.1 axe-core@4.14.1
npx --no-install playwright install chromium firefox webkit ffmpeg
npx --no-install kijun browser --init
```

`--init` 只在文件不存在时复制同版的收件箱示例。先改成项目自己的选择器、模拟数据、业务断言和 Story ID，再执行。配置是本机运行的 Node 模块，必须审查其来源与改动。静态检查、检索和初始化都不会执行它。

### 在应用根目录执行

```sh
npx --no-install kijun check --json
npm run typecheck
npm run build
npm run build:storybook
npx --no-install kijun browser --json
npx --no-install kijun browser --engine all --record --json
```

类型与构建命令按项目替换。修改后先重建，避免对旧产物验收。默认运行 Chromium，macOS 检测到 Chrome 时优先使用它。也可以设置 `KIJUN_BROWSER_CHANNEL=chrome`。通过 `--engine chromium`、`firefox`、`webkit` 或 `all` 指定引擎。CI 可用 `KIJUN_BROWSER_ENGINES=all` 设置默认值。焦点、跨断点和叠层改动应重放全部引擎。不得用模拟 UA 充当实际引擎。

命令给应用与 Storybook 分别启动临时回环服务器，关闭后释放端口。测试使用新的浏览器上下文，阻止外部请求、WebSocket 和写入请求。只用本地资源、测试时钟和可控的模拟服务，不要传入登录状态或真实业务数据。这个边界不限制配置文件自身的 Node 权限。

### 配置字段

`kijun.browser.mjs` 默认导出一个对象。多个业务入口可分别使用 `--config tests/settings.browser.mjs` 等配置。构建目录和配置必须在项目内，不经过符号链接。

| 字段 | 约定 |
| --- | --- |
| `appDir`、`storyDir` | 默认 `dist` 和 `storybook-static`，分别包含应用入口、故事索引与 iframe。使用 Storybook 11.1 的预览事件，升级后重放正反例 |
| `profile`、`ready` | 所有界面使用 `page`。`ready` 应唯一定位可见入口 |
| `themeRoot`、`setTheme(page, mode)` | 默认查询 `html[data-theme]`。局部主题用容器选择器，手动模式操作真实按钮。逐次等待主题、字体和过渡稳定 |
| `clock` | 可选的带时区 ISO 时间。用 `page.clock` 控制界面的时间变化。等待 UI 稳定前恢复走时 |
| `queue` | 使用 `rows` 选择器定位可见行。可选 `statuses` 为非空短标签数组，仅测匹配文本的排版。`measurement.queue.labels` 为实际测量数。零表示未覆盖，数据或状态变化交给项目测试 |
| `frame`、`content`、`capabilities`、`route` | 使用登记项或显式声明时通过组件公开区域定位。示例见上文。 |
| `shell` | 旧版完整首页提供 `rail`、`header`、`queue`、`panel`、`mark`、`expand`、`wordmark`、`openNav`、`drawer` 九个选择器。用业务元素、角色和可见属性定位，避开组件私有类名 |
| `stories`、`play` | 业务项目的完整 Story ID 数组，均非空。`play` 是必须有交互断言的故事子集。可选 `checkStory({ id, page, check })`，声明后需为每个故事执行断言 |
| `scenarios` | 每项为独立运行的异步函数，接收 `{ page, check, audit }`。每项至少有一个来自页面的 `check(布尔结果, '失败说明')`。禁止用常量代替结果 |

在关键中间态调用 `await audit('review', 'dialog[open]')`。阶段名在同一场景内唯一，使用英文、数字、连字符或下划线，避开内置的 result、failure。检查最内层可见文字与实际背景，适用于纯色及可计算的透明叠加。无法确定背景时提示人工复核。配置示例见包内 `examples/kijun.browser.mjs`。

### 示例场景

用控件的可访问名称定位入口。下面的检查可放进项目的 `scenarios`，替换按钮名称并按组件实际配置调整关闭方式。键盘打开后确认焦点进入弹层，在弹层可见时复核对比度，最后确认焦点回到入口。

```js
async function keyboardDialog({ page, check, audit }) {
  const trigger = page.getByRole('button', { name: '打开设置' })
  const dialog = page.getByRole('dialog')
  await trigger.press('Enter')
  await dialog.waitFor()
  check(await dialog.evaluate(el => el.contains(document.activeElement)), '焦点未进入弹层')
  await audit('open', 'dialog[open]')
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  check(await trigger.evaluate(el => el === document.activeElement), '焦点未返回入口')
}
```

注意 `check` 每个场景至少调用一次。`audit` 额外采集当前界面。覆盖键盘焦点、可见名称、溢出、指定区域文字对比度和 axe 规则。只有终态截图无法证明已经关闭的弹窗或菜单是否可读。

### 判断结果与保留证据

常规页面按 1440、1024、390、320px 和浅深两种主题实拍。有队列或完整首页时加测 1280、951、950、801、800、540px。完整首页另查导航展开、抽屉、Esc、跨断点关闭与面板几何。逐页记录横向溢出、脚本和网络错误。四个常规宽度和场景终态执行 axe，展开的菜单或叠层用 `audit` 单独复核。自定义场景默认在 1440px 浅色运行，其他主题及尺寸按业务另开场景。故事按实际参数运行。

退出码 0 表示配置内自动检查通过，1 表示存在差异，2 表示配置或环境错误。缺少必要的故事、没有执行 play、抛出交互异常、出现控制台错误均不通过，即使随后收到成功事件。检查 `test-results/kijun-browser-*/report.html` 和同目录 `report.json`。加 `--record` 会为自定义场景保存 WebM，录屏依赖 Playwright 的 ffmpeg。

核对 `manual` 里的 axe 未判定规则。对照无障碍树、实际界面与读屏结果，记录尚未验收的部分。报告、截图和录屏仅供本地验收，禁止提交到公开仓库或发到 Context7。验收记录区分原始失败、修复版本和仍未覆盖的路径。

### 页面停不下来

报告出现 `render-loop`，表示没有人操作时页面仍在不停重渲染。画面看起来可能正常，实际一直占用处理器，输入和滚动会变慢。生产构建不会报错，只看截图和控制台发现不了。

常见原因是 effect 更新了状态，依赖里又有每次渲染都新建的对象、数组或函数。下面的 `filters` 每次都是新对象，所以 effect 每次都会执行，`onChange` 又让上层重新渲染。

```tsx
const filters = { status, keyword }
useEffect(() => {
  onChange(filters)
}, [filters, onChange])
```

如果循环由点击触发，中间又等一个立刻完成的 promise，例如模拟接口，整页会直接卡死。这时报告会同时出现 `render-loop` 和操作超时。

1. 用开发模式打开同一页面，在控制台查 `Maximum update depth exceeded`，React 会指出组件。没有这条警告时，更新多半隔着请求或计时器，用 React DevTools 的 Profiler 找反复渲染的组件。
2. 能从已有状态算出来的值，在渲染时直接计算。用户操作引起的更新写在事件里，不用 effect 转手。
3. 确实需要 effect 时，依赖改用 `status`、`keyword` 这样的字符串或数字。必须传对象时，由创建它的组件用 `useMemo` 保持同一个引用，回调用 `useCallback`。
4. 重新构建，用 `kijun browser` 复验同一页面。

每项检查的 `renders` 有三个数。`commits` 是渲染总数，`chain` 是没有外部触发时连续重渲染的最长次数，`idle` 是截图期间每秒的渲染次数。`chain` 超过 50，或截图期间渲染超过 50 次且折合每秒超过 600 次，就会报出。操作、计时器和动画帧会让 `chain` 重新计数，因此正常的动画、轮询和逐字输出不会误报。

`commits` 为 0 说明没有观察到 React，不能当作通过。检查也可能漏报两种循环，一种是每轮都等真实请求返回，另一种是单次渲染要二十多毫秒，中间又隔着计时器。静止页面的 `idle` 应为 0，数值偏高时按上面的步骤排查。
