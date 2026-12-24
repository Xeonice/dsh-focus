# 在消费项目复验 Kijun 页面

## 审批页先做两次预检

3.2 起，按实际布局用 `standalone`、`queue` 或 `shell`。写页面前运行第一条生成计划，把反例写成会失败的测试。构建前用第二条静态核对声明。只读页面无需审批预检。

```sh
npx --no-install kijun preflight approval --layout shell --json
npx --no-install kijun preflight approval --layout shell --config kijun.browser.mjs --json
```

`mode: plan` 仅列清单。`mode: static` 只解析本文件声明，缺项和明显的空实现会退出 1。配置工厂等无法解析的结构或路径错误退出 2。保留真实断言，必要时显式声明本地函数。两者均为 `executed: false`。另查 `kijun check --json` 的 `dialog-selection-fallback`，从 `line` 的弹窗参数追溯 `originLine`。不要让浏览首行成为确认目标。随后继续实测。

## 启动前

- 确认当前应用使用带 `browser` 命令的 Kijun。先运行 `npx --no-install kijun browser --help`。旧版沿用原项目浏览器测试并逐条复核下面的场景，报告未运行的检查。未经授权不要升级或改写锁文件。
- 阅读受信任的项目验收配置。它是会在本机执行的 Node 模块。页面和 Storybook 只用脱敏的本地模拟数据，不用生产服务、登录态或真实令牌。不要把配置、报告、截图或录屏发到 Context7。
- 需要项目测试依赖 `playwright`、`axe-core`，以及相应浏览器。新项目用起步模板的 `npm run verify`。已有项目缺配置时，用 `npx --no-install kijun browser --init` 复制示例，按本项目的入口、控件和完整 Story ID 改写。不要拿模板示例替代本页。
- 执行静态扫描、项目类型检查、应用和 Storybook 构建，再执行下列命令。验收只读本地构建，修改代码后必须重建。

```sh
npx --no-install kijun check --json
npx --no-install kijun browser --json
npx --no-install kijun browser --engine all --record --json
```

常规改动运行项目要求的浏览器。审批、跨权限、抽屉和焦点改动使用三引擎复验，录屏需要 Playwright 的 ffmpeg。浏览器缺失需明确报告，不能用 Chrome 模拟其他引擎后标成通过。退出码 1 对应验收差异，2 对应运行环境或配置错误。打开 `test-results/kijun-browser-*/report.html`，同目录保留 report.json、实拍和可选录屏。

## 定义断言

在 `kijun.browser.mjs` 中用 `ready` 标识唯一可见的业务入口，`themeRoot` 指向带 data-theme 的容器。页面不跟随系统时由 `setTheme(page, mode)` 操作实际切换器。每个场景都有独立的页面。用 `check(实际条件, '失败说明')` 对业务状态做断言，通过 `await audit('rejected', 'dialog[open]')` 核对真实弹层。阶段名只用字母、数字、连字符或下划线。按项目手册 `docs/10-agent-implementation.md` 声明 `queue`、完整首页的 `shell` 和业务故事。不要拿嵌入式收件箱的比例要求整页。

- 构造两个同名对象。对照键盘选中项、详情和提交载荷的稳定 ID。桌面按 1440、1280、1024 和 951px 实测。放入长差异与读屏说明，面板能滚到底部，页面无额外纵向滚动。不要用全局裁切掩盖溢出。再检查 950、801、800、540、390 和 320px，标题不挤成单字列，短状态不拆行，项目与身份选择器可用。
- 参考 `kijun-splitview--read-only`。切观察者，禁用所有写操作。用 Tab 从队列进入只读详情，按 PageDown、End 后核对最后一行可见，再用 Shift+Tab 返回。不能用脚本直接聚焦详情或设置 scrollTop 代替验证。三个引擎均需实测。出现 `shell-header-clipped` 时检查顶栏内每个选择器的边界。
- 实际切换浅深色，分别打开菜单和抽屉，等待字体与过渡稳定。在 390px 量导航抽屉的最终边界，应宽 236px、底色不透明、初始焦点在内部。验证 Esc 返回与跨入桌面自动关闭。展开导航包括可见名称、计数和当前项。检查选中项最内层文字与实际背景，包括嵌套 Flex。
- 对照报告的 `manual` 逐项复核。遇到背景无法判定，检查文字实际前景和逐层合成的背景，保留主题、宽度、测量值和未解项。不要把 axe 的不确定结果算作通过。
- 查看无障碍树。控件的名称包含可见文字，状态不能只用颜色表达。普通 div 或 span 不能只靠 aria-label 命名。冗余名称直接移除，有意义的分组使用合适的语义和可见标题。
- `stories` 填写当前项目的完整 Story ID，`play` 列出必须含交互断言的故事。先在目标队列组按工单选中，再在 `within(详情区域)` 核对同一申请编号、版本和结果。弹窗另用 `within(对话框)`。浏览器 `checkStory` 用 `page.getByRole('region', { name: '申请详情' })` 限定后再精确匹配字段。避免全页搜重复文本、取首项、只检查结束事件。遇到异常、控制台错误或内容为空即追查，同时验证应用原页。

## 有决策写入的审批

先读[审批实现](approval.md)。使用 `profile: 'approval'`，提供 `checkStory`，每个故事至少一次业务结果断言。在 `scenarios` 给以下项目分别提供可运行的函数，动作由真实页面完成，禁止从测试直接写目标状态。只读审计页使用常规 `page` 场景并断言没有写入口。

| 场景键 | 所需证据 |
| --- | --- |
| keyboard、scope | 键盘切换详情。更换身份、项目或环境后再切回，搜索、筛选、选择、草稿和迟到回执不越界 |
| readOnly、selfApproval | 观察者与本人申请均无法批准或驳回。无可用操作时确认禁用解释 |
| draft、retry | 蒙层与 Esc 取消不写入，同范围可恢复原因，一次性确认清空。连续点击只创建一次尝试。首次失败不改变待审，重试后先待执行 |
| expiryOpen、rejectExpiry | 在批准和驳回对话框打开期间推进到截止时刻。按钮与列表同步，无新授权、驳回记录或重复写入 |
| expiryRetry、expiryPending | 失败后、等待写入时到期。用可控时钟和延迟模拟，验证权威状态与写入次数。结果未知先查回执 |
| receiptReopen | 未知回执关闭后切到另一行，再回来重开。核实前检查不能重发或改为相反决定，调用 `await audit('unresolved')`。核实跨过截止时刻后，检查原申请的决定、历史、写入次数及相邻记录未变。明确未写入后检查确认词已清空 |
| retryConfirmation | 从提交到核实始终留在原弹窗。确认未写入时调用 `await audit('verified-empty')`。核对一次性确认词为空、重试禁用、零写入，重新确认后只写入一次。没有输入框的业务也要单独确认。不要先关闭弹窗，否则关闭动作可能掩盖旧确认词残留 |
| rejectReceipt | 纯空格不能驳回。有效驳回后核对目标 ID、详情与历史原因、一次决定、零授权、入口移除及提示消失后的焦点 |
| focus | 取消返回入口，成功后入口消失则聚焦有效标题或队列。提示消失后复核，用户移动焦点后不得被夺回 |
| expiryFilteredApprove、expiryFilteredReject | 配置 queue 或 shell 时两项都必需。按两种决定分别在原记录离开待审列表后、关闭前执行 `await audit('expired-filter', 'dialog[open]')`。检查原编号与目标仍在、另一条未出现、提交禁用、未写入、关闭后焦点和下一条输入。驳回时预留下一单自己的草稿，验证它不会出现在原弹窗。无筛选按钮时用真实队列刷新移除原行 |
| darkDrawerAndMenu | 完整首页配置 shell 时必需。切深色，在不超过 800px 的窗口打开导航并切换项目和身份。菜单展开时调用 `await audit('dark-menu', '[role="menu"]')`，检查主题、可访问名称与只读状态 |

运行 `npx --no-install kijun browser --help --json` 读取同版 `approvalCases` 与 `approvalByLayout`。3.2 起基础 14 项，含队列 16 项，完整首页 17 项。按实际页面声明 queue 和 shell，不能省略选择器逃避验收。分组标题式状态即使没配置逐行检测，有待审队列仍应编写两种筛选到期场景。旧版 CLI 不强制的项目用业务测试补齐。

在筛选到期用例里，若 Queue 选中行的 `data-id` 是对话框内独立显示的编号，工具会尝试跟踪。报告 `captures[].target` 仅记录是否识别、原编号是否仍可见、原行是否移除。对 `untrackedTargets` 中的截图按可见工单、资源与版本手动核对并补项目断言。工具无法推断服务端是否写入，必须另查模拟服务的请求和决定次数。

逐一复查旧场景中的重试。普通失败可按业务规则保留输入。若原提交的结果一度未知，在核实未写入后应先检查重试禁用，重新填写确认词再重试。保留后续对批准、执行、到期和写入次数的断言。

将截止前 1 毫秒、截止瞬间与其后作为写入层的独立测试。已在截止前成功写入的回执可以晚到，按权威结果显示，禁止仅因到达晚而伪造失败。浏览器验证不能替代服务端权限、幂等和事务测试。
