# Kijun · 设计与实现快速规则

正式版 3.4.0 适用于 Kijun 工作台、管理后台及使用同一账户与项目体系的相关产品。在收起的侧栏使用 `KijunMark`，在展开的侧栏与页头使用 `variant="wordmark"`，避免重复显示首字母。统一使用黑白灰主色和桌面分栏，保留表示状态与风险的语义色。界面使用简体中文，技术标识保留原文。React 项目使用 `@douglas-agent/kijun`。

设计评审从[图文规范](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)进入。先看[设计价值观](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/values)与[实践案例](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/cases)，再对照[全局样式](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/colors)、[设计模式](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/overview)与[资源索引](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/resources)。

**消费项目**先按[接入规范](docs/08-adoption-and-governance.md)安装包并合并项目规则。在业务仓库用 `npx --no-install kijun` 查询同版本索引，提交前执行 `npx --no-install kijun check`。下面的 `npm run design`、`npm run verify` 属于设计系统仓库。

## 实现前

以 **Storybook** 为准核对实际组件与页面。阅读 [AGENTS.md](AGENTS.md) 和 [Agent 工作流](docs/10-agent-implementation.md)。在本仓库执行 `npm run design -- find 任务` 定位 Story ID，执行 `npm run design -- show Queue` 阅读真实参数和使用边界。涉及视觉的修改在 `npm run storybook` 中验收。

优先查[组件总览](https://kijun.douglasdong.com/bundle/preview/spec.html#/components)与[跨系统对照](docs/11-component-coverage.md)。规范站、工作台和管理后台复用包里的组件。Ant 名称只作为选型线索，代码按 Kijun 的类型与示例编写。

1. 确认界面结构、用户操作与需要展示的状态。工作台和管理后台使用同一套基础视觉与交互。业务权限、状态流转和数据正确性由项目测试独立验证。[工作台](docs/05-agent-harness-patterns.md)与[后台](docs/06-admin-console-patterns.md)提供场景示例。
2. 从[页面示例](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/home)选择最接近的结构。以[真实工作台](https://kijun.douglasdong.com/bundle/preview/index.html)检查布局、选择状态和返回路径。新功能先复用[现有页面模板](docs/03-layout-and-dashboard-shell.md)。
3. 查[组件清单](component-manifest.json)。只对 `kind=react` 使用同名导入。`pattern` 参考工作台实例组合，`contract` 依照约定实现并补状态测试。禁止推测未导出的 API。
4. 核对[令牌目录](https://kijun.douglasdong.com/bundle/dist/catalog.json)。浅深主题都在同一 DOM 结构上切换。对设计要求有冲突时，定位规范章节和源码差异，先修正源头，再重新构建。

**完整应用只在布局根挂一次 `AppShell`。** 它提供导航、调宽、顶栏、抽屉和跳至主内容。用 account 生成 `AccountMenu`。收起时展开开关在顶栏首位，展开后收起开关和字标同行。顶栏末端只显示 32px 头像，姓名和角色在菜单内。首页直接放 `QueuePage`，保留 19px 的唯一主标题、搜索、列表和独立详情滚动区。其他页的 `PageHeader` 标题为 23px。

用[组件选择表](docs/04-core-components.md)区分摘要列表、查询表格、详情、表单预览与审阅。嵌入式队列用 `SplitView`。完整分栏外不再包一层列网格。组件按语义令牌给出视觉和基础交互，数据、身份、权限及动作结果来自项目。

写界面前用 `kijun preflight ui --page home --json` 查路由，未登记项目可用 `--frame app --content queue`。查 `kijun-appshell--default` 的 `selected.storyExample`，保留布局和真实可用的回调。按[预检步骤](docs/10-agent-implementation.md)在构建前核对源码和声明，随后用浏览器复核尺寸、主题、焦点和末行可达性。

## Storybook 与阅读版

Storybook 统一发布和验收设计语言。阅读版直接复用同一份目录、正文、组件示例、业务规则和页面说明。新增内容必须提供可定位的 Docs 或 Story，沿用已有公共组件，并检查两个入口的双主题展示。示例、复制代码和 Agent 查询均从对应 Story 生成。

规范站使用单一侧栏目录。顶栏只放品牌与工具，组件页的章节跳转使用「本页目录」。示例操作在预览下方排成一行，使用有名称的 `IconButton` 与链接，悬停和键盘聚焦时显示提示。长示例随正文连续滚动，操作栏只在当前代码区域内吸顶。代码块按语言高亮，`--ah-syntax-keyword` 等[语法令牌](docs/02-foundations-and-tokens.md)只用于阅读源码。保留原始缩进、标点与文本，复制和 Agent 查询都返回纯文本源码。

## 固定视觉契约

| 区域 | 必须保留 | 使用入口 |
| --- | --- | --- |
| 应用壳 | 60px 导航轨，56px 顶栏，项目选择与工作区切换位置固定 | `--ah-rail-width`、`--ah-shell-h` |
| 首页队列 | 宽度 `clamp(300px, 24vw, 370px)`，选中行明确区分于悬停和焦点 | `--ah-queue-width`、`--ah-queue-selected-bg` |
| 检查面板 | 单个 12px 圆角主表面，右下各留 12px。摘要、证据、元数据分区 | `--ah-panel-bg`、`--ah-panel-radius`、`--ah-panel-shadow` |
| 详情 | 上下文列与 12px 圆角内容面板，标题 23px。窄容器先保留详情和返回路径 | `--ah-context-width`、`--ah-radius-detail` |
| 字体 | 系统无衬线，正文 14px、二级 13px、元数据 12px。代码用 Geist Mono | `--ah-font-sans`、`--ah-font-mono` |
| 操作 | 常规高 36px、小号 30px、按钮圆角 6px。每个局部操作区至多一个高强调动作 | `Button`、`IconButton` |
| 表单 | 可见标签、帮助、可定位错误。需要轮廓识别时用字段边框 | `Field`、`SelectField`、`--ah-field-border` |

原型中的应用组件可能依赖完整业务上下文。需要跨项目导入时使用公共包与公开令牌，避免复制产品内部类名、样例身份或演示状态。

## 两套主题共用同一语义

页面、主操作、当前选择和图表都使用中性灰阶。主操作用黑底白字或反白，队列当前行用灰底与 3px 起始侧标记。审批、告警、成功、风险和变更差异才使用状态色。侧栏始终不透明。

| 用途 | CSS 变量 | 浅色 | 深色 |
| --- | --- | --- | --- |
| 画布 | `--ah-bg-canvas` | #FAFAFA | #0A0A0A |
| 导航轨与抽屉（不透明） | `--ah-bg-rail` | #FFFFFF | #0A0A0A |
| 面板 | `--ah-bg-surface` | #FFFFFF | #111111 |
| 正文 | `--ah-text-primary` | #171717 | #EDEDED |
| 辅助文字 | `--ah-text-muted` | #666666 | #A1A1A1 |
| 主操作背景 | `--ah-button-bg` | #171717 | #EDEDED |
| 主操作文字 | `--ah-button-fg` | #FFFFFF | #0A0A0A |
| 首页当前项 | `--ah-queue-selected-bg` | #EBEBEB | #262626 |
| 当前项文字 | `--ah-queue-selected-fg` | #171717 | #EDEDED |
| 键盘焦点 | `--ah-focus-ring` | #171717 | #EDEDED |

表内颜色只用于审查。业务 CSS 引用 `var(--ah-…)`，不要硬编码这些值。输入边框、图表线、链接和正文不能互换。状态点必须配文字或可见分组。两套主题的选中行均保留起始侧 3px 定位线，键盘焦点独立显示。

## 交互底线

- **操作有名称。** 图标按钮提供稳定的 `label`，字段保留可见标签。标题、表名和链接目的能被辅助技术识别。
- **状态可操作。** 受控字段连接变更回调，初始值和受控值分开。禁用、只读、忙碌、错误和选中各自有明确反馈。
- **顺序可预期。** 同一组聚焦、悬停与选择能独立辨识。依照文档顺序移动焦点，不设置正数 `tabIndex` 或隐藏可操作的控件。
- **弹层有返回路径。** 打开时焦点进入。Dialog 与 Drawer 默认点击蒙层取消，可配置 `dismissOnBackdrop={false}`。忙碌时设置 `busy` 并禁用自定义页脚操作。关闭后焦点回到入口或其他明确位置。
- **保留解释与恢复。** 首次加载、刷新、空、无匹配、失败、只读、权限不足、部分成功和版本冲突应逐一处理。错误提供原因、影响、下一步。
- **保障可达性。** 标准文字至少 4.5∶1，关键图形和控件边界至少 3∶1。独立点击目标至少 24 × 24 CSS px。键盘能完成主路径，弹层关闭后焦点可预测。流式输出不抢焦点，不逐词播报。
- **以实际渲染为准。** 选中项检查最内层文字的字色和背景。队列的短状态词保持完整。关闭弹层回到入口，成功后入口已移除时聚焦当前详情或队列，提示消失后不抢焦点。

## 禁止合入的情形

- 管理后台私自引入另一套默认皮肤、色板、字号或导航结构。
- 只提交一种主题，或用全局反色滤镜生成深色。
- 依靠颜色、悬停提示、短时通知承载关键结论。
- 移除键盘焦点且没有替代样式、图标按钮缺少名称、弹层无法通过键盘退出。
- 输出未经脱敏的密钥、凭据、个人数据或内部推理过程。
- 局部删除令牌、直接改构建结果、绕过清单新增同功能组件。

## 完成前

消费项目先用 `kijun check` 定位源码问题，再按[浏览器验收](docs/10-agent-implementation.md)运行 `kijun browser`。静态检查与真实界面分别给出证据。缺失必要的 play、交互抛错或缺少场景断言时，不得标记为通过。

按[接入指南](docs/08-adoption-and-governance.md)运行验证，附上桌面、窄屏及深色证据。修改语义、API 或典型页面时，同步更新规范站、清单和[版本记录](CHANGELOG.md)。逐项填写[验收清单](REVIEW_CHECKLIST.md)，列明未覆盖的读屏、主题或设备验证。
