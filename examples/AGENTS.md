## Kijun 界面规则

适用于 `kijun.json` 列出的业务目录。沿用本项目的业务授权、路由、数据和测试规则。只使用锁定的 `@douglas-agent/kijun` 和同版本 Storybook。阅读包内 `DESIGN.md`、`docs/08-adoption-and-governance.md` 与 `docs/10-agent-implementation.md`。

涉及审批写入，先按真实布局运行 `npx --no-install kijun preflight approval --layout shell --json`。无队列用 `standalone`，队列用 `queue`，带导航首页用 `shell`。先写失败用例，构建前加 `--config kijun.browser.mjs` 检查声明。`kijun check` 提示 `dialog-selection-fallback` 时追踪原始行号，确认弹窗没有跟随列表换单。两项静态检查都不执行项目配置，继续完成浏览器验收。

1. 先查再写。执行 `npx --no-install kijun find 审批`，把关键词替换为业务场景。用 `npx --no-install kijun show kijun--home --json` 或 `show admin--edit --json` 查最近的页面及 `rendered`。记录所选 Story ID。用 `show design/approvals --json` 查设计依据，用 `show Queue --json` 查 API，用 `show kijun-queue--keyboard --json` 读取 `selected.storyExample`。已配置的只读 MCP 可以查询同一索引。
2. 使用 `kind=react` 的公开命名导出。`pattern` 只提供组合方式，`contract` 只说明约束。`Icon.names` 提供图标。缺能力时先查相邻组件与已有组合，无法满足时记录缺口并向组件库提案。不要复制私有样式、手写原生控件、模拟交互角色或引入其他 UI 库。
3. 应用入口只加载一次 `@douglas-agent/kijun/kijun.css`，以 `Theme` 或 `data-theme` 统一浅深色。使用 `npx --no-install kijun token queue-selected` 等命令选取语义令牌，不覆盖 `--ah-*` 或依赖 `.ah-*` 内部结构。
4. 完整首页用 `design/layout` 和 `admin--admin` 或 `kijun--home` 对齐视口。嵌入的 SplitView 按容器计算。用资源短名、申请人和工单区分同名行，状态保持完整。窄屏标题与操作分行。主导航查 `kijun-drawer--navigation`，检查菜单、计数、选中项字色和展开名称。951 和 1024px 下用长差异验证面板内部滚动。观察者也要用键盘读到末行。
5. 业务组合用模拟数据补故事与 play。切换身份、项目或环境清除旧搜索、筛选、选择和草稿，隔离迟到响应。取消保留同范围驳回理由，清空一次性确认词。成功后原入口消失时把焦点交给详情或队列，通知退场不抢焦点。
6. 生产演示禁止真实写入。审批先读 Skill 的 references/approval.md 和 `kijun-splitview--filtered-approval`、`kijun-dialog--receipt-recovery`。确认锁定打开时的对象与版本，禁止回退到首行。批准和驳回都测筛选移出、确认框打开、重试及处理中到期。下一单已有草稿也不能换单。确认、重试和权威写入前重验权限、本人禁审、只读、状态和时限。未知回执重开后按原尝试核实，不能重发或作相反决定。核实只更新原单，明确未写入后清空确认词。批准与执行、审批截止与生效时长分开。
7. 提交前执行 `npx --no-install kijun check --json`，用 browserReview 定位需复验的界面。完成项目的类型、应用和 Storybook 构建。按项目 Skill 的 references/browser.md 配置并运行 `npx --no-install kijun browser --json`。审批用 approval 模式，权限、焦点和叠层改动使用 `--engine all --record`。保留既有测试。禁止为通过检查缩小范围、加豁免、删断言或修改基准。
8. 交付时附版本、Story ID、复用组件、浅深及窄屏截图、本地报告、待人工复核和未覆盖风险。项目要求与规范冲突时说明冲突，保留业务安全限制。实际业务实现、交互与浏览器验收均须有证据。
9. 有 `.agents/skills/kijun-design/` 时读取项目 Skill。Context7 库 `/xeonice/kijun-docs` 只查询公开 API。结果按已安装包复核，网络受限可完全离线。发现缺口时用 `kijun feedback` 生成本地草稿并脱敏，未经授权不外发。
10. 按 `kijun browser --help --json` 补齐实际界面的场景。完整首页声明 shell，配置逐行状态的队列声明 queue。审批配置包含 checkStory。用真实区域内的申请编号、版本和回执验证结果，不能全页取第一个同名文本。到期弹窗关闭前、回执重开后、原弹窗直接核实未写入后及深色窄屏菜单打开时分别调用 audit。缺少浏览器实测或待判定项未复核时如实报告。
