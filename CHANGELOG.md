# Kijun 版本记录

## 3.5.0 · 2026-12-26

- `kijun browser` 新增 `render-loop` 检查。页面没有操作却不停重渲染时会报出，动画、逐字输出和有终点的更新不受影响。原本就在空转的页面，升级后验收会开始失败。原因和修法见[实现手册](docs/10-agent-implementation.md)的「页面停不下来」。
- `QueuePage` 支持多个筛选。把两个以上的控件并排传给 `filters`，会在搜索框下方另起一行。选项名称较长时，单个筛选也会换到下一行，不再把搜索框挤窄。`Dropdown` 省略 `children` 时，按钮直接显示当前选项。见新增的 `kijun-queuepage--filters`。
- `Queue` 与 `QueuePage` 的分组标题可以传文字或任意级别的标题元素，字号、颜色和间距一致。此前只有 `QueuePage` 里的 `h2` 有样式。`QueuePage` 会把文字标题渲染成 `h2`。
- `DetailLayout` 的辅助列自带 14px 边距，文字和分隔线不再贴着详情面板。项目自己加过内边距的，升级后可以去掉。
- 搜索框的清除按钮改用主题里的文字颜色，点击范围为 24px。此前 Chrome 显示浏览器默认的蓝色。队列搜索框的整个高度都可以点击。
- 队列首页只有一个筛选按钮时，右边与页头按钮对齐。此前多伸出 4px。
- 起步模板加入 React Hooks 检查，随 `npm run verify` 一起运行。已有项目的配置见[接入手册](docs/08-adoption-and-governance.md)的「打开 Hooks 检查」。
- 项目规则新增四条。打开 Hooks 检查，修改没有存成草稿时离开前先询问，日期和时间用现成组件，操作结果只显示在对应的对象上。升级时把 `examples/AGENTS.md` 的改动合并到项目的 `AGENTS.md`，否则 `kijun check` 会报规则不一致。

- [查看相对于 3.4.1 的源码变更](https://github.com/Xeonice/kijun/compare/v3.4.1...v3.5.0)。同版安装包、示例和规范可从 GitHub Releases 下载。

## 3.4.1 · 2026-12-25

- 修复装有多套中文字体的 Linux 上，同一页面随机混用两种中文字体的问题。正文与代码字体加入 `Noto Sans CJK SC` 和 `Source Han Sans SC`，已安装时中文固定使用，标题里的中文与英文粗细也保持一致。英文、数字和标点的字形不变，macOS 与 Windows 仍按原有顺序取字体。
- 修复 `kijun browser` 偶尔误报队列返回失败的问题。检查现在会等详情面板滚动到底并停稳，再继续按键。

- [查看相对于 3.4.0 的源码变更](https://github.com/Xeonice/kijun/compare/v3.4.0...v3.4.1)。同版安装包、示例和规范可从 GitHub Releases 下载。

## 3.4.0 · 2026-12-25

- 本版同时包含下方 3.3.0 的全部改动。3.3.0 未单独发布到 npm。
- 工作台和管理后台从同一个 `AppShell` 装配导航与 `AccountMenu`，首页改用 `QueuePage`。收起时项目显示自定义标志或名称首字。旧的 `flow--app-shell` 继续展示工作台场景。`AppShell` 查公开组件，原模式改名为 `AppShellExample`。
- 修复 951px 及以上长详情撑高整页、返回队列时搜索滚出视口、纵向 Radio 的说明项目高度沿用横向宽度的问题。修复同一详情容器从短记录切到长记录后立即按 Tab 跳过面板的问题。桌面队列的长日志跟随详情纵向滚动，避免按 PageDown 到底后末行仍在内层。
- 新增 `PageHeader`、`RecordBrowser`、`QueryTable`、`EvidenceBlock`、`ChangeSummary`、`DetailLayout`、`FormPreviewLayout` 与 `ReviewLayout`。合计 95 个 React 组件。`ProTable` 和 `compose--query-table` 继续指向 `QueryTableExample`，`QueryTable` 直接查 API。
- 增加按 `frame` 和 `content` 独立选型、`kijun.json.pages` 登记及 `--page` 路由检查。沿用旧的三种布局。预检核对入口、组件、事件和可达性，浏览器按场景测量实际位置、键盘选择、滚动和焦点。
- 更新外部接入示例、Skill、图文规范与 Context7 源。修正固定定位菜单在独立应用中误占整屏、长菜单抢走外层滚动和布局示例在独立画布中宽度不足的问题。下拉菜单使用默认内容时会把可见选项加入可访问名称。
- 队列首页与记录列表在键盘返回时完整显示原先只露出一部分的行。首页两行标题优先均衡换行。修复 WebKit 用地址跳转离开队列时内容区偶尔收窄的问题。补充 Flex 的可选间距和纵向对齐示例。静态检查按同版属性类型校验 Flex、Grid、Masonry 和 Space 的 gap，输出行号和可选值。
- 查询表格为自动列保留最低阅读宽度，显式列宽沿用项目配置。数据表与查询表在窄屏横向滚动时保留表名。用 Tab 移到最后一个排序列时，表名与按钮焦点框都保持可见。
- 查询表格在异步请求替换控件时保留键盘位置。排序后回到列头、翻页后回到当前页、重试成功后回到表格。等待中移走焦点后不抢回。
- 变更摘要按容器宽度分配字段和前后值的空间。320px 视口内嵌套审阅卡片时，布尔值的括号跟随原文。小于 220px 的容器保留表格内键盘横滚。补充跨页焦点与同页刷新、故事和浏览器查询差异的接入说明。
- 审阅布局统一正文和决定区间距。选中项失效时隐藏旧证据和操作，保留其余待办。弹窗入口使用 `aria-haspopup="dialog"`，表单确认步骤可传 `submitOpensDialog`。
- 修正窄屏顶栏中「生产环境」和 `STAGING` 尾部裁字。新增环境标记的字形边界回归，补充手动主题优先级与系统切换的验收步骤。
- 查询失败的重试和审核页申请人提示的设置入口使用 `Notice.action`，保留与说明文字的间距。补测窄屏换行、重试还焦与设置弹层返回。
- `Flex` 与 `Space` 竖排默认保持单列，修正等宽卡片底部多出空白的问题。横排仍默认换行。竖排需要换列时，给容器限定高度并在 `Flex` 上传 `wrap`。见 `kijun-flex--cards`。

## 3.3.0 · 2026-12-24

- 新增 `kijun preflight ui`。在单页、队列或完整首页动工前查看视觉与交互清单。构建前可用 `--project` 和 `--config` 分别或一起静态检查源码与验收声明。React 起步模板已将这一步放在构建前。
- `kijun check` 同步核对令牌用途、排版、间距、圆角、阴影、时长、浅深色直接配色、控件名称、焦点与受控交互。浏览器增加隐藏焦点、弹层焦点和正数 Tab 顺序检查。
- 修复 `Dialog` 与 `Drawer` 在聚焦控件被禁用、隐藏或移除时丢失焦点的问题。有效焦点保留，丢失时回到弹层标题。见 `kijun-dialog--busy`。
- 移出审批场景清单、弹窗首行回退推测、工单追踪和队列数据条数要求。旧 `approval` 参数按通用页面运行并提示迁移。`queue.count` 不再判定，原有项目场景和 `checkStory` 仍会执行。业务验收由项目独立维护。
- 升级时合并包内 `examples/AGENTS.md` 和 `skills/kijun-design` 的差异。`references/preflight.md` 替代旧审批清单，保留项目自定义的业务测试。详见[实现手册](docs/10-agent-implementation.md)。

## 3.2.0 · 2026-12-24

- 审批规范和项目 Skill 新增筛选中到期、原申请确认、回执中断重开、驳回历史与生效时限。图文规范、Storybook 和本地检索共用可操作示例。
- Drawer 新增 `variant="navigation"` 和 `--ah-nav-drawer-width`。默认详情抽屉保持原样。SplitView 约束长差异的读屏说明，内容溢出时可用 Tab 进入详情。修正复制示例时按钮文字可能多出引号的问题。
- 新增 `kijun preflight approval`。编码前按布局生成场景与证据清单，构建前加 `--config` 静态核对声明。`kijun check` 还能定位弹窗直接取列表首行回退值的代码。
- 审批验收新增 `checkStory` 与按布局覆盖的 6 个场景。原有审批项目按[验收手册](docs/10-agent-implementation.md)补齐缺失的函数、断言与中间截图，普通页面继续使用 `page`。静态检查补充对象、滚动和名称复核位置。
- 更新时对照合并 `AGENTS.md` 与项目 Skill，保留本地规则。回退时同步恢复锁文件、组件版本和项目配置，保留业务防护与新增用例。

## 3.1.0 · 2026-12-24

- 更新审批、列表、布局和无障碍规范。补充跨权限范围清理、在途到期、回执晚到、焦点恢复和嵌套文字对比度。
- 修复 Queue 短状态词断行和 Button 内 Flex 字色丢失。Flex 新增可选的 `as="span"`，适合按钮中的行内标签。
- 修复 WebKit 中鼠标点击后弹窗关闭丢失焦点。打开对话框的 Button 或 IconButton 声明 `aria-haspopup="dialog"` 后，点击先聚焦入口，取消时可按原路径返回。
- 新增 `kijun browser`、消费项目验收配置和 Skill 浏览器手册。静态检查单独列出待验收位置。起步模板把业务页与 Storybook 交互加入 `npm run verify`，审批项目可启用专用场景清单。
- 从 3.0.x 迁移时对照本地修改更新项目规则与 Skill，按[实现手册](docs/10-agent-implementation.md)补上项目依赖和验收配置。

## 3.0.1 · 2026-12-24

- 调整 Storybook 页眉，确保桌面工作台、后台和规范使用同尺寸的 Kijun 字标。增加 320 px 窄屏和桌面字标的回归检查。
- 将 npm 官方发布和空白项目安装纳入主分支流水线。发布任务复用同版安装包，核对版本、来源证明和文件摘要。

- [查看相对于 3.0.0 的源码变更](https://github.com/Xeonice/kijun/compare/v3.0.0...v3.0.1)。同版安装包、示例和规范可从 GitHub Releases 下载。

## 3.0.0 · 2026-12-24

- 工作台、管理后台和设计系统统一使用 Kijun 名称与新的 K 形标记。浅深主题和 `--ah-*` 令牌保持一致。
- 从 2.x 升级时，移除项目旧版组件依赖，按 README 安装 `@douglas-agent/kijun`。替换导入路径，样式入口改为 `@douglas-agent/kijun/kijun.css`。组件对照字段改为 `kijun`。
- CLI 改为 `kijun`、`kijun-check` 和 `kijun-mcp`。迁移旧配置到 `kijun.json`，保留检查目录和批准清单，核对版本。对照旧项目规则中的本地修改后，重新执行 `init` 和 `skill`，使用 `$kijun-design`。
- 组件 Story ID 改用 `kijun-` 前缀。旧组件书签和本地 `show` 查询可以继续定位。工作台故事使用 `kijun--` 前缀，后台继续使用 `admin--`。品牌组件改为 `KijunMark`。收起侧栏时用默认图形，展开时使用 `variant="wordmark"`。Context7 查询改用 `/xeonice/kijun-docs`，新版站点为 [Kijun](https://kijun.douglasdong.com/)。

- [查看相对于 2.3.3 的源码变更](https://github.com/Xeonice/kijun/compare/v2.3.3...v3.0.0)。同版安装包、示例和规范可从 GitHub Releases 下载。

## 2.3.3 · 2026-12-24

- 统一 Storybook 文档、嵌入示例和离线手册的中文语言标记，修复 Linux 浏览器使用不同回退字体造成的换行与控件高度差异。
- 公开组件源码和可直接安装的 React 组件包。起步项目、Agent Skill、Context7 参考资料、离线手册和静态 Storybook 随同一标签交付。
- 合入主分支后自动完成版本准备、浏览器和安装测试、资料同步、GitHub Release 与站点核验。外部 PR 只执行验证。

## 2.3.2 · 2026-12-24

- 正式版本的公开文档推送到主分支后，GitHub Actions 自动核对版本标签、文档内容与 Context7 线上索引。发布端等待本次提交的核验结果，无需持有 Context7 发布凭据。
- 补充 Agent 核对已安装版本和远端索引的示例。允许对同一版本重跑核验，跳过重复推送和刷新。React 组件接口与样式保持不变。

## 2.3.1 · 2026-12-23

- 从 Context7 查找 `Dialog` 时可直接参考 `ReviewReason` 示例。关闭后保留原因，切换请求或权限范围时重置。与 `kijun-dialog--draft` 的交互约定一致。
- 本地发布支持从 macOS 钥匙串读取专用凭据。同步时若检索接口已返回处理中，等待当前任务完成，避免重复刷新。使用方组件接口不变。

## 2.3.0 · 2026-12-23

- 从 Storybook 构建公开的 Context7 英文组件文档、语义令牌、版本标记和可编译示例。正式发布执行 `npm run release`，先验证，再同步，并检查远程检索结果。
- 提供项目级 Skill、独立 ZIP、`skill` 与 `feedback` 命令。React 起步模板已内置同版 Skill。
- 在 Storybook 和阅读版增加本地反馈入口。维护者可从反馈编号登记到具体规范源、回归用例和发布版本。参阅[维护者手册](docs/08-adoption-and-governance.md)。
- 增加 `kijun-dialog--draft` 与取消/重开回归，明确审批原因草稿和一次性确认词的不同生命周期。现有组件默认行为不变。

## 2.2.0 · 2026-12-23

- 静态 Storybook 的「快速开始」可下载同一构建的安装包和 React 起步模板。模板包含项目 Storybook、四个业务故事、锁文件和浏览器测试。使用 Node.js 24、React 19 和 React DOM 19，无需将库发布到公共注册表。
- 新增 `init`，为消费项目创建版本与目录配置，并将 设计规则追加到已有 `AGENTS.md`。可用 `--dry-run` 预览。
- 新增 `check`，检查项目规则、导入、控件、样式入口、主题及令牌，支持 CI 需要的退出码和 JSON 报告。旧的 CSS 检查命令继续可用。检查器仅在显式调用时加载。
- 修正连续用键盘替换提及时，上一条建议迟到的光标定位覆盖当前输入位置的问题。现有组件 API 和 Story ID 保持不变。业务项目按[接入与版本治理](docs/08-adoption-and-governance.md)配置 CI，已有的类型、交互及视觉验收继续生效。

## 2.1.0 · 2026-12-23

- 工作台、后台和规范阅读页复用公开组件。16 个页面的说明新增「本页使用的组件」，由示例首次渲染生成。Agent 使用相同的 `rendered` 字段，`related` 仍表示推荐阅读。
- 新增 Link、TextArea、CommandSearch、ResizeHandle 和 ChartCursor。现在有 84 个 React 组件。原来的页面 Story ID 保持不变。
- Queue 支持分组，Timeline 可以打开事件详情，Menu 可以用方向键浏览记录，DataTable 可以在窄容器内逐行展示字段名。表单共用提交条件、原文数值校验和多行计数。Dialog 和 Drawer 保留 2.0 的蒙层设置与忙碌保护。
- 页面与规范示例改用 Icon。Icon.names 提供可用名称，组件类型不依赖应用安装底层图标包。
- 新增页面源码检查和渲染清单比对。升级时同步组件、样式和索引。回退至 2.0.0 时需同时回退使用新增组件和参数的页面。

## 2.0.0 · 2026-12-23

- **默认交互变更。** Dialog 与 Drawer 现在默认响应蒙层点击。仅当指针在蒙层按下和松开才请求取消，跨边界拖选、正文留白和右键不触发。设置 `dismissOnBackdrop={false}` 保留 1.4.4 的行为。之前显式配置的值继续有效。
- 两种弹层都支持 `busy`。等待回执时锁定蒙层、关闭按钮和 Esc。应用需同步禁用自己的提交、取消等页脚按钮，并提供失败和超时处理。未保存内容由业务方在关闭回调中保留或确认丢弃。
- 工作台和管理后台共用「工作区设置 → 点击蒙层关闭弹窗」。页面示例保留当前故事的偏好，独立原型在当前标签页保存。修正了窄屏抽屉、短屏输入焦点、侧栏键盘循环和身份提示遮挡。
- 列表返回恢复搜索和选择，切换项目或身份清理旧范围。任务重新规划校验来源项目，预算不足时不产生验收结果。工具授权绑定人、尝试和请求。路由重提校验原申请人，历史审计保留原版本。
- 16 个页面示例增加交互断言，补充跨页面浏览器测试和可选录屏。原有导出和 Story ID 保持不变。

升级前查找未显式传入 `dismissOnBackdrop` 的调用，特别是确认框、受控抽屉和长表单。核对 `onClose` 或 `onChange(false)` 不会触发提交、批准、发布或静默丢弃草稿。需要回退时恢复 1.4.4 的组件、样式和对应文档，并撤下 Drawer 新增的 `busy` 参数。

## 1.4.4 · 2026-12-23

- 组件示例与高级组合首次进入独立调试时保留初始数据。自动交互在测试中执行，编辑器只开放当前示例实际绑定的参数。复制代码和 Agent 查询沿用同一份示例。
- 补齐示例的审查、搜索、保存、返回、下载、通知恢复和筛选恢复。锚点、面包屑和菜单在示例内导航，纠正错误输入后撤下提示。
- 修正抽屉方向、遮罩背景滚动、窄屏分栏、日历点击范围、浮层焦点及回到顶部的滚动目标。翻页、分配资源和恢复操作后保留有效焦点。
- 统一操作型链接与按钮中图标和文字的对齐方式。危险确认先聚焦取消，完成后使用中性的恢复入口。
- 修正分流比例显示、滑块步长、评分上限、编辑已有提及和多文件校验提示。保留原有 React 导出与 Story ID，升级无需迁移。回退时使用 1.4.3 的配套组件和文档。

## 1.4.3 · 2026-12-23

- Storybook 与阅读版展开长示例时，源码与正文共用一条纵向滚动条。长行自动折行，复制结果保留原始格式。
- 查看源码时，复制和收起等操作只在当前示例范围内吸顶。收起或重置后原按钮保持可见。

## 1.4.2 · 2026-12-23

- Storybook 与阅读版共用浅深两套代码高亮配色。组件示例、导入语句、手册代码块和独立类型页都按语言着色，离线可用。
- 示例属性变化会同步更新高亮。复制、下载和 Agent 查询保留原始纯文本。新增七个只用于源码阅读的语义令牌，可在「色彩与主题」并排查看两种效果。

## 1.4.1 · 2026-12-23

- Storybook 和阅读版使用单一侧栏导航。窄屏阅读版通过抽屉打开相同目录，组件页通过「本页目录」跳转到本页章节。
- 组件和高级组合的示例操作改为单行图标。代码与 Story ID 使用不同的复制图标，支持聚焦提示、复制反馈和手动复制。离线文件保留本地可用的四项操作。
- 保持组件导入、Story ID 与已有页面链接兼容。

## 1.4.0 · 2026-12-23

- Storybook 集中展示完整设计规范。在线阅读版与 Storybook 共用正文、组件分组、示例、使用规则、令牌和搜索索引。在线互跳保留主题、当前小节或示例。
- 为 [Ant Design 对照](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/coverage)、16 个页面说明、11 个产品模式和 4 个扩展约定增加独立 Docs。原有文档与 Story ID 继续有效。
- 组件详情的默认示例、变体顺序和可复制 TSX 来自同一份 CSF。Storybook 继续提供实时 Controls、事件和独立调试。离线文件按构建时的示例值运行。
- 阅读版和 Storybook 共享声明文件与图文页面。Agent 可以使用两个入口的链接定位同一条规范，忽略临时控件值。
- 嵌入式 `SplitView` 使用 `--ah-split-queue-width`、`--ah-split-panel-px`、`--ah-split-panel-py` 按容器宽度排版。工作台和管理后台的整页队列继续按窗口计算。
- 从 1.3 升级时，替换内部安装包及配套的完整静态目录即可。组件导入名与语义令牌保持兼容。回退时将两者一并切回上一版本。

## 1.3.0 · 2026-12-23

- 新增 60 个 React 组件和 GetProps、GetProp、GetRef 三个类型工具，保留 1.2 的公开组件名和 Story ID。[组件对照](docs/11-component-coverage.md)按主要用途列出 73 个参考条目以及六个高级组合。
- [组件总览](https://kijun.douglasdong.com/bundle/preview/spec.html#/components)与 Storybook 组件索引共享预览、筛选和对照表。组件示例支持切换变体、查看与复制 TSX。
- 设计规范页的目录、搜索、章节跳转、复制反馈、表格和验收表使用同一包的组件。Drawer 沿用 Dialog 的焦点管理。
- 高级组合示例使用公开包接口与本地数据。Agent 可通过 Modal、ProTable 等参考名查询对应实现与使用边界。

## 1.2.0 · 2026-12-23

黑白灰是工作台和管理后台唯一的正式设计规范，浅色与深色同步生效。

- Storybook 和[独立阅读页](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)默认打开「设计规范」。45 篇图文覆盖价值观、实践案例、全局样式、设计模式、业务流程、专项规则及资源下载。原有「快速开始」和组件索引归入「研发指南」，旧链接有效。
- CLI 与只读 MCP 可用 `design/approvals` 等路径查询同一份设计规则与关联示例。
- 主操作使用黑白反差，当前任务和详情导航使用灰底和短竖线。图表、头像、导航及 Storybook 目录同步采用中性色，保留审批、风险和结果的语义色。
- 操作与输入框圆角为 6px，队列行为 8px，检查面板为 12px。分栏宽度、控件高度、焦点顺序与不透明抽屉保持不变。
- 窄屏下 Storybook 版本记录折叠为图标，沙箱切换按钮的无障碍名称包含可见项目名与实例号。
- 公开组件、语义令牌名和 Story ID 保持兼容。

## 1.1.1 · 2026-12-23

- 导航轨与窄屏抽屉使用不透明底色，工作台和后台的图表、文字不会透过抽屉。关闭时保留焦点恢复逻辑。

## 1.1.0 · 2026-12-23

Storybook 的入口改为「快速开始」，新增组件索引、项目示例和 Agent 与 MCP。工作台和管理后台沿用已选设计，原有 Story ID 和组件文档链接保持有效。

- 19 个公开组件按用途进入五组。每个组件包含 Docs、Default 和具名变体。文档可查询导入、用法、属性、事件、组合、键盘与令牌，独立画布在桌面右侧显示调试面板。
- 59 个组件故事可以复制独立的 React 示例。文档的控件更新示例和代码。交付时对每份 TSX 做类型检查。
- 增加文档检索、版本入口和只读 stdio MCP 服务。CLI 与 MCP 从同一份安装包索引返回组件、故事和令牌。详细步骤见[Agent 实现手册](docs/10-agent-implementation.md)。

## 1.0.0 · 2026-12-23

首个统一设计基线。工作台与管理后台共享桌面分栏、选中规则、浅深主题和交互语义。

- Storybook 11 直接渲染产品页面与公开组件，提供 CSF、使用规范、交互测试、视口及外观切换。
- [Agent 实现规则](AGENTS.md)配套原生工具查询、离线索引、消费项目模板与 CSS 检查命令。
- [页面示例](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/home) 收录工作台与后台各 8 个页面。可切换视口、查看标注、打开可交互原型。
- [基础规范](docs/02-foundations-and-tokens.md) 收录设计令牌的源文件、浅深映射、尺寸及可读性约束。`dist/tokens.css` 是生成结果。
- [组件库](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Button) 提供 19 个 React 导出组件，配套类型、样式和[组件清单](component-manifest.json)。
- [业务模式](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/AppShellExample) 区分 11 个产品实例与 4 项扩展约定。业务事件为本地模拟，审批、审核和审计不连接外部系统。
- [设计手册](https://kijun.douglasdong.com/bundle/preview/spec.html#/docs/intro) 将人读规范、Agent 快速规则、项目接入和验收清单放入同一入口。

## 迁移说明

旧对比页和未选设计稿已移除。通过 `npm run storybook` 启动正式规范。离线审阅使用[独立原型](https://kijun.douglasdong.com/bundle/preview/index.html)与[手册](https://kijun.douglasdong.com/bundle/preview/spec.html)。之前的原型草稿不自动迁移。

已试用早期令牌的项目需对照[接入指南](docs/08-adoption-and-governance.md)复核主操作、浅深主题选中态、字段边框、字号和分栏。此版为仓库内版本，未发布公共软件包。
