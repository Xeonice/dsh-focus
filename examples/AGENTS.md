## Kijun 界面规则

适用于 `kijun.json` 列出的 UI 源码。Kijun 管基础视觉与交互。业务状态、权限、数据、写入和恢复策略由本项目定义并独立验证。保留项目原有测试和约束。阅读同版包中的 `DESIGN.md`、`docs/08-adoption-and-governance.md` 和 `docs/10-agent-implementation.md`。

**先确定结构。** 读 `kijun.json` 的 `pages`。已登记的路由先跑 `npx --no-install kijun preflight ui --page home --json`，把 home 换成实际名称。不得为通过检查改小受检范围或把完整页改成嵌入页。未登记时用 `--frame app --content queue` 等参数，按实际界面选型。

- 完整应用只在根布局使用一次 `AppShell`。传入 navigation、workspace 和实际能力。已登录时传 account，由组件装配 `AccountMenu`。项目范围用 project，环境用短标记。切换主题用 theme 与 onToggleTheme。手动选择后再切换系统主题，确认显式选择仍生效。查 `kijun-appshell--default` 的 `selected.storyExample`、`kijun-appshell--expanded` 及 `kijun-accountmenu--opened`。用同版示例起步，替换数据、路由和动作。不要自己排列品牌、导航开关、头像和常驻身份行。已有宿主选 `hosted`，独立页选 `standalone`。
- 由宿主管理视图切换。滚动后进入新整页，确认新标题或指定阅读起点可见且焦点可达。同一对象刷新不回顶，显式锚点和历史定位优先。
- 完整分栏首页在外框内直接放 `QueuePage`。提供 title、scopeKey、value、items、查询和选择回调，传详情作为 children。保持 body 零外边距。不要再套 Grid、SplitView、第二个标题或滚动容器。嵌入队列用 `SplitView`。其他页按需选择 `PageHeader`、`RecordBrowser`、`QueryTable`、`DetailLayout`、`FormPreviewLayout`、`ReviewLayout`。证据用 `EvidenceBlock`，字段对照用 `ChangeSummary`。桌面详情避免双层纵向滚动。Tab 进入面板后连续 PageDown，实际读到日志末行再返回。用 Shift+Tab、End 和 Home 检查焦点行完整可见。`AppShellExample`、`QueryTableExample` 仅供查场景。
- 已登记页在构建前加 `--project`，验收用 `kijun browser --page home`。不能改登记文件时，使用相同的 frame、content 在浏览器配置声明页面。旧项目保留已有选择器。完整首页如需显式配置 shell 和 queue，可直接使用 `kijun preflight ui --layout shell --json` 返回的 `shell` 对象和 `queue.rows`。只在验收中查询公开区域，禁止仿造 `data-kijun-*` 或用它改样式。

1. 旧命令仍可按单页、队列或完整首页选 `standalone`、`queue`、`shell`，例如 `npx --no-install kijun preflight ui --layout queue --json`。用 `kijun find` 和 `kijun show` 查当前场景、组件及 Story ID。查布局用 `show design/layout --json`，查队列键盘示例用 `show kijun-queue--keyboard --json`。页面查 `rendered`，变体查 `selected.storyExample`。已配置的只读 MCP 查询同一索引。
2. `Flex` 的间距可选 0、4、8、12、16、20、24、32。传数字，首次写完立即运行 `npx --no-install kijun check --json` 与项目类型检查。纵排标题和说明用 `align="start"`，等宽字段用 `align="stretch"`。只导入 `kind=react` 的公开组件。`pattern` 提供组合，`contract` 说明约定。图标查 `Icon.names`。不要复制私有样式、手写控件、模拟交互角色或引入其他 UI 库。有缺口时先查相邻组件和公开组合，再反馈。
3. 应用入口只加载一次 `@douglas-agent/kijun/kijun.css`，通过 `Theme` 或 `data-theme` 统一浅深色。用 `kijun token` 选取语义令牌，包含排版、间距、圆角、阴影、时长和层级。不要覆盖 `--ah-*` 或依赖 `.ah-*` 内部结构。验证两套主题的实际对比度。
4. 普通 div、span 和 pre 不直接加 aria-label。用语义区段或有名称的 group 关联真实标题。按钮可辨识、输入有常驻标签、键盘焦点可见。受控输入连接变更回调。打开弹窗的按钮设置 `aria-haspopup="dialog"`，表单提交打开弹窗时设置 submitOpensDialog。弹层检查初始焦点、关闭回调、Esc、蒙层和焦点返回。嵌入的 SplitView 按容器计算。完整首页按视口检查导航、面板滚动与窄屏抽屉，查 `kijun-drawer--navigation`。
5. 在项目故事里用真实交互和 `play` 验证状态。重复名称先限定所在区域，再用角色和完整名称查询。弹层可见和焦点返回用 `waitFor` 等待断言成立。仅在项目已声明 storybook 时在 `*.stories.tsx` 中使用 `storybook/test`。构建前用 `npx --no-install kijun check --json` 核对源码，或执行 `npx --no-install kijun preflight ui --layout queue --project --config kijun.browser.mjs --json` 一起检查源码和配置，按实际布局调整。静态扫描不执行项目配置。按错误位置修复，保留检查范围、规则、项目断言和基准。
6. 阅读并核实可信的浏览器配置。按项目要求执行类型检查、应用及 Storybook 构建，再运行 `npx --no-install kijun browser --json`。完整队列首页应有至少两条可用行，951px 和 1024px 的长详情或日志能实际滚动到底。核对收起态顶栏首个开关、展开态字标同行的收起开关、仅头像入口、菜单还焦及队列首尾返回。弹层、焦点和跨断点交互优先用 `--engine all --record` 复验。报告所用组件和 Story ID、测试、浅深与窄屏实拍、未测项及待人工确认的内容。仅用脱敏数据。禁止将项目源码、反馈、截图或录屏发送到 Context7。
7. 下面四条大多无法自动查出，写代码时就要做到。
   - 打开 React 的 `rules-of-hooks` 和 `exhaustive-deps` 两条检查，按错误处理，并入合并前的任务。已有 ESLint 时用 `eslint-plugin-react-hooks`，没有时用 `oxlint`。配置见 `docs/08-adoption-and-governance.md` 的「打开 Hooks 检查」。
   - 修改没有自动存成草稿时，点击导航、浏览器后退、刷新和关闭标签页之前都要询问，给出继续编辑和放弃修改。
   - 日期用 `DatePicker`，时间用 `TimePicker`，旁边标出时区。不要让人按格式手输。
   - 操作结果按对象 ID 保存，只显示在对应的对象上。切到另一个对象时不带过去，回来时还能看到。提示出现在对象之外时写出对象名称。
