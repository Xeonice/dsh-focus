## dsh Focus 界面规则

适用于 `dsh-focus.json` 列出的业务目录。沿用本项目的业务授权、路由、数据和测试规则。只使用锁定的 `@dsh/focus` 和同版本 Storybook。阅读包内 `DESIGN.md`、`docs/08-adoption-and-governance.md` 与 `docs/10-agent-implementation.md`。

1. 先查再写。执行 `npx --no-install dsh-focus find 审批`，把关键词替换为业务场景。用 `npx --no-install dsh-focus show dsh--home --json` 或 `show admin--edit --json` 查最近的页面及 `rendered`。记录所选 Story ID。用 `show design/approvals --json` 查设计依据，用 `show Queue --json` 查 API，用 `show focus-queue--keyboard --json` 读取 `selected.storyExample`。已配置的只读 MCP 可以查询同一索引。
2. 使用 `kind=react` 的公开命名导出。`pattern` 只提供组合方式，`contract` 只说明约束。`Icon.names` 提供图标。缺能力时先查相邻组件与已有组合，无法满足时记录缺口并向组件库提案。不要复制私有样式、手写原生控件、模拟交互角色或引入其他 UI 库。
3. 应用入口只加载一次 `@dsh/focus/focus.css`，以 `Theme` 或 `data-theme` 统一浅深色。使用 `npx --no-install dsh-focus token queue-selected` 等命令选取语义令牌，不覆盖 `--ah-*` 或依赖 `.ah-*` 内部结构。
4. 提供业务组合的故事和交互测试。使用模拟数据，严禁在演示中提交生产操作。覆盖空、失败、只读、切换项目、键盘和弹层取消。批准与执行、申请与生效分开验证。
5. 提交前运行 `npx --no-install dsh-focus check` 和项目的类型、构建及浏览器测试。实际应用源码必须完成接入，测试和故事中的导入不能替代业务实现。修复问题，禁止为通过检查缩小范围、添加豁免、删除规则或修改检查基准。确有例外须交给维护者评审。
6. 交付时附版本、Story ID、复用组件、浅深及窄屏截图、检查结果和未覆盖风险。项目要求与设计规范冲突时说明冲突，保留已有的业务安全限制。
7. 有 `.agents/skills/dsh-focus/` 时读取项目 Skill。Context7 库 `/xeonice/dsh-focus-docs` 只查询公开 API。结果按已安装包复核，网络受限可完全离线。发现缺口时用 `dsh-focus feedback` 生成本地草稿并脱敏，未经授权不外发。
