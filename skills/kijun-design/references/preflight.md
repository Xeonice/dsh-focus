# 构建前检查视觉和交互

使用项目安装的版本。先执行 `npx --no-install kijun preflight --help` 核对支持的参数。旧版本缺少 `ui` 时，保留原来的 `kijun check` 和项目测试，注明缺少哪些前置检查。升级要遵循项目的版本策略。

## 先看适用范围

Kijun 核对组件、令牌、布局和基本操作。示例数据仅帮助复现界面。身份、业务状态、时限、接口结果等由项目自己的测试判定。不要把演示流程或示例数据当成通用要求。

### 先按外框和内容选择

`kijun.json` 有 `pages` 时按路由查 `npx --no-install kijun preflight ui --page home --json`。先确认 entry、root、frame、content、capabilities、route 与验收配置路径。项目维护者审查声明变化。未登记时使用 `--frame app --content queue`。数据源相同的两个页面不一定使用同一种内容布局。

| 选项 | 使用条件 | 实现 |
| --- | --- | --- |
| `app` | 有统一顶栏与导航 | 路由根使用一次 AppShell。account 默认开启，可声明 project、search、notifications、theme |
| `hosted`、`standalone` | 宿主负责导航或页面独立 | 不重复挂载。需要局部账户入口时可用 AccountMenu |
| `queue` | 在列表中连续处理 | 完整首页用 QueuePage。嵌入队列用 SplitView 和 queue.rows |
| `records`、`queryTable` | 逐条看摘要或按列比较 | RecordBrowser 或 QueryTable，后者使用 remote 时不在本地重复分页 |
| `detail`、`formPreview`、`review` | 查看、编辑预览、核对 | DetailLayout、FormPreviewLayout、ReviewLayout |
| `custom` | 其他内容结构 | 保留应用外框和通用交互检查 |

旧脚本的 `--layout standalone` 只约定独立外框。同版的页面登记或验收配置可进一步声明 `frame: 'standalone'` 和具体内容，预检会按该内容检查。明确传入 `--frame` 和 `--content` 时两者都要匹配。

完整首页的 `examples` 列出示例命令。先看 `kijun-appshell--default` 的 `selected.storyExample`，再看展开和账户菜单故事。显式 frame 和 content 会启用公共定位，无需手写定位标记。若旧项目要求保留 shell 和 queue，直接复制计划的 `shell` 和 `queue.rows`，保留自己的 statuses 与项目场景。新旧声明必须指向相同场景。React JSX 中不要写入验收专用标识，不要依赖这些标识覆盖私有结构。

### 兼容已有命令

| 实际界面 | 布局 | 关注点 |
| --- | --- | --- |
| 普通内容、表单或详情 | `standalone` | 主题、可读性、标签、键盘、焦点、反馈 |
| 嵌入式列表和详情 | `queue` | 增加列表选择、短标签、面板滚动，声明 `queue.rows` |
| 带完整导航轨和顶栏的分栏首页 | `shell` | 增加导航几何、抽屉、菜单和断点。按返回的 `selectors` 逐项配置 |

```sh
npx --no-install kijun preflight ui --layout queue --json
```

用 `references` 查同版故事。按当前界面选择适用检查。`mode: plan` 只是计划。验收场景由项目命名，无固定业务清单。

## 在构建前核对实现

```sh
npx --no-install kijun preflight ui --layout queue --project --config kijun.browser.mjs --json
```

- 已登记入口用 `npx --no-install kijun preflight ui --page home --project --json`。未登记时可用 `npx --no-install kijun preflight ui --frame app --content queue --project --config kijun.browser.mjs --json`，并在该配置中声明同样的 frame 和 content。
- `--project` 使用和 `kijun check` 相同的源码、版本和规则检查。无浏览器配置时可以单用。已登记时还会静态核对每个页面的配置。未登记项目用 `--config` 指定本地文件，单用此参数不检查源码。
- `mode: static` 和 `executed: false` 表示未执行项目配置和浏览器。退出码 1 时按 `issues` 中的文件、行号、规则或字段定位。退出码 2 表示参数、路径、版本或动态配置等阻止了预检。动态模块不能静态确认时，使用本地常量和具名函数，保留原测试的意图。
- `spacing` 会按同版公开 API 核对 Flex、Grid、Masonry、Space 的静态 `gap`。使用数字，例如 `gap={8}`。动态值和可能被后续展开覆盖的值仍要做类型检查和浏览器复核。
- `token-role` 检查单一令牌与属性的搭配。比如 `font-size` 使用 `--ah-type-body`，`gap` 使用 `--ah-space-12`。用 `kijun token` 查同版值。固定字号、字重、间距、圆角、阴影与时长优先改为对应令牌。
- `contrast` 分别计算同组直接声明的前景与背景。字号明确偏小时检查 4.5∶1。字号不确定时只拦截低于 3∶1 的组合，其余可疑搭配转交浏览器。继承、渐变、透明度和最终合成仍需实测。
- `accessible-name` 核对图标操作的 label、字段标签、弹层标题和表名。`label-in-name` 提示静态名称应包含可见文字。`nested-control` 提示将按钮和链接里的第二个控件移至同级。`controlled-input` 按同版组件 API 检查受控值、初始值与更新方式。`interaction-handler` 检查缺失或空的交互回调。`tab-order`、`hidden-control`、`focus-visible`、`target-size` 提醒修复焦点和点击目标。
- `page-component` 要求入口或根布局可追溯到真实使用的组件。动态装配留到浏览器复核。`page-capability` 核对外框能力。`nested-grid`、`nested-split` 提示移除重复分栏。`region-style`、`region-marker` 提示删除仿造或覆盖的定位标识。`generic-name` 提示为普通容器选用语义标签或 role="group"。`remote-query` 提示服务端列表使用 onChange 接收查询、排序及分页请求。
- 完整桌面队列由 `QueuePage` 管理纵向滚动。`evidence-region` 会检查详情和日志是否同时出现纵向滚动条。短标签使用可选的 `queue.statuses` 文字数组，`queue.rows` 才是行选择器。
- 跟进 `project.browserReview.targets` 的文件和行号。单独执行 `kijun check --json` 时查看顶层 `browserReview.targets`。用[浏览器验收](browser.md)验证实际画面和行为。

旧项目升级时合并同版 `examples/AGENTS.md` 和 Skill。用 `profile: 'page'`。如原项目依赖 `queue.count` 或旧版领域检查，将这部分预期保留在项目测试中，勿删除原有场景和断言。
