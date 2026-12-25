# 在独立工程运行完整首页

本目录随 `@douglas-agent/kijun` 分发。它提供完整应用的入口、根样式、项目故事和浏览器配置。默认起步包仍是嵌入队列。若要并行查看两种效果，可将同版起步包解压到两个不同的空目录，在第二份中执行以下步骤。只使用新的本地演示副本，以免覆盖业务源码。

1. 在起步包根运行 `npm ci`，确认 `npx --no-install kijun preflight ui --frame app --content queue --json` 返回 AppShell 与 QueuePage。把原来的 `src` 改名为 `original-inbox`，保留示例和原测试，创建空的 `src`。
2. 将本目录的 `main.tsx`、`root.css`、`Application.stories.tsx` 和原来的 `original-inbox/styles.d.ts` 放进 `src`，把 `kijun.application.mjs` 复制到项目根。由公开故事生成首页源码。下面的脚本只在目标文件不存在时写入。

```sh
node --input-type=module <<'JS'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const command = ['--no-install', 'kijun', 'show', 'kijun-appshell--default', '--json']
const story = JSON.parse(execFileSync('npx', command, { encoding: 'utf8' })).selected
writeFileSync('src/Application.tsx', story.storyExample, { flag: 'wx' })
JS
```

3. 在 `kijun.json` 保留原有 version、roots 和 approvedPackages，增加这一项。

```json
{
  "pages": {
    "home": {
      "entry": "src/Application.tsx",
      "root": "src/main.tsx",
      "frame": "app",
      "content": "queue",
      "capabilities": { "account": true, "project": true },
      "config": "kijun.application.mjs"
    }
  }
}
```

4. 阅读本地配置。用以下命令验收新的首页。原包的收件箱 smoke 测试与旧的 preflight 脚本仍针对原示例。沿用老工程时在项目 CI 中分别保留两条路径。

```sh
npx --no-install kijun preflight ui --page home --project --json
npm run typecheck
npm run build
npm run build:storybook
npx --no-install kijun browser --page home --engine all --record
npm run dev
```

验证首屏、展开、调宽、头像菜单、长日志和窄屏抽屉。键盘从列表进入详情后，按 End 应该直接看到日志末行。不要再给日志套限高的纵向滚动容器。仅运行已安装的引擎时把 all 换成具体名称，并注明其余引擎未测。项目配置内的新故事 ID 是 `workspace-application--home`。正式项目替换数据、路由和操作，保留可见名称、控件和焦点路径。
