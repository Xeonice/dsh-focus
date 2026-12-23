# 09 参考资料与适用边界

本章说明 Kijun 在设计系统层面借鉴了哪些公开实践。产品仍保持统一的桌面分栏、黑白灰主色与双主题。其他系统的品牌色、图标和尺寸不作为 Kijun 的验收值。

## 企业设计系统的交付方式

| 官方资料 | 可借鉴的做法 | Kijun 的具体决策和检查入口 |
| --- | --- | --- |
| [Ant Design · 介绍](https://ant.design/docs/spec/introduce-cn/)与[设计模式](https://ant.design/docs/spec/overview-cn/) | 从价值观和案例进入全局样式、通用规则、设计原则与页面模板，逐步跳到实现资源 | [图文规范](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/introduce)面向设计评审。[设计模式](https://kijun.douglasdong.com/bundle/preview/spec.html#/design/overview)关联实际模板，单列生产审批、沙箱恢复和后台治理。色彩、组件和代码沿用 Kijun |
| [Ant Design · 组件总览](https://ant.design/components/overview-cn/) | 按用途区分通用、布局、导航、录入、展示、反馈和其他能力，高级组件另外列出 | [组件对照](11-component-coverage.md)给出本地 API、迁移原则和组合示例 |
| [Apple Human Interface Guidelines · Split views](https://developer.apple.com/design/human-interface-guidelines/split-views) | 用并列的导航与内容呈现层级，按可用空间收起辅助区域 | 选择对象时保留队列，窄屏优先保留当前详情与返回路径。[布局规范](03-layout-and-dashboard-shell.md) |
| [Geist 色彩](https://vercel.com/geist/colors)、[表面](https://vercel.com/geist/materials)与[按钮](https://vercel.com/geist/button) | 用灰阶区分文字、表面与边界，按控件和面板的层级选择圆角和投影 | Kijun 使用黑白主操作、灰色选中行与实色导航，保留运行和审批的语义色。见[基础规范](02-foundations-and-tokens.md) |
| [Microsoft Fluent 2 · Design tokens](https://fluent2.microsoft.design/design-tokens) | 基础值与表达用途的别名分层 | 业务界面读语义名称，组件持有私有用途的角色。浅深模式切换别名。[设计令牌](https://kijun.douglasdong.com/bundle/preview/spec.html#/tokens) |
| [IBM Carbon · Button 用法](https://carbondesignsystem.com/components/button/usage/)和[可访问性](https://carbondesignsystem.com/components/button/accessibility/) | 分别讲清动作层级、适用条件和键盘行为 | 每个局部区域只有一个高强调动作。加载、禁用、危险和键盘行为分开验证。[按钮](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Button) |
| [IBM Carbon · Data table](https://carbondesignsystem.com/components/data-table/usage/) | 区分表头、选择、排序、批量工具和大数据列表功能 | 比较多列使用数据表，连续检查对象使用队列。跨页批量操作需要明确范围与部分失败回执。[后台规则](06-admin-console-patterns.md) |
| [IBM Carbon for AI](https://www.carbondesignsystem.com/building-blocks/foundations/carbon-for-ai) | 让使用者识别 AI 参与的内容并理解其依据 | 标清操作者、工具、输入、可验证证据和结论。生产操作需先确认可执行请求。[运行与审批](05-agent-harness-patterns.md) |
| [Atlassian · Content](https://atlassian.design/foundations/content/) | 将声音、语言、大小写、语法及包容性纳入交付 | 用中文动词说明动作，保留可核验的对象 ID，错误提供影响与下一步。[内容规范](07-content-a11y-and-performance.md) |
| [Atlassian · Use tokens in code](https://atlassian.design/foundations/tokens/use-tokens-in-code) | 将令牌应用、迁移和代码检查结合 | 提供实际变量、CSS 检查命令和版本迁移说明。[项目接入](08-adoption-and-governance.md) |
| [IBM Carbon · Component checklist](https://www.carbondesignsystem.com/getting-started/contributing/component-checklist) | 按组件生命周期组织设计、实现、文档和验收材料 | 组件提交要有故事、接口、例外、双主题和交互证明。[验收清单](../REVIEW_CHECKLIST.md) |

## 标准、指南和项目规则

| 依据 | 如何使用 | 边界 |
| --- | --- | --- |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | AA 是网页可访问性的目标。核对[文本对比度](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)、[非文本对比度](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)、[目标尺寸](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)和[重排](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) | 构建计算只覆盖列出的实色组合。自动化工具不能证明整站符合全部条款。还需检查交互、读屏、真实数据和完整流程 |
| [WAI-ARIA APG · Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)、[Modal Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)、[Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) | 参考焦点、键盘和名称关系。能使用原生控件时优先使用原生控件 | APG 提供交互建议。具体组件按实际语义选择角色，操作按钮组不宣告成选项列表 |
| [Design Tokens Community Group · Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/) | 交换颜色、尺寸、时间、数字、字体与别名 | 这是社区组规范。Kijun 实现有明确边界的子集，CSS 组合值另存。导入新工具时先验证类型、单位、引用和两种模式 |

## Storybook 与 Agent

| 官方资料 | 本仓库中的应用 |
| --- | --- |
| [SAP UI5 Web Components for React · Getting Started](https://ui5.github.io/webcomponents-react/v2/?path=/docs/getting-started--docs)、[MCP Server](https://ui5.github.io/webcomponents-react/v2/?path=/docs/mcp-server--docs) | 安装、项目示例、Agent 工具和版本放在便于查找的位置。Kijun 通过随包的只读服务和 CLI 提供同版本的参考数据 |
| [UI5 Button 文档](https://ui5.github.io/webcomponents-react/v2/?path=/docs/inputs-button--docs)、[独立示例](https://ui5.github.io/webcomponents-react/v2/?path=/story/inputs-button--default) | 按用途列组件，区分 Docs 与 Default。文档围绕导入、页内目录、真实示例、参数与事件组织。独立示例使用桌面右侧面板。Kijun 依据 React 类型描述组合属性，以语义令牌说明可用的样式接口 |
| [React with Vite](https://storybook.js.org/docs/get-started/frameworks/react-vite)、[TypeScript 故事](https://storybook.js.org/docs/writing-stories/typescript) | React 源码直接进入 Canvas，使用 CSF、Meta 和 StoryObj，导出名与 Story ID 都有检查 |
| [工具栏与全局参数](https://storybook.js.org/docs/essentials/toolbars-and-globals)、[MDX](https://storybook.js.org/docs/writing-docs/mdx) | 同一故事切换主题，使用文档连接组件用法、规范和证据 |
| [Play 函数](https://storybook.js.org/docs/writing-stories/play-function)、[Vitest 集成](https://storybook.js.org/docs/writing-tests/integrations/vitest-addon)、[无障碍检查](https://storybook.js.org/docs/writing-tests/accessibility-testing) | 关键行为通过真实浏览器执行，包括键盘、状态联动、错误提交及焦点归还 |
| [连接 Agent](https://storybook.js.org/docs/ai/connect)、[Storybook Manifests](https://storybook.js.org/docs/ai/reference/manifests) | Agent 可用仓库内的查询工具或 Storybook 原生命令按 ID 读取接口和故事。版本相关的数据结构由构建适配，业务项目使用随包发布的索引 |

## 哪些决定由 Kijun 自己负责

- SAP UI5 提供参考的是文档结构和调试方式。Kijun 使用工作台选定的视觉、中文文案与浅深主题。工具栏只暴露已有实现的设置，当前不提供 UI5 的语言、阅读方向和密度切换。
- 60px 导航轨、首页的队列宽度、12px 圆角检查面板、品牌标记、主题值和页面命名均来自已选工作台。对外部规范的更新先评估，不能直接改动生产视觉。
- 运行状态、项目隔离、授权次数、双人审核、过期失效、审计保留、文案和性能预算由产品与工程团队共同定义。它们不属于外部设计系统提供的服务能力。
- 发布评审记录采用的系统版本、源文件、适用页面、验证方法和限制。每次升级 Storybook 或令牌格式时，先复核这一章的来源和[Agent 查询流程](10-agent-implementation.md)。
