# 02 视觉基础与设计令牌

用角色名连接设计稿与代码。例子中的数值用于审查。项目 CSS 直接引用公共变量，所有尺寸均为 CSS px。打开[双主题色板](https://kijun.douglasdong.com/bundle/preview/spec.html#/colors)和[令牌目录](https://kijun.douglasdong.com/bundle/preview/spec.html#/tokens)可查数值、用途和复制表达式。

## 三层令牌与组合值

| 来源 | 内容 | 消费方式 |
| --- | --- | --- |
| [基础值](../tokens/base.tokens.json)中的 `primitive` | sRGB 色板、间距、半径、字号和时间 | 仅供令牌内部引用。色阶编号代表系列中的位置，不保证可读性 |
| `semantic` | [浅色](../tokens/light.tokens.json)、[深色](../tokens/dark.tokens.json)角色及跨主题共用值 | 页面布局、文字和通用语义。例 `--ah-bg-surface` |
| [组件令牌](../tokens/components.tokens.json)中的 `component` | 组件限定的颜色、尺寸和半径 | 例 `--ah-queue-selected-bg`、`--ah-button-radius` |
| [CSS 组合值](../tokens/recipes.json) | `clamp()`、多层阴影、灰阶头像、搜索表面和选中行定位线 | 与令牌共同输出到 CSS，独立维护两种主题，避免非标准类型混入交换文件 |

源文件采用 [DTCG 2025.10 格式](https://www.designtokens.org/tr/2025.10/format/)的项目子集。使用 `$type`、`$value`、`$description` 和花括号引用。颜色含 sRGB 分量及匹配的十六进制值。尺寸用 px，时间用 ms。每个主题与基础、组件文件合并后才是完整引用图。[浅色交换文件](https://kijun.douglasdong.com/bundle/dist/light.tokens.json)和[深色交换文件](https://kijun.douglasdong.com/bundle/dist/dark.tokens.json)可独立解析。

在 `semantic` 与 `component` 命名空间中使用小写短横线。构建时移除层名并加 `--ah-` 前缀，公共名称必须全局唯一。名称描述用途，不能以具体色相、项目、客户或当前主题命名。主题间的角色集合、类型、语义说明必须一致。

```css
.review-panel {
  color: var(--ah-text-primary);
  background: var(--ah-panel-bg);
  padding: var(--ah-panel-py) var(--ah-panel-px);
  border-radius: var(--ah-panel-radius);
  box-shadow: var(--ah-panel-shadow);
}
```

## 表面与文字

| 角色 | 浅色 | 深色 | 规则 |
| --- | --- | --- | --- |
| `--ah-bg-canvas` | #FAFAFA | #0A0A0A | 全局实色画布 |
| `--ah-bg-rail` | #FFFFFF | #0A0A0A | 导航轨与抽屉的实色底面，不混入透明色 |
| `--ah-bg-surface` | #FFFFFF | #111111 | 内容主面板与输入表面 |
| `--ah-bg-elevated` | #FFFFFF | #1A1A1A | 菜单、对话框和浮层 |
| `--ah-bg-subtle` | #F7F7F7 | #171717 | 统计带、分段底座、只读信息 |
| `--ah-bg-hover` | #F2F2F2 | #1F1F1F | 通用条目悬停 |
| `--ah-bg-selected` | #E9E9E9 | #2E2E2E | 轻量选择，需另配标记或语义 |
| `--ah-text-primary` | #171717 | #EDEDED | 主标题与正文 |
| `--ah-text-secondary` | #474747 | #C2C2C2 | 字段名、说明与次操作 |
| `--ah-text-muted` | #666666 | #A1A1A1 | 时间、单位与可阅读注释 |
| `--ah-border-default` | #E5E5E5 | #2A2A2A | 装饰性分隔线 |
| `--ah-border-field` | #878787 | #808080 | 识别输入边界所必需的描边 |

文字与图标使用满足所在底色对比度的角色。`--ah-text-faint` 仅限装饰与不可用标记。装饰线不能承担识别输入范围、键盘焦点或已选项的职责。没有等价文字时不得只画一条低对比度细线。

## 黑白灰的层次与强调

| 作用 | 浅色 | 深色 | 识别方式 |
| --- | --- | --- | --- |
| `--ah-button-bg` | #171717 | #EDEDED | 主要动作，配 `--ah-button-fg` |
| `--ah-button-fg` | #FFFFFF | #0A0A0A | 按钮文字与图标 |
| `--ah-queue-selected-bg` | #EBEBEB | #262626 | 首页选中行，浅深主题均带 3px 起始侧标记 |
| `--ah-queue-selected-fg` | #171717 | #EDEDED | 选中标题和图标。项目和时间用辅助文字 |
| `--ah-detail-fill` | #EBEBEB | #262626 | 详情上下文选中行，搭配 `--ah-detail-text` |
| `--ah-accent-fg` | #171717 | #EDEDED | 链接、导航或已选指示 |
| `--ah-focus-ring` | #171717 | #EDEDED | 2px 键盘外焦点环，常规外偏移 2px |
| `--ah-chart` | #282828 | #E5E5E5 | 主数据系列，另配刻度或文本 |

主操作用黑白反差建立层级，队列与详情的选中行用灰底和短竖线标记。悬停只改变底色，保留选中标记。键盘进入选中行时叠加 `--ah-focus-inverse` 内描边，避免滚动区裁掉外环。正文内的链接保留下划线。图表主次系列使用 `--ah-chart` 和 `--ah-glow`，后者仅用于区分次系列。

### 代码阅读

代码块使用等宽字体。保留标点、空格和换行，让读者可以对照复制前后的文本。浅深主题使用同名令牌，颜色限于代码块。界面操作与导航沿用黑白灰规则。

| 角色 | 浅色 | 深色 | 示例 |
| --- | --- | --- | --- |
| `--ah-syntax-keyword` | #B42331 | #FF939A | `import`、`return` |
| `--ah-syntax-symbol` | #1F56A5 | #91BAFF | 组件、函数与类型名 |
| `--ah-syntax-attribute` | #8B500A | #F6C581 | `variant`、JSON 键名 |
| `--ah-syntax-literal` | #076839 | #64D99D | 字符串与属性值 |
| `--ah-syntax-value` | #1F56A5 | #91BAFF | 数字与布尔值 |
| `--ah-syntax-comment` | #666666 | #A1A1A1 | 注释 |
| `--ah-syntax-punctuation` | #474747 | #C2C2C2 | 括号、分隔符与运算符 |

在[调色板](https://kijun.douglasdong.com/bundle/preview/spec.html#/colors)的「代码语法」中并排对照同一示例的两种主题。打开 [Button 示例](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Button) 的「查看代码」核对高亮。手册代码围栏应标注语言，如 `tsx`、`sh` 或 `json`。未标注、未知语言及纯文本使用正文色。固定深色的终端示例使用深色语法令牌。

## 语义状态与差异

| 含义 | 前景 / 底色 | 用法 |
| --- | --- | --- |
| 运行中 | `--ah-agent-executing-fg` | 状态点配「运行中」或「规划中」。不直接作为小号正文颜色 |
| 等待处理 | `--ah-agent-waiting-fg` | 待审批、待补充、降级等信号。状态名不可省略 |
| 正常或成功 | `--ah-success`、`--ah-good-dot` | 绿色用于确认已发生的结果，不表示未来承诺 |
| 风险与告警 | `--ah-warn` / `--ah-bg-warn` | 人工等待、容量或降级。写明触发条件和可选动作 |
| 失败与阻断 | `--ah-negative-ink` / `--ah-bg-error` | 标明失败范围、影响与恢复方式。危险按钮用独立的 critical 角色 |
| 配置或代码差异 | `--ah-positive-ink` / `--ah-diff-add`，`--ah-negative-ink` / `--ah-diff-remove` | 同时提供增删符号、字段名或文字。删除一行不等于系统错误 |
| 常规信息 | `--ah-info-ink` / `--ah-bg-tint` | 更新说明或非阻断提示，避免整页着色 |

浅色与深色下，正文对主表面分别为 17.93∶1 和 16.13∶1，主按钮文字为 17.93∶1 和 16.91∶1，字段轮廓对主表面为 3.59∶1 和 4.78∶1。值来自仓库实色计算。悬停、嵌套、透明混合、图表及禁用态在实际页面复核。完整组合见[对比度数据](https://kijun.douglasdong.com/bundle/dist/catalog.json)。

## 字体和排版

正文优先使用系统无衬线字体。macOS 使用系统 UI 字体及苹方，Windows 回退到系统可用无衬线字体及微软雅黑，Linux 的英文用系统默认字体，中文用已安装的思源黑体（`Noto Sans CJK SC` 或 `Source Han Sans SC`）。思源黑体排在通用字体名之后，这样只补中文，不改英文、数字和标点的字形。代码、分支、事件 ID、路径和原始参数使用 Geist Mono，缺字回退到本地字体。数值列使用 `font-variant-numeric: tabular-nums`。时间与金额不要依赖空格补齐。

| 令牌尾名 | 字号 / 默认字重 | 推荐行高 | 应用 |
| --- | --- | --- | --- |
| `type-metric` | 32 / 600 | 1.3 | 当前延迟等少量关键指标 |
| `type-title` | 26 / 600 | 1.3 | 首页检查对象名 |
| `type-detail` | 23 / 600 | 1.3 | 执行或资源详情标题 |
| `type-form` | 21 / 600 | 1.35 | 复杂表单区标题 |
| `type-list` | 19 / 600 | 1.35 | 队列标题 |
| `type-section` | 17 / 600 | 1.35 | 主要分区标题 |
| `type-label` | 15 / 600 | 1.4 | 字段组、卡内标题 |
| `type-body` | 14 / 400 | 1.5 | 正文。队列标题可用 550 |
| `type-control` | 13.5 / 500 | 20px | 常规按钮、操作项 |
| `type-meta` | 13 / 400–500 | 1.5 | 表单提示、小按钮和次级说明 |
| `type-caption` | 12 / 400 | 1.5 | 时间、项目名、路径与图例 |
| `type-micro` | 11 / 500 | 1.35 | 仅用于有图标辅助的导航短标签 |

正文默认正常字距，标题可在 −0.015em 到 −0.035em 范围微调。长中文标题自然折行。英文 ID 和路径使用 `overflow-wrap: anywhere` 或提供局部横向滚动。不得将审批对象、删除后果、错误修复建议裁切为省略号。

## 间距、半径与图标

- 布局采用 4px 节奏。4–8px 表示图标与标签、标题与元数据的近关系，12–16px 是行内和常规区域留白，20–24px 分隔内容组，32–64px 用于大面板边缘。组件内部允许 2px 细调。7px 按钮间隔、11px 队列行内边距等只从组件令牌读取。
- 按钮、输入框与搜索框采用 6px 圆角。导航入口、选中行与标准区块用 8px，详情面板和首页检查面板用 12px。短状态可使用胶囊形。大面积内容不使用胶囊轮廓。
- 通过 [Icon](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Icon) 使用图标，用 `Icon.names` 查名称。组件采用 Lucide 线性 SVG，常用描边 1.5–1.75，端点圆润。14px 内联，16px 按钮，18px 导航，20px 强调。交互范围与图形尺寸分开。独立按钮需要可读名称，带文字的装饰图形使用 `aria-hidden`。
- 品牌标记、项目图标与头像允许独立图形或身份色。头像使用 `avatar-1`、`avatar-2` 或 `avatar-3`，配同名 `-ink` 文字，保留姓名或缩写。不要在普通按钮、表格和通知中使用 Emoji 代替功能图标。

## 层级与动效

| 层级 | 令牌尾名 | 用途 |
| --- | --- | --- |
| −1 / 0 / 1 | `layer-behind` / `layer-content` / `layer-raised` | 局部占位背景 / 普通内容 / 局部控件与焦点 |
| 10 / 18 | `layer-sticky` / `layer-nav-mask` | 区域内固定头尾 / 移动导航遮罩 |
| 20 / 30 | `layer-nav` / `layer-menu` | 移动导航 / 选择器菜单 |
| 40 / 50 | `layer-mask` / `layer-dialog` | 遮罩 / 模态内容 |
| 60 / 70 | `layer-toast` / `layer-tooltip` | 非阻断反馈 / 补充提示 |

层级仅在同一堆叠上下文内有可比性。原生模态对话框使用浏览器顶层。必要反馈应渲染在模态内部。小控件用 `--ah-shadow`，检查面板用 `--ah-panel-shadow`，菜单用 `--ah-floating`，模态用 `--ah-popup`。区块内优先用留白和分隔线，不累加多层阴影。

过渡只解释因果。悬停 120ms，选择或菜单 160ms，对话框 200ms，抽屉 240ms。进入用减速，退出用加速，焦环立即显示。减少动态效果时禁用位移动画、自动平滑滚动与循环扫光，用静态状态和文字表达进度。打开[布局标本](https://kijun.douglasdong.com/bundle/preview/spec.html#/layout)可试播。

## 新增角色的门槛

发现相似颜色时先按用途检索。只有现有角色在两种主题下均无法表达新语义，才提交新令牌。说明调用场景、替代方案、两套取值、相邻底色、状态组合和迁移影响。运行 `npm run tokens`，再用 `npm run verify` 核对差异和文档引用。
