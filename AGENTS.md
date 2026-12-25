# Kijun · Coding Agent 工作规则

本仓库只维护已选定的桌面分栏设计。工作台和所有管理后台共享一套设计语言。动手前读 [DESIGN.md](DESIGN.md) 与 [Agent 工作流](docs/10-agent-implementation.md)。

## 先定位再实现

设计与研发共用[图文规范](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)。先按当前场景查询章节，如 `npm run --silent design -- show design/layout --json`。用 `design.sections` 检查布局与断点，沿 `design.destinations` 进入对应故事。修改图文规范时编辑 `src/guide/design/book.json` 和同目录的示例组件，并同步相关实现手册。

1. 确认布局、可操作控件与用户下一步。用 `npm run design -- find 队列` 定位现有故事。工作台首页从 `kijun--home` 开始，后台从 `admin--admin` 开始。
2. 执行 `npm run design -- show Queue`，检查组件类型、使用边界、公开属性、键盘和相关故事。可替换为组件名、模式名或 Story ID。消费方接入参考 `integration--task-inbox-example`。用 `npm run design -- token queue-selected` 查语义令牌。若索引缺失或正在修改源定义，先执行 `npm run build:storybook`。
3. 用 `npm run --silent design -- show kijun-queue--keyboard --json` 查对应故事的 `selected.storyExample`。可选的只读 MCP 服务提供 `find_design`、`get_reference`、`get_token`、`list_components`。通过 `get_reference` 的 `name` 传入组件名查看 API，传入公开组件或高级组合的 Story ID 获取独立 TSX。配置在[实现手册](docs/10-agent-implementation.md)。
4. 查询 `kijun-*` 公开组件的最新接口时执行 `npx --no-install storybook tools docs show --id kijun-queue --no-attach --json`，需要某个变体时使用 `npx --no-install storybook tools docs show-story --storyId kijun-button--loading --no-attach --json`。原生命令只用于公开组件，检查返回内容中的 `error` 字段。页面和业务模式请用 `npm run --silent design -- show <Story-ID> --json` 查真实故事路径和组合规则。查阅故事里的真实交互和源码。对生成结果与源码的差异先重新构建定位。
5. 只将 `kind=react` 当作可导入的组件。`pattern` 组合现有组件和项目逻辑，`contract` 先按契约补齐设计和测试。不要猜包名、Props、插槽或状态值。

完整首页先查 `npm run --silent design -- show kijun-appshell--default --json` 和 `npm run --silent design -- preflight ui --frame app --content queue --json`。使用 `AppShell` 的 account 集成 `AccountMenu`，内容直接放 `QueuePage`，禁止叠加外层网格。完整应用页头用 `PageHeader`，按需选择 `RecordBrowser`、`QueryTable`、`DetailLayout`、`FormPreviewLayout` 或 `ReviewLayout`，证据和字段差异用 `EvidenceBlock` 与 `ChangeSummary`。`AppShellExample` 和 `QueryTableExample` 是场景。`compose--query-table`、`flow--app-shell` 继续用于检索示例。

消费项目优先按 `kijun.json` 的 pages 执行 `kijun preflight ui --page home --project --json`，构建后显式执行 `kijun browser --page home --engine all --record`。未登记项目可于可信的浏览器配置中独立声明 frame 与 content。旧参数 `--layout shell`、`queue`、`standalone` 保留。按 `component-manifest.json` 的 pageContracts 维护规则，检查 `scripts/page-structure.mjs`、`scripts/browser`、起步模板、Skill 和 Context7。运行 `npm run test:contracts -- --all` 验证三引擎。设计系统只检查基础视觉与基础交互，业务验收由项目维护。

## 对照和复用

- 用[组件对照](docs/11-component-coverage.md)从 Ant 名称定位本包实现。执行 `npm run --silent design -- show Modal --json` 获取 Dialog 的公开用法。仅将 `typeOnly` 条目的 `typeImport` 用于类型导入。
- 高级组合使用 `compose--query-table` 等具体 Story ID 查询 `selected.storyExample`。业务项目负责数据、权限与错误恢复。不得从公共包导入组合名。
- 规范站及文档中的导航、表单、表格、对话框、抽屉和操作控件也复用 Kijun。交互示例从 CSF 或 `examples/Compositions.tsx` 生成，避免单独维护展示用控件。
- Storybook 是权威入口。只改共享的 `src/guide/Content.tsx`、对应章节、组件清单或 CSF 故事，不为 HTML 单写示例。路由在 `scripts/publication.mjs` 登记，不能临时按标题推测路径。修改后从两个入口核对同一示例和主题，确认 `docsHref` 与 `offline` 指向同一内容。变体使用 `selected.docsHref`。用户发来规范链接时，可以直接将带引号的完整链接传给 `show`，只查询包内索引。

- 修改已有页面先查对应 Story ID 的 `rendered`，它来自页面初次渲染。`related` 用于定位相关场景。页面从 `@douglas-agent/kijun` 导入，业务适配器只处理数据、权限和导航。操作图标使用 `Icon`，名称从 `Icon.names` 查询。项目标志和数据图形可以按业务绘制。缺失的公用控件先补组件、故事、清单和测试。
- 修改消费项目的检查规则时同步 `scripts/ui-source.mjs`、`scripts/project-rules.mjs`、`examples/AGENTS.md` 及接入手册。在构建后执行 `node --test tests/test-adoption.mjs`，验证实际安装的包可离线运行，并复核快速开始的下载文件。
- 页面改动先执行 `npm run check:pages`。新增交互态单独检查，避免只验证默认截图。

## 修改范围

- 在 `tokens/`、`src/`、`stories/`、`.storybook/`、`component-manifest.json` 和文档源上修改。`dist/`、`preview/`、`storybook-static/`、`.storybook/generated/` 由构建产生。
- 业务端从 `@douglas-agent/kijun` 命名导入并加载 `@douglas-agent/kijun/kijun.css`。使用公开 `--ah-*` 变量，禁止复制工作台的私有类名或覆盖主题。新增变量同步两种模式。
- 保留页面的键盘选择、面板滚动与焦点返回路径。管理后台沿用相同壳层。用[预检手册](skills/kijun-design/references/preflight.md)检查令牌用途、基础视觉、控件名称和变更回调。
- `AppShell` 内置窄屏主导航，独立导航抽屉查 `kijun-drawer--navigation`。在 951、1024px 用长证据检查面板滚动，在展开菜单与窄屏抽屉检查名称和计数。核实生成 TSX 的实际文字和焦点与故事一致。
- 示例中仅使用虚构且脱敏的数据，保留既有示例的状态与测试。新业务规则由对应项目决定，不纳入通用 UI 检查。
- 公开组件对照 Storybook 的 Docs 查导入、属性、组合、事件与令牌，再到 Default 和具体变体调试。组件参数必须有类型注释，演示代码从故事生成。同步检查已复制的 TSX 与 Agent 返回的示例。
- `Dialog` 和 `Drawer` 默认点击蒙层取消。取消路径不能执行写入或丢弃草稿。需保留输入时显式配置 `dismissOnBackdrop={false}`，提交期间用 `busy` 并禁用自定义页脚动作。检查跨边界拖选、Esc 与焦点返回。
- 新交互在对应的 CSF 故事里补充可操作状态及 `play` 断言。涉及公开 API 时同步组件清单、使用规范、版本说明和适用页面。

## 检索与回填

- 公开文档库 ID 为 `/xeonice/kijun-docs`。Context7 仅用于查询公开术语、组件和属性，按当前包复核。禁止把项目源码、反馈文件、密钥和业务数据发给检索服务。
- 对外组件改动时核对 `context7/` 中的英文摘要与合成示例、项目 Skill 和版本。按[治理手册](docs/08-adoption-and-governance.md)验证反馈、修改正式源并添加回归。日常 `npm run verify` 不对外发布。源码仓库合入 `main` 后会自动提交发布版本、公开安装包、规范和示例，并通过受保护的 `npm` 环境发布到官方注册表。核对发布摘要、来源证明与独立项目的匿名安装结果。不要从本地重复发布或配置长效 npm 令牌。只在明确获准直接发布、已经提交且工作区干净时运行 `npm run release`。不要提交本地反馈、凭据或生成目录。对公开文档主分支的推送会触发远端索引，核对发布命令返回的 Actions 任务和当前版本指纹。工作流与远端脚本在 `context7/ci/` 维护。

## 完成前

整页切换由宿主维护阅读起点。在窄屏滚动后跳转，确认焦点与目标的可见边界。同一对象刷新、锚点与历史返回保留相应位置。核对变更表嵌入窄栏时的短值换行和键盘可达性。

消费项目按 [浏览器验收手册](skills/kijun-design/references/browser.md)验证。静态检查的 `browserReview.targets` 用于定位，`executed: false` 表示尚未运行浏览器。维护验收逻辑时同步测试、起步模板、外部 Skill 与 Context7 资料。补充失败示例，确认错误能够拦截合并。项目配置是受信任的 Node 代码，只能在显式验收时执行。

对焦点、弹层和断点改动，用 Chromium、Firefox、WebKit 重放高风险交互。记录未运行和待人工复核的项目，报告、截图和录屏只留本地。

运行 `npm run verify`。涉及跨页面状态或弹层时，可在构建后用 `KIJUN_RECORDINGS=/tmp/kijun-review npm run test:pages` 重放并保留录屏。双端视觉偏差按 `tests/focus-reference.json` 定位。先比较 Storybook 与产品源码，不得为通过测试自动改写评审基准。在 `npm run storybook` 中核对浅深、桌面、窄屏及键盘路径，按 [REVIEW_CHECKLIST.md](REVIEW_CHECKLIST.md) 记录证据。答复列出受影响的 Story ID、界面变化、测试结果、截图和未覆盖项。没有运行的检查不得写成通过。外部消费项目可采用[项目模板](examples/AGENTS.md)。
