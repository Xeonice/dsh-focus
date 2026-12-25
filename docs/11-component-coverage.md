# 组件对照

从[组件总览](https://kijun.douglasdong.com/bundle/preview/spec.html#/components)按外观选用组件，或在[对照表](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/coverage)输入 Ant 名称。选择条目可以查看真实示例、使用边界、按键、属性和可复制代码。工作台、后台和规范站都使用同一份 Kijun 样式。

## 覆盖范围

对照 [Ant Design 6.7.4 组件总览](https://ant.design/components/overview-cn/)的 73 个基础条目和 6 个高级组合。按主要用途归类，已有 12 个对应组件，本次增加 59 个常用组件、1 个列表迁移组件和 1 组 TypeScript 工具。再加上 23 个 Kijun 专用组件，包内共有 95 个 React 导出。高级组合在项目中装配，单独计入业务模式。

### 1.2 到 1.3 的变化

| 分类 | 原有对应 | 新增 React 组件 | 典型补充 |
| --- | --- | --- | --- |
| 通用 | 1 | 3 | 悬浮按钮、图标和排版 |
| 布局 | 0 | 7 | 栅格、弹性布局、间距和可调分隔面板 |
| 导航 | 1 | 6 | 导航菜单、锚点、分页和步骤条 |
| 数据录入 | 4 | 14 | 校验表单、日期与时间、级联、树选择、附件 |
| 数据展示 | 3 | 18 | 日历、折叠面板、时间线、虚拟列表及旧列表迁移 |
| 反馈 | 3 | 8 | 抽屉、气泡确认、进度、消息与通知 |
| 其他 | 0 | 4 | 固钉、应用反馈、配置和新内容提示。另有一组类型工具 |
| 合计 | 12 | 60 | 共 72 种可渲染场景。Util 单独提供三种类型 |

### 选型边界

- **如何判断覆盖。** 一项对应一个主要场景，有可导入的实现、属性声明、交互示例和使用规则。此处只比较用途。数据类型、属性、插槽、国际化和扩展选项均以 Kijun 的导出为准，不能直接把 Ant 参数传过来。
- **如何找到同义组件。** `npm run --silent design -- show Modal --json` 会返回 `Dialog` 的导入、属性和真实 Story ID。查 `ProTable` 会返回 `QueryTableExample` 的组合场景。查 `QueryTable` 可直接查看公开组件 API。
- **如何处理旧列表。** 上游总览将 List 标为已废弃。少量可变高记录用 RecordList，横向比较用 DataTable，定高只读长列表用 VirtualList。参见 [Listy 文档](https://ant.design/components/listy-cn/)。
- **范围明确后再接入。** DatePicker 和 TimePicker 复用系统的单值选择器。Upload 校验本地附件并返回文件列表，传输和重试由业务端处理。VirtualList 适合定高只读记录。ConfigProvider 管理局部主题、语言标记、方向与禁用范围，翻译由应用提供。
- **两端保持一致。** 查询条件、表单、分页、抽屉和错误反馈使用同一组公开组件。后台入口只切换身份和数据范围。高风险审批仍执行[审批规范](05-agent-harness-patterns.md)。

## 通用

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| Button 按钮 | [Button](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Button) | 已有 | 触发当前区域最重要的动作。 |
| FloatButton 悬浮按钮 | [FloatButton](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/FloatButton) | 新增 | 在长页面提供跨区可用的快捷动作。 |
| Icon 图标 | [Icon](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Icon) | 新增 | 用统一轮廓表达常用动作。 |
| Typography 排版 | [Typography](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Typography) | 新增 | 用文档层级、字重与行高区分标题、正文和辅助信息。 |

## 布局

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| Divider 分割线 | [Divider](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Divider) | 新增 | 区分相邻内容组，保持阅读顺序。 |
| Flex 弹性布局 | [Flex](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Flex) | 新增 | 在一个方向上分配控件和信息的剩余空间。 |
| Grid 栅格 | [Grid](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Grid) | 新增 | 把同类信息排列为随容器变化的等宽列。 |
| Layout 布局 | [Layout](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Layout) | 新增 | 定义顶栏、侧栏、内容与底部区的相对位置。 |
| Masonry 瀑布流 | [Masonry](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Masonry) | 新增 | 把高度不一的预览按列自然排布。 |
| Space 间距 | [Space](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Space) | 新增 | 为一组相邻操作或标签提供固定间距。 |
| Splitter 分隔面板 | [Splitter](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Splitter) | 新增 | 由用户调节两个并列面板的宽度比例。 |

## 导航

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| Anchor 锚点 | [Anchor](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Anchor) | 新增 | 在长文档中按章节跳转，同时显示阅读位置。 |
| Breadcrumb 面包屑 | [Breadcrumb](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Breadcrumb) | 新增 | 展现当前位置及可回到的上级范围。 |
| Dropdown 下拉菜单 | [Dropdown](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Dropdown) | 新增 | 收纳一组低频且上下文明确的操作。 |
| Menu 导航菜单 | [Menu](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Menu) | 新增 | 为顶栏、侧栏和资源目录提供同一种链接导航。 |
| Pagination 分页 | [Pagination](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Pagination) | 新增 | 按相同大小分批浏览记录，明确当前位置。 |
| Steps 步骤条 | [Steps](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Steps) | 新增 | 说明多步配置的完成进度和剩余操作。 |
| Tabs 标签页 | [Tabs](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Tabs) | 已有 | 同一对象的互斥内容视图，如变更、日志和产物。 |

## 数据录入

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| AutoComplete 自动完成 | [AutoComplete](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/AutoComplete) | 新增 | 在允许自由输入的同时提供匹配的候选值。 |
| Cascader 级联选择 | [Cascader](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Cascader) | 新增 | 逐层限定组织、项目和资源的选择范围。 |
| Checkbox 多选框 | [Checkbox](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Checkbox) | 已有 | 选择独立项目，或用半选态汇总列表选择范围。 |
| ColorPicker 颜色选择器 | [ColorPicker](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/ColorPicker) | 新增 | 为用户自定义的标注选择六位十六进制色值。 |
| DatePicker 日期选择框 | [DatePicker](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/DatePicker) | 新增 | 通过系统日历控件选择生效日期，提交 YYYY-MM-DD 格式。 |
| Form 表单 | [Form](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Form) | 新增 | 组织带有字段校验、结果回执的单次提交。 |
| Input 输入框 | [Field](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Field) | 已有 | 输入单行名称、目标值、分支或预算，保留可见标签。 |
| InputNumber 数字输入框 | [InputNumber](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/InputNumber) | 新增 | 编辑预算、权重或并发上限等可以计算的量。 |
| Mentions 提及 | [Mentions](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Mentions) | 新增 | 在一段指令的插入点引用项目成员或智能体。 |
| Radio 单选框 | [Radio](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Radio) | 新增 | 展示少量互斥选择，让用户同时看到所有后果。 |
| Rate 评分 | [Rate](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Rate) | 新增 | 记录一次对回答或产物的主观评价。 |
| Select 选择器 | [SelectField](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/SelectField) | 已有 | 从一组已知选项中选择一个值，节约纵向空间。 |
| Slider 滑动输入条 | [Slider](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Slider) | 新增 | 在明确区间内调节近似数值并实时展示结果。 |
| Switch 开关 | [Switch](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Switch) | 已有 | 立即切换一个可逆、低风险的二元偏好。 |
| TimePicker 时间选择框 | [TimePicker](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/TimePicker) | 新增 | 通过系统时间控件选择每日执行时间，提交 HH:mm 格式。 |
| Transfer 穿梭框 | [Transfer](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Transfer) | 新增 | 核对并调整两组资源之间的成员分配。 |
| TreeSelect 树选择 | [TreeSelect](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/TreeSelect) | 新增 | 在有限空间中从树状资源中选择一项。 |
| Upload 上传 | [Upload](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Upload) | 新增 | 选择、拖入和移除本地附件，交给业务端执行上传。 |

## 数据展示

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| Avatar 头像 | [Avatar](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Avatar) | 新增 | 用稳定的视觉标记辨认操作者或团队。 |
| Badge 徽标数 | [Badge](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Badge) | 新增 | 在入口旁提示尚未处理的对象数量。 |
| Calendar 日历 | [Calendar](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Calendar) | 新增 | 按月浏览有计划或事件的日期，选择一个自然日。 |
| Card 卡片 | [Card](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Card) | 新增 | 把同一对象的标题、关键信息与动作组织在一起。 |
| Carousel 走马灯 | [Carousel](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Carousel) | 新增 | 在同一位置逐个查看一组相关预览。 |
| Collapse 折叠面板 | [Collapse](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Collapse) | 新增 | 按需展开日志、补充条件或目录组。 |
| Descriptions 描述列表 | [Descriptions](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Descriptions) | 新增 | 以键值对展示单个对象的属性。 |
| Empty 空状态 | [EmptyState](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/EmptyState) | 已有 | 区分尚无数据、无搜索结果和权限范围为空。 |
| Image 图片 | [Image](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Image) | 新增 | 展示截图或图表，并按需打开清晰预览。 |
| List 列表 | [RecordList](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/RecordList) | 迁移 | 顺序阅读少量带摘要或独立操作的资源。 |
| Listy 虚拟列表 | [VirtualList](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/VirtualList) | 新增 | 只渲染视口及前后缓冲内的定高记录。 |
| Popover 气泡卡片 | [Popover](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Popover) | 新增 | 按需查看与当前对象相关的补充信息。 |
| QRCode 二维码 | [QRCode](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/QRCode) | 新增 | 在本地将短文本编码为可扫描的二维码。 |
| Segmented 分段控制器 | [SegmentedControl](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/SegmentedControl) | 已有 | 用紧邻的少量互斥选项切换周期或展示粒度。 |
| Statistic 统计数值 | [Statistic](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Statistic) | 新增 | 突出一项有明确统计口径的关键数值。 |
| Table 表格 | [DataTable](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/DataTable) | 已有 | 对同类型对象逐行扫描、对齐数值和比较差异。 |
| Tag 标签 | [Tag](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Tag) | 新增 | 用低权重短标签表达分类或可移除的筛选条件。 |
| Timeline 时间轴 | [Timeline](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Timeline) | 新增 | 按时间追溯执行和审批中的关键事实。 |
| Tooltip 文字提示 | [Tooltip](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Tooltip) | 新增 | 用一句补充说明解释不常见的指标或术语。 |
| Tour 漫游式引导 | [Tour](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Tour) | 新增 | 按步骤介绍现有界面中的入口，并高亮相应目标。 |
| Tree 树形控件 | [Tree](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Tree) | 新增 | 浏览和选择有明确父子关系的资源。 |

## 反馈

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| Alert 警告提示 | [Notice](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Notice) | 已有 | 就近解释系统事件对当前对象的影响，并给出处理动作。 |
| Drawer 抽屉 | [Drawer](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Drawer) | 新增 | 在保留列表上下文的同时查看详情或编辑局部字段。 |
| Message 全局提示 | [Message](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Message) | 新增 | 把复制、保存等低风险动作的短反馈播报给用户。 |
| Modal 对话框 | [Dialog](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Dialog) | 已有 | 中断当前操作，要求用户确认一个已知后果的选择。 |
| Notification 通知提醒框 | [Notification](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Notification) | 新增 | 让跨页面事件保留可回看的说明和后续操作。 |
| Popconfirm 气泡确认框 | [Popconfirm](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Popconfirm) | 新增 | 在可撤回操作旁就近核对一次简单选择。 |
| Progress 进度条 | [Progress](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Progress) | 新增 | 在总量已知时表达当前完成比例。 |
| Result 结果 | [Result](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Result) | 新增 | 在一个完整流程结束时说明最终结论和下一步。 |
| Skeleton 骨架屏 | [Skeleton](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Skeleton) | 已有 | 在首次读取期间，按即将出现的内容形状预留空间。 |
| Spin 加载中 | [Spin](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Spin) | 新增 | 在无法计算完成比例时说明当前等待的动作。 |
| Watermark 水印 | [Watermark](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Watermark) | 新增 | 为预览内容提供低干扰的来源或保密级别标记。 |

## 其他

| Ant Design | Kijun | 对应方式 | 适用场合 |
| --- | --- | --- | --- |
| Affix 固钉 | [Affix](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Affix) | 新增 | 在滚动区域内保留持续需要的操作或上下文。 |
| App 包裹组件 | [App](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/App) | 新增 | 为同一应用作用域提供消息、通知和轻量确认入口。 |
| BorderBeam 边框流光 | [BorderBeam](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/BorderBeam) | 新增 | 以一次短暂的中性描边提示刚出现的内容。 |
| ConfigProvider 全局化配置 | [ConfigProvider](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/ConfigProvider) | 新增 | 给应用或局部预览指定主题、语言标记、方向和表单禁用范围。 |
| Util 工具类 | `GetProps`、`GetProp`、`GetRef` | 类型 | 只参与 TypeScript 编译。 |

## 需要注意的能力边界

| 场景 | 使用边界 |
| --- | --- |
| 图标与布局 | Icon 提供常用线性图形，其他图形从批准的图标库选择。Grid 组织等宽内容，Masonry 按列阅读。固定分栏用 SplitView，手动调整宽度用 [Splitter](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Splitter)。 |
| 编辑与校验 | DatePicker 和 TimePicker 分别处理单个自然日和本地时间，依赖系统选择器。区间用两个字段组合，由业务校验先后关系、时区和夏令时。Form 负责原生校验与 FormData，复杂联动和服务端校验留在应用。 |
| 树与选择 | 级联每次选择一条路径，树选择为单选，穿梭框维护受控标识集合。自动完成和提及从传入列表中匹配，远程结果由业务按当前权限提供。 |
| 文件与媒介 | Upload 选择和校验本地附件，网络传输、进度与重试属于业务层。Image 支持单张预览。二维码在本地产生，保留原文，录入上限为 1024 字节。 |
| 长记录 | VirtualList 按固定行高只挂载可见记录与缓冲行，浏览器页内查找不能覆盖未挂载的内容。另设全量检索与导出。 |
| 配置与反馈 | ConfigProvider 管理主题作用域、语言标记、阅读方向和原生表单禁用。App 在当前树中提供消息、通知和低风险确认。正文翻译、权限和通知历史由业务管理。 |
| 装饰与安全 | ColorPicker 选择内容色值，不替换正式主题。BorderBeam 仅用于一次性结果提示。水印只标记来源，保密范围必须同时写进正文。 |

## 类型工具

参照 [Ant Design 的工具类](https://ant.design/components/_util-cn/)组织 TypeScript 接口。GetProps 读取公开属性，GetProp 读取其中的非空属性类型，GetRef 用于已经接受 ref 的组件。

```tsx
import type { Field, Button, GetProp, GetProps, GetRef } from '@douglas-agent/kijun'

type InputProps = GetProps<typeof Field>
type InputNode = GetRef<typeof Field>
type ButtonStyle = GetProp<typeof Button, 'variant'>
```

## 高级组合

每项都可以操作本地数据，点击示例下方的「查看代码」图标获取可独立使用的 TSX。也可以执行 `npm run --silent design -- show compose--query-table --json` 查看 `selected.storyExample`。接入项目时替换查询和保存逻辑，保留加载、焦点、错误和权限处理。示例源码见 [Compositions.tsx](../examples/Compositions.tsx)。

| 参考场景 | 可操作的示例 | 主要组件 | 需要验证的行为 |
| --- | --- | --- | --- |
| ProLayout | [后台布局](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/ConsoleLayout) | Layout、SegmentedControl、Descriptions、Statistic、Grid、Tag | 切换分区只改变当前任务区，保留全局环境。 |
| ProForm | [策略表单](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/PolicyForm) | Form、Field、InputNumber、Progress、Notice | 使用明确的单位，保留用户草稿并区分校验与发布。 |
| ProTable | [查询表格](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/QueryTableExample) | QueryTable、Status | 先筛选和排序，再对结果分页。更改查询后回到第一页。 |
| ProDescriptions | [资源详情](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/ResourceDetails) | Card、Descriptions、Status、Collapse、Timeline | 分开标识实时状态和历史快照，证据按时间顺序展示。 |
| ProList | [产物清单](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/ArtifactList) | SegmentedControl、RecordList、Drawer、Button、Descriptions | 资源摘要提供稳定标识，查看详情后返回同一范围。 |
| EditableProTable | [行内编辑](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/EditableTable) | DataTable、InputNumber、Button、Space、Message | 每次只编辑一行，提交前提示上限，取消后清理未保存的输入。 |

## Kijun 专用

| 2.1 新增 | 与现有组件的分工 |
| --- | --- |
| [Link](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Link) | 导航保留真实地址和新标签行为。提交、取消等动作使用 Button |
| [TextArea](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/TextArea) | 多行草稿、字数与错误关联。单行输入沿用 Field |
| [CommandSearch](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/CommandSearch) | 查询结果直接定位对象。AutoComplete 用于完成输入值 |
| [ResizeHandle](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/ResizeHandle) | 独立侧栏调节宽度。Splitter 负责两侧面板一起布局 |
| [ChartCursor](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/ChartCursor) | 共用键盘、指针和读屏位置。业务提供刻度、样本和单位 |

[IconButton](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/IconButton) 负责可命名图标操作，[Queue](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Queue) 与 [SplitView](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/SplitView) 组成固定分栏，[Status](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Status) 表达运行状态，[CodeDiff](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/CodeDiff) 呈现变更证据。[Theme](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Theme) 提供局部主题，[KijunMark](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/KijunMark) 提供品牌标记。

## 规范站如何复用组件

规范站的侧栏复用 Menu 与 Collapse，窄屏以 Drawer 展示同一份目录。组件页内跳转使用 Dropdown，长文定位使用 Anchor 或 SelectField。搜索复用 Button、Dialog 和 CommandSearch。示例操作使用 IconButton 和 Link，复制操作同时提供视觉与读屏反馈。示例和对照数据使用 DataTable，验收表使用 Checkbox 和 Progress。文档仅定义阅读宽度、层级和布局。原生标签、链接与标题保留对应的 HTML 语义。

新增或调整组件时同步 [组件清单](../component-manifest.json)、CSF 示例、类型声明和这份对照表。对照表的核对版本由维护者手动更新。执行 `npm run verify` 校验对照条目、实际导出、示例、路由和双主题交互。
