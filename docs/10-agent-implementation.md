# 10 让 Coding Agent 遵循设计系统

Agent 应能从一个业务需求定位到页面、组件、令牌和验收条件。每次实现都留下可以重放的 Story ID。入口文件为仓库的 [AGENTS.md](../AGENTS.md)。业务项目用 `npm install --save-exact @douglas-agent/kijun@3.0.1` 安装同版本组件包后，在应用根目录执行 `npx --no-install kijun init src`。命令将[消费方规则](../examples/AGENTS.md)附加到项目已有的 `AGENTS.md`。如果 Agent 读取其他项目规则入口，在原入口要求先读取本项目 `AGENTS.md`。业务权限和原有测试要求继续生效。

## 业务项目的必过检查

先按[接入步骤](08-adoption-and-governance.md)安装及接入主题。以下示例使用 `src` 目录。Agent 在编码前读取版本和规则，在改动后执行同一版检查，CI 在干净环境复验。

```sh
npx --no-install kijun show kijun--home --json
npx --no-install kijun show kijun-queue--keyboard --json
npx --no-install kijun token queue-selected
npx --no-install kijun check src
```

初始化默认寻找应用根目录下的 `src`、`app`、`pages`、`components`、`styles`。显式参数优先。应用可在 `kijun.json` 中审查下列配置。示例中的 `approvedPackages` 仅在项目使用这些非 UI 依赖时填写。

```json
{
  "version": "3.0.1",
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

**CI 示例**。将下面两行加入应用已有的受保护任务。不要在管道或捕获错误时丢失退出码。其他构建、类型、测试和人工审查任务继续执行。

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
| 工作台增加待处理对象 | `kijun--home`、`kijun-splitview--default` | `Queue`、`Status`、`SplitView`。切换对象只更新选择，详情和主操作同步 |
| 把生产审批加入详情 | `kijun--approvals`、`flow--approval-review` | `ApprovalReview` 是模式。完整证据、目标确认、一次性授权和执行回执由业务方衔接 |
| 修改后台路由配置 | `admin--edit`、`admin--changes` | 权重预览、保护上限、双人审核、当前生效版和审计事件 |
| 新增批量权限设置 | `PermissionMatrix`、`BulkActionBar` | 两者都是扩展约定。组合 `Checkbox`、`DataTable`、`Dialog` 和明确的服务端权限校验 |
| 处理深色下的选中项 | `kijun-queue--keyboard`、`foundation--colors` | 查 `queue-selected`、`focus-inverse`，核对当前项、悬停和焦点的独立表达 |

实现弹窗时先查 `npm run --silent design -- show Dialog --json` 和 `show Drawer`。2.0 起默认点击蒙层请求取消。取消回调不能复用业务提交函数。需保护编辑时显式传入 `dismissOnBackdrop={false}`，等待回执时使用 `busy` 并锁定自定义页脚。用鼠标拖选、触屏点按、Esc 和 Tab 复验，再检查焦点返回位置。页面流程可在构建后运行 `npm run test:pages`。

从其他设计系统迁移时先查[组件对照](11-component-coverage.md)。可以执行 `npm run --silent design -- show Modal --json` 查到 Dialog，也可以用 `show ProTable` 查看 QueryTable 的组合方式。对照名只用于检索，生成代码时只采用返回的 `publicImport` 和当前版本的 API。执行 `show Util` 或 `show GetProp` 可得到 `typeOnly` 与 `typeImport`。GetProps、GetProp、GetRef 只做类型导入。维护规范站同样需要复用公开组件，先查已有的 Field、SelectField、Menu、Collapse、Anchor、Button 和 DataTable。

高级组合的 Story ID 返回可复制的 `selected.storyExample`。例如 `compose--query-table` 组合了 Field、DataTable、Pagination、EmptyState 与 Status，调用方负责真实查询。对 `typeOnly` 结果采用 `typeImport`，避免将类型作为运行时对象导入。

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
3. 在 `play` 中按角色和可访问名称查控件，模拟用户操作，再断言实际面板内容、焦点和禁用状态。风险操作需要反例，至少包含错误目标和拒绝路径。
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
