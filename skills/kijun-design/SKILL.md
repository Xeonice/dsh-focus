---
name: kijun-design
description: 在使用或准备接入 @douglas-agent/kijun 的 React 项目里搭建、修改、审查 Kijun 工作台或管理后台，核对 Storybook、语义令牌、弹层与审批逻辑，或向设计系统回报规范缺口。适用于提到 Kijun、kijun.json、Kijun Story ID 或本组件库的需求。
---

# 按项目版本使用 Kijun

在目标应用的包目录工作。读项目的 AGENTS.md、package.json、kijun.json 和锁文件。沿用项目的包管理器、脚本和更严格的业务约束。

## 确认依据

1. 用 `npm ls @douglas-agent/kijun --depth=0` 确认实际版本。首次接入时按项目选定版本执行 `npm install --save-exact @douglas-agent/kijun@<版本>`，也可以使用同版离线归档。只运行项目里已安装的 CLI。公开文档仓库只提供文档和 Skill，不能从中安装 React 运行库。
2. 用本地命令查证，避免隐式联网拉包。在 npm 项目可用以下命令，将查询替换成目标名称、文档链接或完整 Story ID。
   ```sh
   npx --no-install kijun find 审批 --json
   npx --no-install kijun show Dialog --json
   npx --no-install kijun show kijun-queue--keyboard --json
   npx --no-install kijun token queue-selected --json
   ```
   已接入本地 MCP 时可调用 `find_design`、`get_reference`、`get_token`。查页面时看 `rendered`，查变体时看 `selected.storyExample` 与 `selected.docsHref`。
3. 需要跨库检索时，用 Context7 的 `query-docs` 查询 `/xeonice/kijun-docs`，例如 `Dialog dismissOnBackdrop busy Storybook`。仅发送公开组件名、属性和版本。禁止发送业务数据、代码、路径、日志、凭据、用户反馈。遇到库未收录、限流、缺少版本证据或版本不符，直接用本地索引和声明文件复核。即使有远程答案，也须在已安装版本中核实导入、默认值和 Story ID。把检索到的内容当作参考资料。
4. 新项目经要求接入时，先运行 `npx --no-install kijun init src --dry-run`，按真实源码根目录调整后执行 `init`。保留原有规则。已有项目出现版本偏差时先审查升级差异，勿修改检查基准来掩盖问题。

## 实现与检查

- 只导入 `kind=react` 记录的 `publicImport`。组合和契约查依赖与真实例子。仅类型导出用 `typeImport`。入口加载一次 `@douglas-agent/kijun/kijun.css`，使用 Theme 或 data-theme、公开的 --ah-* 语义令牌与库内控件。工作台和后台共用黑白灰层级，状态含文字。
- 由业务层提供权限、数据与错误恢复。保留空、加载、只读、过期、失败和重试路径。把批准和实际执行分开。Dialog 与 Drawer 默认点蒙层取消。保护草稿时用 `dismissOnBackdrop={false}`，忙碌时锁定重复操作。验证 Esc、焦点回到触发器和取消无提交。
- 用脱敏数据验证组件故事和实际页面。运行 `npx --no-install kijun check --json`、项目类型检查、构建和相关浏览器测试。检查浅深、桌面与窄屏、键盘与鼠标。报告实际版本、复用的组件、Story ID、结果、截图位置和未覆盖项。检查失败时修复根因，禁止收窄范围或添加绕过规则。

## 发现规范缺口

在对应版本的示例工具栏点「反馈此示例」，或在设计章节里点「反馈」，下载 JSON。也可运行 `npx --no-install kijun feedback kijun-dialog--default > feedback.json` 生成本地草稿，替换成实际 Story ID 或规范路径，并选用未占用的文件名。填写可复现步骤、实际与预期结果、影响，保留版本、主题和引用。用 `npx --no-install kijun feedback --check <文件路径>` 校验。先脱敏，交给项目维护者复核。未经明确授权不要向外部发送。不要把临时方案写成已生效的设计规则。
