# Kijun · React 起步项目

这个项目用一个任务收件箱演示工作台与后台如何共用 Kijun。示例包含项目筛选、队列和详情、审批证据、失败恢复提示及空项目。所有数据均为本地模拟，审查请求只展示证据，没有生产操作。

## 启动

在静态 Storybook 的「研发指南 / 快速开始」下载完整 ZIP。库仓库中的 `starters/react` 是构建输入。发布时会自动加入同版 `vendor/` 安装包、锁文件中的组件依赖、`AGENTS.md` 和 `kijun.json`。在解压目录中用 Node.js 24 执行下面的命令，首次安装需要可访问 npm 依赖或已有本地缓存。

```sh
npm ci
npm run dev
```

另开终端运行 `npm run storybook`，打开 [项目 Storybook](http://127.0.0.1:6106/?path=/story/workspace-inbox--default)。应用与四个故事共用 `src/InboxScreen.tsx`。浅色、深色、失败、空项目对应 `workspace-inbox--default`、`workspace-inbox--dark`、`workspace-inbox--failed`、`workspace-inbox--empty`。组件库 Story ID 和本项目 Story ID 在不同索引中。

应用默认跟随系统，右上角可切换并保存偏好。`src/TaskInbox.tsx` 用项目和筛选条件重置选中项。改为真实数据时还需按租户和身份隔离，处理鉴权、请求取消、加载错误与操作回执。示例没有接入真实接口。

## 给 Agent 下发需求

> 阅读本项目 AGENTS.md，先查与需求相近的页面和组件 Story ID。沿用已有 InboxScreen，使用 Kijun 的公开导出和语义令牌。补上失败、空态、键盘和双主题的故事或测试，运行 npm run verify。交付时附组件库及项目的 Story ID、组件清单、截图、检查记录和遗留风险。缺少组件时提出缺口，保留原来的检查范围和规则。

在项目根执行。第一条查询的是库的分栏示例，第二条返回 Queue 的键盘用法。检查报告按文件列出使用的组件。

```sh
npx --no-install kijun show integration--task-inbox-example --json
npx --no-install kijun show kijun-queue--keyboard --json
npx --no-install kijun check src --json
```

## 验收和合并

模板已安装 Playwright 和 axe-core。根目录的 `kijun.browser.mjs` 对应本项目的五条示例任务与四个业务故事。开发新页面时，按业务替换入口、队列、状态词和 Story ID，保留原页面的回归测试。只加载经过审查的本地配置。

本模板的收件箱使用 `page`。改为可写审批时，编码前用 `npx --no-install kijun preflight approval --layout shell --json` 生成计划，按实际布局替换为 `standalone`、`queue` 或 `shell`。给项目的 `verify` 在构建前增加同一命令并加 `--config kijun.browser.mjs` 检查声明。预检不加载项目代码。

如果要扩展到可写的审批页，先读[审批实现](.agents/skills/kijun-design/references/approval.md)。准备两条同名待审申请并固定时间。用 `npx --no-install kijun browser --help --json` 查清单，按范围补齐切换、筛选中到期、未知回执重开、原弹窗重新确认、驳回历史和窄屏导航。用 `checkStory` 在详情内核对原申请和实际结果。

本机装有 macOS Chrome 时直接测试。其他环境先执行 `npx --no-install playwright install chromium` 安装匹配版本的浏览器。在具备浏览器及操作系统依赖的干净环境运行下列命令。

```sh
npm ci
npx --no-install kijun check src --json
npm run verify
```

验收命令会核对十种宽度下的浅深主题、队列键盘选择、项目隔离、Esc 与蒙层取消、焦点返回和四个业务故事。其中默认和空状态必须实际执行 play。每次都在 `test-results/kijun-browser-*/` 保存 report.html、report.json 与截图。模板仅审查任务信息，没有批准或驳回写入。

需要三引擎复验时，先执行 `npx --no-install playwright install chromium firefox webkit ffmpeg`。在核对过的最新构建上运行 `npm run test:cross-browser -- --record`。业务场景会保留 WebM 录屏。改动审批、身份或弹层后必须验证相应场景。新增决策写入时改用 `profile: 'approval'`，按项目 Skill 的 [浏览器验收](.agents/skills/kijun-design/references/browser.md) 补齐断言。不要提交报告和录屏。

`verify` 依次检查 Kijun、TypeScript、应用构建、Storybook 构建与 Playwright。`artifacts/` 保存四种宽度、浅深主题、弹窗、空状态及项目故事的截图。点击或键盘筛选项目，确认选择正确重置。点击「审查请求」，按 Esc 或点蒙层关闭，核对焦点和执行结果。测试检查行为和水平溢出，截图需要评审者核对版式。Vite 构建纯客户端应用时可能提示忽略库的 `use client` 指令。

将固定的检查目录写在受保护的 CI 任务中，两个命令都要成功。规则、依赖、锁文件、制品、范围和测试基准的变动由维护者审阅。团队应在代码托管平台要求这些任务和对应评审通过，项目本身无法启用分支保护。保留与锁文件一致的 `vendor/` 包，或在 `npm ci` 前从内部制品库下载。迁移已有项目和升级说明见 `node_modules/@douglas-agent/kijun/docs/08-adoption-and-governance.md` 与 `10-agent-implementation.md`。
项目内置 `.agents/skills/kijun-design/`。可用 `npx --no-install kijun skill --dry-run` 核对。用 Context7 查询 `/xeonice/kijun-docs` 时仅提供公开名称和 Props。按项目安装版本复核。离线查询、反馈和升级步骤见安装包中的 `docs/10-agent-implementation.md`。
