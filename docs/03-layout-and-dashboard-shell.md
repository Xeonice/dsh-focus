# 03 布局与导航

首页采用导航轨、对象队列和检查面板。用户切换对象时，列表保留在视野内。需要完整编辑、执行或审计时，进入有稳定地址的详情页。查看[分栏标尺](https://kijun.douglasdong.com/bundle/preview/spec.html#/layout)或在[首页](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/home)打开「标注」。

## 桌面基准

以 1440 × 900 CSS px、导航收起、浏览器缩放 100% 为设计验收基准。流式列宽会产生亚像素，表内采用四舍五入。实现保留 CSS 计算，不按截图固定绝对坐标。

| 分区 | 规则 | 基准读数 |
| --- | --- | --- |
| 导航轨 | 收起 60px，展开默认 228px，允许在 200–312px 间调整 | x = 0，宽 60px |
| 顶栏 | 高 56px，贯穿导航以外区域。项目和环境靠左，主题、通知和账户靠右 | 从 x = 60 开始 |
| 首页队列 | `clamp(300px, 24vw, 370px)`，横向内边距 15px | 宽 345.6px |
| 检查面板 | 剩余宽度，外边距上左 1px、右下 12px，半径 12px | x ≈ 407，y = 57，宽 ≈ 1021，高 831px |
| 内容间距 | 上下 `clamp(22px, 2.25vw, 38px)`，左右 `clamp(24px, 3.1vw, 64px)`，分区间隔 22px | 上下约 32px，左右约 45px |
| 详情上下文 | `clamp(245px, 21vw, 318px)`，详情面板有独立边界与返回入口 | 列宽 302.4px，面板从 x ≈ 362 开始 |
| 记录主从区 | 列表 `minmax(310px, 37%)`，摘要占其余，具体宽度按内容容器计算 | 适用于任务、路由、审计列表 |

嵌入区域使用 `SplitView`。队列宽度和面板内边距沿用首页比例与上下限，通过 `--ah-split-queue-width`、`--ah-split-panel-px` 与 `--ah-split-panel-py` 按组件可用宽度计算。容器宽度不超过 890px 时改为上下排列。这样同一组件放进文档、抽屉或页面分栏，外部侧栏的宽度不会参与内部排版。

导航轨不随主体滚动。展开后仍保留搜索、主导航、快捷项目和工作区切换。左侧高度不足时优先让中间导航滚动，保持收起和设置可达。使用 `minmax(0, 1fr)` 与 `min-width: 0` 防止长标识撑开列宽。正文阅读区按内容设定合理行长，不把单段说明横铺整屏。

## 首页的阅读顺序

1. 顶栏给出身份、组织和项目。管理后台常驻 Admin 和当前环境。切换应用时保持项目、主题和权限边界。
2. 队列顶部给出对象种类、范围内总数、新建、搜索和状态筛选。分组数字反映筛选后的可见集合。总计和匹配数若同时出现，要使用不同名称。
3. 工作台优先展示需审批、异常与等待人的任务，再显示运行中和历史条目。完成组可折叠，筛选到完成组时全部展开。后台首先给出需关注的路由。
4. 检查面板头部展示对象图标、完整标题、状态、项目、分支或提供方，以及与当前状态匹配的下一步。无写权限时仍能读证据。
5. 先放摘要与影响，再放请求、差异或图表。最后提供运行标识、关联记录和历史事件。没有待审操作时，面板展示实际进度、失败或结果。

检查面板内部不用多个同等级大卡片重复包裹相同信息。间距与细分隔线承担分区。确认重要操作前，目标信息和执行后果要同时可读。

## 页面模板与实例

| 模板 | 内容与关键操作 | 页面 |
| --- | --- | --- |
| 首页检查 | 选中队列对象。右侧只出现该对象的动作与事实 | [工作台](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/home) · [管理后台](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/admin) |
| 记录浏览 | 条件、结果、摘要、详情入口。可比较的多列数值才使用表格 | [任务列表](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/tasks) · [模型路由](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/routes) · [审计日志](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/audit) |
| 创建与修改 | 表单和只读预览并排。未提交的内容标注草稿 | [新建任务](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/new) · [新增路由](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/add) · [编辑路由](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/edit) |
| 对象详情 | 上下文列、返回目标、关键属性、时间线与产物或历史事实 | [执行详情](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/run) · [路由详情](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/route) · [审计详情](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/event) |
| 待办处理 | 待处理队列、原始证据、结论区。处理失败保留选择 | [生产操作审批](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/approvals) · [变更审核](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/changes) |
| 资源与观测 | 资产、能力、窗口、数据口径、异常原因和可执行的恢复路径 | [沙箱](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/sandboxes) · [智能体](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/agents) · [用量分析](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/usage) |

## 响应式与滚动

设计规范的正文使用一个纵向滚动区。展开示例时按内容撑开高度，视觉换行不进入剪贴板。目录、虚拟列表和演示吸附效果的容器保留独立滚动。焦点进入操作栏时，收起代码后仍能操作原来的按钮。

**视口断点**决定全局壳层。**容器宽度**决定局部内容可以并排到什么程度。展开导航、浏览器缩放和嵌入页面都会改变可用容器宽度。

| 条件 | 行为 |
| --- | --- |
| 视口 951px 及以上 | 首页队列与检查面板并排。低高度下压缩区间留白和图表高度，不缩小正文与安全操作 |
| 视口 ≤ 950px | 首页队列移到上方，最大高度 396px，检查面板在下方。队列底部快捷提示让位给内容 |
| 视口 ≤ 800px | 导航变为 236px 宽的抽屉，顶栏 52px。抽屉用不透明的 `--ah-bg-rail`，仅在外侧显示 `--ah-mask` 遮罩。打开后背景不可交互，关闭后恢复焦点 |
| 视口 ≤ 680px | 详情页改为单栏连续阅读，减少外框和边距 |
| 视口 ≤ 540px | 首页队列最大高度 340px，条目最小高度 56px，检查面板水平内边距 15px，水平外边距 7px |
| 详情可用容器 ≤ 1050px | 隐藏辅助上下文列，保留返回列表入口。查看完整信息无需横向滚动整页 |
| 记录容器 ≤ 800px | 记录列与摘要上下排列，列表在上方局部滚动 |
| 嵌入的 SplitView 容器 ≤ 890px | 独立组件直接堆叠；不要求宿主另有 60px 导航轨 |

长表、代码、调用链等确需二维阅读的内容可以局部滚动。代码审批必须能看到完整请求，默认折行，提供复制和独立查看。普通表单、说明和按钮组可重排到 320px。键盘焦点进入滚动区时必须可见，底部悬浮操作不得遮挡最后一行。

## 选择、地址与返回

- 使用稳定 ID 标识对象，不将数组下标、显示名称或列表排序作为身份。示例深链为 `#/run/run_7a94c112` 与 `#/route/auth-eval`。
- 列表筛选、范围、排序、页码等可共享条件可写入 URL。凭据、完整请求、草稿、用户隐私和未经批准的自由文本不得进入地址或浏览器历史。首页的临时选择和搜索保留在当前会话的页面状态。
- 同一身份和项目返回首页，恢复有效的搜索、分组、选中项。已不可见的对象退回首个有效条目。无匹配时清空详情，给出「清除筛选」。新项目或新身份必须重新校验范围。
- 任务、模型路由和审计列表按页面分别保存搜索词和选中 ID。旧书签中的搜索词读取一次后从地址移除。指向某一任务或路由的审计链接同时携带对象类型和 ID，避免同名对象混淆。
- 切换项目时，详情若不在新范围内，回到目标项目列表。不可访问和失效链接显示范围提示与安全出口，不暴露受限元数据。跨页查询应能取消过期请求，迟到响应不得替换当前对象。
- 详情返回优先恢复来源列表的条件和位置。直接打开深链时提供确定的默认返回目标。提交后展示已创建的运行、申请或审计事件，保留可追查标识。

## 键盘与指针

| 操作 | 行为 | 约束 |
| --- | --- | --- |
| Tab / Shift + Tab | 沿可见阅读顺序进出控件 | 保留跳至主内容入口，不靠正数 tabindex 改序 |
| ⌘ K / Ctrl K | 打开[全局搜索](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/CommandPalette) | 按项目与权限过滤，Enter 跳转，Esc 取消 |
| ↑ / ↓，可选 J / K | 首页队列逐项选择 | 作用域限队列，不能滚动其他区域或直接批准 |
| Home / End | 队列首尾或当前复合控件的首尾 | 不改写文本编辑的系统快捷键 |
| N | 有创建权时新建任务或路由 | 设置中可关闭单键。表单输入、组合输入和模态中停用 |
| ← / → | 分栏调整柄每次移动 8px。页签内用于相邻选择 | 调整柄 Home / End 到边界，Enter 或双击恢复 228px |
| Esc | 关闭最近一层菜单或弹层 | 不连带关闭父级。提交中需有可理解的等待和超时处理 |

窄屏侧栏打开后，Tab 和 Shift + Tab 只在可见导航项内移动，收起后焦点回「打开导航」。它与工作区弹窗共用「点击蒙层关闭弹窗」偏好。偏好关闭时点击蒙层不改变焦点，仍可使用关闭按钮和 Esc。

触摸与指针操作都要有键盘路径。拖动调宽同时给出方向键和复位能力。只读页面无需展示没有意义的拖柄。
