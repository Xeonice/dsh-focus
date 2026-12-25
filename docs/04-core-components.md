# 04 组件规范

Storybook 的「组件 / 组件总览」与[组件阅读页](https://kijun.douglasdong.com/bundle/preview/spec.html#/components)共用文档和示例。两边按相同分类查阅，正式验收在 Storybook 完成。`Docs` 将导入方式、适用场景、可调整的实例和参数表放在同一页。`Default` 和其他命名故事用于独立调试。业务示例在[模式库](https://kijun.douglasdong.com/bundle/preview/spec.html#/patterns/AppShellExample)。工程查阅[组件清单](../component-manifest.json)和[类型声明](https://kijun.douglasdong.com/bundle/dist/index.d.ts)，再决定是否需要新增部件。

## 选择页面组件

从真实任务开始。完整应用先查 `kijun-appshell--default`，把 `selected.storyExample` 中的示例数据替换为项目数据。已有宿主只接入所需内容。表中的组件均可从 `@douglas-agent/kijun` 命名导入。

| 组件与示例 | 项目提供 | 组件保障 | 常见偏差 |
| --- | --- | --- | --- |
| `AppShell` · `kijun-appshell--expanded` | 工作区、导航、项目、环境、能力回调 | 桌面导航、调宽、窄屏抽屉和焦点交接 | 把展开按钮排在标志下，再套一层侧栏 |
| `AccountMenu` · `kijun-accountmenu--opened` | 姓名、角色、头像、可用项和选择回调 | 头像作为入口，菜单展示身份并支持键盘 | 在头像旁固定姓名，或在 account 以外再挂一次 |
| `QueuePage` · `kijun-queuepage--evidence` | 范围键、行、选中 ID、查询与详情 | 19px 主标题、搜索固定、键盘聚焦行完整可见、面板回顶与恢复 | 在外层再套 Grid 或 SplitView，面板没有滚动空间 |
| `PageHeader` · `kijun-pageheader--default` | 标题、返回地址、状态、说明和工具 | 23px 主标题，窄屏操作可换行 | 用额外的 h1 重复标题 |
| `RecordBrowser` · `kijun-recordbrowser--return-to-list` | 筛选、有效 ID、摘要、详情入口 | 选择与摘要对应，无结果或未选中时移除旧摘要 | 把上一条的详情留在空列表旁 |
| `QueryTable` · `kijun-querytable--remote` | 列、行键、查询状态、服务端总数和回调 | 查询、排序、分页、重试，还焦到原操作或结果 | 对服务端返回的当前页再次切片 |
| `EvidenceBlock` · `kijun-evidenceblock--long-log` | 标题、脱敏文本或差异行 | 桌面队列跟随详情纵向滚动，长行局部横滚，保留复制反馈和 CodeDiff | 让长日志撑宽整页，或把密钥放入复制内容 |
| `ChangeSummary` · `kijun-changesummary--values` | 已计算、已脱敏的字段与前后值 | 保持配对，区分缺值、空串、0 和 false。容器最窄 220px 时保持示例值可读，更窄时在表内键盘横滚 | 用布尔判断替代空值判断 |
| `DetailLayout` · `kijun-detaillayout--narrow` | 返回、标题、分区、可选上下文 | 正文优先，窄屏收起上下文，辅助列自带 14px 边距 | 把唯一的返回操作放在辅助列 |
| `FormPreviewLayout` · `kijun-formpreviewlayout--server-error` | 字段、只读预览、错误字段、提交和取消 | 预览次序、错误定位、忙碌保护 | 预览含第二套输入，取消触发提交 |
| `ReviewLayout` · `kijun-reviewlayout--read-only` | 待办、证据、可执行动作与结果 | 待办导航、只读阅读、触发器消失后的焦点 | 无操作资格时连同证据一起隐藏 |

当审阅项失效时，`ReviewLayout` 隐藏旧证据、回执与操作，保留其余待办。核对 `kijun-reviewlayout--unselected` 和 `kijun-reviewlayout--empty`。正文、结果与决定区由组件留出内边距。用 `kijun-dropdown--long-menu` 复验长菜单在内部滚动，按 Esc 还焦。自定义触发器时，可访问名称应包含按钮上可见的文字。

`AppShellExample` 和 `QueryTableExample` 分别保留在 `flow--app-shell` 与 `compose--query-table`。旧的模式链接继续定位场景。204px 的 ConsoleLayout 只演示基础布局组合。查询或写入策略、返回后选中哪个对象、授权、草稿隔离与回执持久化由项目决定。

按钮打开确认对话框时标记 `aria-haspopup="dialog"`。`Form` 与 `FormPreviewLayout` 通过 `submitOpensDialog` 标明提交后先打开确认框，验证鼠标、键盘和 WebKit 的取消还焦。参考 `kijun-formpreviewlayout--confirm`。

## 如何查阅一个组件

- **确认当前示例。** 「示例」菜单按 Story 排序。「全部示例」可展开同一组件的其他状态。切换到 Storybook 后可以独立调试，在阅读页可以核对结构、使用规则和浅深色令牌。离线模式可复制 Story ID 与完整 TSX。
- **先看用法和示例。** 用标题旁的「本页目录」直达章节。示例下方从左到右依次为查看代码、复制代码、复制 Story ID、重置示例和独立调试。悬停或用 Tab 聚焦可查看提示，按 Esc 收起。源码随正文展开并自动折行。滚动长示例时，操作栏停留在当前代码块上方，离开代码块后随示例移出。修改属性后示例与高亮代码同步更新。双页图标复制保留缩进的完整 TSX 纯文本，井号图标复制当前 Story ID。独立调试需要可访问的 Storybook。图标由 `@douglas-agent/kijun` 的 `Icon` 提供，可选名称见 `Icon.names`。接入业务时把示例数据与回调换成项目自己的实现。
- **区分默认值和示例值。** 属性表的 Default 来自组件定义。Control 表示当前实例，例如 Button 示例使用主操作样式。重置恢复示例初始值。回调、图标和复合数据在事件或组合属性中说明，按类型声明传入。
- **手动操作从初始状态开始。** 独立调试不会自动提交表单、关闭通知或改写筛选。每个可用按钮都应给出可见结果和返回路径。纯展示、只读、加载或禁用示例需标明状态。导航只改变示例内部的对象或阅读位置。
- **调整参数。** 只有示例绑定并能反映在 TSX 中的参数才可编辑。修改 `defaultValue` 会重新初始化示例，随后在预览中输入的值属于临时状态。受控示例则通过回调同步选中值。错误应随输入修正而清除。
- **从实例回看系统。** 在独立调试页核对 Controls、Actions 和可用的交互测试。按需对照关联组件、工作台或后台页面。设计令牌按浅深顺序列值，复制的是两种主题共用的 CSS 变量。

## 如何选择组件

[组件总览](https://kijun.douglasdong.com/bundle/preview/spec.html#/components)可直接按外观查找。对照 Ant Design 选型时查[组件对照](11-component-coverage.md)，再用真实 Kijun 导出和 Props 编写页面。[高级组合示例](../examples/Compositions.tsx)覆盖布局、表单、查询表格、详情、清单和行内编辑。

- 录入时，多选用 Checkbox，互斥用 Radio 或 SelectField。需要查找节点时用 TreeSelect，逐级缩小范围时用 Cascader。
- 查看时，单一对象用 Descriptions，跨对象比较用 DataTable。长列表按行高和交互需求选择 RecordList 或 VirtualList。
- 反馈时，轻量回执用 Message，持续异常用 Notice。原因和影响写在正文，按钮传给 `Notice.action`，让组件负责间距与换行。查询失败时用 `QueryTable` 的 `error` 和 `onRetry`，验证 `kijun-querytable--retry` 中的键盘重试与还焦。需要保留列表上下文时用 Drawer，完整确认用 Dialog。Popconfirm 仅处理后果有限且可撤回的选择。
- 状态未知的短暂等待使用 Spin，已知总量用 Progress。长时间运行要展示实际状态、日志和暂停或取消入口。

| 需求 | 组件 | 边界 |
| --- | --- | --- |
| 标明主题与产品身份 | [Theme](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Theme) · [KijunMark](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/KijunMark) | 设置浅深模式和品牌。整个应用应在同一主题根内 |
| 发起操作 | [Button](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Button) · [IconButton](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/IconButton) | 改变数据使用按钮。导航到稳定 URL 使用链接 |
| 输入一个值 | [Field](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Field) · [SelectField](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/SelectField) | 连续文本与给定选项分开，原生表单语义优先 |
| 多选或二元偏好 | [Checkbox](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Checkbox) · [Switch](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Switch) | 复选框允许批量提交。开关只用于立即生效且可逆的偏好 |
| 切换范围或内容 | [SegmentedControl](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/SegmentedControl) · [Tabs](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Tabs) | 前者改变同一组内容的取值，后者切换同一对象下的内容面板 |
| 检查一组对象 | [Queue](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Queue) · [SplitView](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/SplitView) | 维持单选与上下文，外层负责加载、筛选、权限和路由 |
| 展示状态及影响 | [Status](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Status) · [Notice](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Notice) | 前者陈述事实，后者补充影响和行动路径 |
| 暂无可读内容 | [EmptyState](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/EmptyState) · [Skeleton](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Skeleton) | 空结果和未加载必须区分 |
| 中断并确认 | [Dialog](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/Dialog) | 一次确认一个清晰后果。审批详情使用完整页面 |
| 比较数据和修改 | [DataTable](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/DataTable) · [CodeDiff](https://kijun.douglasdong.com/bundle/preview/spec.html#/components/CodeDiff) | 对比实体用行列，对比版本用明确的前后值或差异行 |

## 页面组装边界

工作台、管理后台和规范阅读页都从 `@douglas-agent/kijun` 导入交互控件。业务层组织上下文、数据、权限、草稿和路由。布局可以使用语义化 HTML，曲线、坐标和项目图形允许用 SVG 绘制。不能用一组私有的标签、点击处理和样式模拟库里已有的组件。

| 场景 | 建议组合 | 验收重点 |
| --- | --- | --- |
| 对象切换 | 同页检查用 Queue 和 SplitView，跨地址导航用 Menu 或 Link | 标题、当前项和右侧详情指向同一记录。只移动菜单焦点时不切换对象 |
| 写入与审核 | Form、SelectField、TextArea、Radio、InputNumber、Slider | 先显示草稿，数字字段和滑块使用相同上限。拒绝或取消不能提交 |
| 查询与对照 | SegmentedControl、Dropdown、DataTable、Pagination | 静态明细表可开启 `responsive`，窄屏显示每个字段名。可排序表保留表头和排序入口 |
| 追踪与图表 | Timeline、CodeDiff、Statistic、Progress、ChartCursor | 时间与单位可读，指针和键盘读到相同样本。缺少数据不能当成零 |
| 全局查找与侧栏 | Dialog、CommandSearch、Drawer、ResizeHandle | 只展示有权访问的记录。关闭后焦点返回入口，调节宽度有上下限 |

在[路由编辑示例](https://kijun.douglasdong.com/bundle/preview/spec.html#/pages/edit)的「本页使用的组件」核对当前版本。该列表按初始渲染去重，包含公共壳层，未展开的菜单、弹层和其他状态需要进入交互示例验证。

## 状态矩阵

每个适用状态都应有可见和可编程的反馈。下表是设计评审的检查维度。禁止为没有对应语义的组件添加虚假状态。只读文本无需按下态，按钮无需字段校验态。

| 状态 | 视觉 | 交互与辅助技术 |
| --- | --- | --- |
| 默认 | 名称、范围、可用性清晰 | 控件有稳定名称与角色 |
| 悬停 | 轻量底色或文字变化，尺寸不变 | 不能成为唯一发现方式。悬停不覆盖选中底色 |
| 聚焦 | 2px 可见焦点，独立于选中与错误 | Tab 进入后内容可见，不被吸底栏或浮层遮挡 |
| 按下 | 短暂使用按下背景，避免布局跳动 | 释放后恢复。键盘与指针后果一致 |
| 选中或打开 | 明确底色与位置标记 | 按结构使用 pressed、selected、checked、current 或 expanded，不混用 |
| 不可用 | 降低强调，必要时在邻近写明原因 | 优先 native disabled。选择 aria-disabled 时，处理器和表单入口也必须拦截操作 |
| 加载与提交 | 保留原操作宽度与标题，显示进度 | aria-busy。阻止重复写入，超时后有查询结果或安全重试路径 |
| 错误或无效 | 文本和边界同时指出问题 | aria-invalid 与关联说明。恢复后移除陈旧错误，保留输入 |

只读与禁用另作区分。只读字段可聚焦、选择与复制，禁用控件不参与原生表单提交。身份限制应在页面或分区内解释。若资源本身不可见，不用占位暴露名称或数量。

## 按钮与命令

`Flex` 的 `gap` 取 0、4、8、12、16、20、24、32。交叉轴默认居中。标题与说明纵排时用 `<Flex vertical align="start" gap={4}>`，表单字段需要等宽时用 `align="stretch"`。横排在空间不足时默认换行，竖排默认保持单列。竖排确需换列时，给容器限定高度并传 `wrap`。纵排卡片参考 `kijun-flex--cards`。

打开模态层的 `Button` 或 `IconButton` 声明 `aria-haspopup="dialog"`。点击时先聚焦当前入口，确保 WebKit 下弹层也能记录返回位置。普通按钮不设置此属性。标签内需要水平排列时用 `<Flex as="span">` 包裹文本与图标，禁止内嵌第二个操作。用 `kijun-flex--selected-label` 复核最内层文字的实际字色。

- 结构为前置图标、动词与对象、可选方向图标。常规按钮最小高度 36px，左右 14px，图文间隔 7px。小按钮 30px，左右 11px。按钮的状态切换不改变相邻控件位置。
- `primary` 用于该区域下一步，`secondary` 用于可逆的辅助动作，`quiet` 用于取消或低频入口，`danger` 留给具有实际后果的高风险最终确认。危险确认出现时，它是该区域唯一高强调动作。
- 「审查请求」打开证据，「批准一次」授予一次权限，「模拟执行一次」消耗授权。三步结果不同，不使用同一个模糊文案。
- 图标按钮必须有具体名称。若重复出现「更多」，名称内带对象。菜单优先提供最常用动作，危险项用分隔线隔开。菜单项应能由键盘触达，Esc 回到触发器。
- 拆分按钮只有主动作确实稳定、备选动作同类时使用。分别命名主按钮和菜单按钮。帮助提示可以重复快捷键，不能独自承担错误、权限或不可逆后果说明。

## 表单与选择

字段的阅读顺序是标签、输入、常驻提示和即时错误。标题与输入通过 `for` / `id` 绑定。必填使用原生 required，错误文本通过 `aria-describedby` 关联。数字要给出单位、有效范围与精度。输入时允许暂时清空，不能把空串默认为 0。

- 短选项少且要全部可见，可使用原生单选组或分段选择。选项较多时使用选择器。远程检索需提供加载、无匹配、失败、重试与取消，迟到结果不能覆盖新搜索。
- 复选框半选表示可选范围内只有部分被选。翻页后保留明确的对象 ID 集合。切换项目或权限后重新计算可选范围。
- 开关的名称恒定，用布尔状态表示开与关。写入失败回滚并给出原因。审批、批量移除、上线不使用自动生效开关。
- 在失焦或提交时校验尚未完成的格式。中文组字期间避免过早报错。提交失败将焦点移至错误摘要或首个无效项。异步唯一性、过期版本和权限以服务端为准。
- 多步表单应显示当前位置、返回修改和最终汇总。按操作者、项目、对象与来源版本隔离草稿。提交成功或主动丢弃才清除对应草稿。跨项目时恢复目标项目的独立草稿，否则创建空白值。
- 修改没有自动存成草稿时，点击导航、浏览器后退、刷新和关闭标签页之前都要询问，给出继续编辑和放弃修改。继续编辑时输入原样保留。刷新和关闭只能用浏览器的 `beforeunload` 提示。
- 日期用 `DatePicker`，时间用 `TimePicker`，旁边标出时区。需要具体时刻时两者并排，不让人按格式手输。
- 搜索框用 `type="search"`。有内容时 Chrome 和 Safari 会显示清除按钮，点击后焦点留在搜索框，不用再加一个。Firefox 没有这个按钮。

## 队列、页签与结果列表

审批队列同名行首选资源短名作 `title`，把申请人和工单放到 `subtitle`。时间的含义由可见文字或列头说明，`meta` 只呈现一项。可用 `statusPlacement="end"`。分组标题统计实际展示范围，有权操作的数量单独计算。详情和弹窗复述完整目标、修订版及影响。见 `kijun-splitview--filtered-approval`。

队列标题可换行，短状态词应整体移到下一行。尾部状态点跟随文字。用 `kijun-queue--long-name` 和 320px 真实页面核对。分组模式以可见组标题为准，行内仍提供等价的可访问名称。两条同名申请用稳定编号区分。

`QueuePage` 的分组标题传文字即可，会渲染成 `h2`。需要折叠按钮时传标题元素，各级标题的字号和间距相同。`filters` 传一个控件时跟在搜索框右侧，搜索框剩下的宽度不足 110px 时换到下一行。两个以上直接并排传入，会在搜索框下方另起一行，541–950px 时放得下就与搜索框同行。用 `Dropdown` 做筛选时省略 `children`，按钮会显示当前选项，不用打开菜单就能看出选了什么。见 `kijun-queuepage--filters`。

队列按标题、归属、时间或数值、状态组成。单项高度最少 65px，主文字 14px，次文字 12px，图标区 24px。标题至少容纳两行，详情可读取全名。组标题说明分类与数量。整行是一个选择控件，不在按钮里嵌套按钮。

按按钮组组织队列时使用 `aria-pressed` 配合详情关联，在独立地址之间切换使用链接和 `aria-current`。方向键切换时让目标可见，详情异步更新不得把焦点从左列夺走。空队列必须同步清空右侧动作。

| 控件 | 改变什么 | 推荐键盘行为 |
| --- | --- | --- |
| 分段选择 | 一个筛选值或周期 | 受控单选组，方向键移动并切换 |
| 页签 | 一个对象的内容面板 | 横向方向键、Home、End 与单个 Tab 停靠点。低延迟内容可自动激活 |
| 异步内容切换 | 需发起请求的视图 | 先移动焦点，按 Enter 或空格确认后再发请求 |
| 全局搜索 | 导航目标 | 使用键盘打开，搜索框保留焦点，方向键定位，Enter 打开，Esc 取消 |

公共 Tabs 保持面板挂载以保留输入。隐藏面板中的原生必填字段仍可能影响外部表单校验。跨页签编辑时显式划分表单边界，或按业务禁用当前无需提交的字段。不要将页签和分段选择混作同一个可访问角色。

## 数据表、图形与代码

数据表需要表名、列名、行标识和稳定的行键。聚焦最右侧排序列时，横向滚动只发生在表格内，表名、排序按钮及其焦点框都保留在可视区。查询表格的自动列最小宽度为 80px，标记 `rowHeader` 的自动列为 100px。表格可用宽度不超过 540px 时，单元格左右内边距各为 8px。显式 `Column.width` 优先，超长编号由项目根据内容确定列宽，防止短标签逐字换行。区块已有同义标题时可用 `hideCaption` 保留读屏名称。字符串左对齐，数值与金额右对齐，单位放列头。排序指示出现在当前列并设置 aria-sort。比较时间按真实时间戳排序。使用受控 DataTable 时调用方同时更新排序状态与返回的行序。

- 搜索、筛选、排序、分页组成同一查询。条件变化后进入第一有效页。大集合显示范围和总计，未知总数说明「继续加载」。表体可滚动时键盘可进入，固定列不遮挡焦点。
- 图表标题明确指标和时间范围，正文给出当前值，图例标注单位及对象。阈值、告警和当前数据用线型、文字或图形共同区分。提供等价的可读数值，见[图表规则](07-content-a11y-and-performance.md)。
- CodeDiff 接收已排序、已脱敏的行。空行保留位置，新增和删除使用文字与符号，长行折行。原始请求复制不含行号、差异前缀或掩码背后的值。配置差异按稳定字段标识对齐。
- 大型日志、终端与差异页可提供专门的搜索、定位和导出。批准前关键操作必须完整可读。无法呈现必要参数时应阻止批准。

## 反馈与叠层

主导航使用 `kijun-drawer--navigation`，从起点展开。只读详情沿用默认 Drawer。审批弹窗的开关与待核实状态分开保存，见 `kijun-dialog--receipt-recovery`。关闭未决结果只退出本次查看，不能清除原提交标识或允许再次决定。

| 情况 | 选择 | 退出条件 |
| --- | --- | --- |
| 操作已完成，无需判断 | 邻近状态或短通知 | 可自动关闭，结果在原记录仍能查看 |
| 正在等待或遇到错误 | 持续的行内提示 | 原因消失或用户完成恢复，不能只靠定时消失 |
| 局部查看详情 | 展开区或抽屉 | 保留上下文和原选择，Esc 关闭最近一层 |
| 需要一个不可逆决定 | 模态对话框 | 确认成功或明确取消。需要输入时显示必须匹配的目标 |
| 多证据审批或长表单 | 独立页面 | 具备稳定深链和回到队列的入口 |

操作结果按对象 ID 保存，只显示在对应的对象上。切到另一个对象时不带过去，回来时还能看到。提示出现在对象之外时写出对象名称。

模态对话框必须命名，初始焦点给标题或安全操作。弹层内聚焦的控件被禁用、隐藏或移除时，Dialog 与 Drawer 将焦点移至标题，不自动选中另一项操作。焦点已移到可用控件时保持原位。见 `kijun-dialog--busy`。Tab 在模态范围内循环，Esc 可取消，关闭后归还触发器。若触发器已删除，聚焦下一条或列表标题。请求进行中要避免并发提交，也要有超时出口。无法确认是否已写入时，先查询状态。

`Dialog` 与 `Drawer` 默认允许点击蒙层取消。按下和松开都在外侧才请求关闭。从正文拖到外侧、反向拖入、滚动和点击内部留白都不关闭。`dismissOnBackdrop={false}` 只禁用蒙层关闭，保留 Esc、关闭和取消。`busy` 期间锁定蒙层、关闭按钮和 Esc。调用方同时禁用自定义页脚中的取消与提交，提供明确的等待、失败与超时处理。对未保存的输入在 `onClose` 或 `onChange` 处理离开确认。蒙层永远不能触发批准、发布或丢弃草稿。

在 `kijun-dialog--typed` 中，一次性确认词仅本次有效，取消后重开需要重新输入。在 `kijun-dialog--draft` 中，审批原因由业务层受控保存，取消只收起对话框。按操作者、项目、环境、请求与版本隔离。权限撤销或请求过期时禁止沿用旧内容。提交失败保留输入，确认成功或主动丢弃后再清除。

在 `kijun-dialog--default` 和 `kijun-drawer--default` 里切换 `dismissOnBackdrop`。在页面演示里打开「设置 → 点击蒙层关闭弹窗」可复验同一行为。关闭蒙层退出后，点击外部应保留原输入焦点。窄屏抽屉保留 32px 蒙层。

Skeleton 只用于初次加载。EmptyState 区分未创建、无匹配、无权限与资源失效。Status 展示当前值，动态播报交给外部状态区。重要错误给出原因、影响和可执行动作。

## 组件交付要求

交互示例用鼠标、键盘各完成一次正常操作和一次取消或恢复。记录开始值、结束值与下一次 Tab 的落点。操作若替换了触发器，应把焦点交给下一项可用操作。弹窗打开时背景不滚动，离开浮层时不保留脱离对象的确认按钮。表单、图表与操作回执必须引用同一份数据。

新组件提交时要包含中文名称、导出名、使用目的、解剖结构、变体、状态、键盘逻辑、无障碍名称、参数类型、浅深实例和失效用例。既有组件的变体能解决时，先扩展组件。业务域专用模式需注明谁负责授权、异步状态、版本校验和审计。同步 CSF 的示例参数、类型注释和文档页。公开示例必须能从安装包导入，通过独立 TSX 检查。对外承诺以[清单](../component-manifest.json)和真实导出为准。
