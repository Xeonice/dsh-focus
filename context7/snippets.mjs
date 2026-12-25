// These short, synthetic examples are safe to copy to the public documentation.
// Never load arbitrary page code, Storybook parameters, or the product's fixture data.
import { examples } from './examples.mjs'

const choices = '[{ value: "all", label: "全部" }, { value: "open", label: "待处理" }]'
const groups = '[{ value: "team", label: "团队", children: [{ value: "one", label: "项目一" }] }]'
const links = '[{ label: "摘要", href: "#summary" }, { label: "记录", href: "#history" }]'
const items = '[{ id: "a", label: "查看摘要" }, { id: "b", label: "查看记录" }]'
const controls = {
  ChangeSummary: ['<ChangeSummary caption="配置变更" rows={[{label:"副本数",from:0,to:2}]} />'],
  DetailLayout: ['<DetailLayout header={{title:"版本详情",back:["返回列表","#list"]}} context={<p>版本一</p>}><p>检查通过</p></DetailLayout>'],
  FormPreviewLayout: ['<FormPreviewLayout label="编辑名称" submitLabel="保存" onSubmit={act} preview={<p>{value}</p>}><Field label="显示名称" name="title" value={value} onChange={event=>setValue(event.target.value)} /></FormPreviewLayout>', 'Field', '"示例项目"'],
  ReviewLayout: ['<ReviewLayout label="审阅队列" items={[{id:"one",title:"记录一",href:"#one"},{id:"two",title:"记录二",href:"#two"}]} value={value} onChange={setValue}><p>{value}</p></ReviewLayout>', '', '"one"'],
  PageHeader: ['<PageHeader title="部署记录" back={["返回列表", "#list"]} desc="服务版本与运行状态" />'],
  RecordBrowser: ['<RecordBrowser label="记录" panelLabel="摘要" items={[{id:"one",title:"部署一",subtitle:"服务一",status:"完成"},{id:"two",title:"部署二",subtitle:"服务二",status:"完成"}]} value={value} onChange={setValue}>{value}</RecordBrowser>', '', '"one"'],
  QueryTable: ['<QueryTable caption="项目清单" searchLabel="搜索项目" rows={[{id:"alpha"},{id:"beta"}]} columns={[{key:"id",label:"项目",cell:row=>row.id,sortable:true}]} rowKey={row=>row.id} />'],
  EvidenceBlock: ['<EvidenceBlock title="构建日志" text="检查完成" format="log" />'],
  AccountMenu: ['<AccountMenu name="林宁" role="管理员" />'],
  AppShell: ['<AppShell workspace="示例团队" navigation={[{label:"项目",href:"#projects",icon:"Layers",current:true}]} account={{name:"林宁",role:"管理员"}}><h1>项目</h1></AppShell>'],
  IconButton: ['<IconButton label="搜索" onClick={act}><Icon name="Search" /></IconButton>', 'Icon'],
  Field: ['<Field label="名称" hint="输入便于辨认的名称" required />'],
  SelectField: [
    '<SelectField label="范围"><option value="all">全部</option><option value="open">待处理</option></SelectField>',
  ],
  Checkbox: ['<Checkbox label="只看待处理" />'],
  Switch: ['<Switch label="显示行号" />'],
  SegmentedControl: [
    '<SegmentedControl label="筛选" value={value} onChange={setValue} options={' + choices + '} />',
    '',
    '"all"',
  ],
  Tabs: [
    '<Tabs label="信息" value={value} onChange={setValue} items={[{ value: "summary", label: "摘要", content: "摘要内容" }, { value: "history", label: "记录", content: "历史记录" }]} />',
    '',
    '"summary"',
  ],
  SplitView: ['<SplitView label="详情" queue={<span>列表</span>}>选中项的内容</SplitView>'],
  Status: ['<Status label="已完成" tone="positive" />'],
  Notice: ['<Notice title="草稿已保存">可稍后继续编辑。</Notice>'],
  EmptyState: ['<EmptyState title="没有匹配的记录" />'],
  Skeleton: ['<Skeleton />'],
  DataTable: [
    '<DataTable caption="项目" rows={[{id: "a", title: "示例一"}]} rowKey={row => row.id} columns={[{key: "title", label: "名称", cell: row => row.title}]} />',
  ],
  CodeDiff: [
    '<CodeDiff label="标题变更" lines={[{kind: "remove", text: "旧标题"}, {kind: "add", text: "新标题"}]} />',
  ],
  KijunMark: ['<KijunMark variant="wordmark" label="Kijun" />'],
  Icon: ['<Icon name="Check" />'],
  FloatButton: ['<FloatButton label="返回顶部" onClick={() => window.scrollTo({top: 0})} />'],
  Typography: ['<Typography>项目摘要</Typography>'],
  Divider: ['<Divider />'],
  Flex: ['<Flex><span>名称</span><span>状态</span></Flex>'],
  Grid: ['<Grid><span>摘要</span><span>记录</span></Grid>'],
  Layout: ['<Layout>页面内容</Layout>'],
  Masonry: ['<Masonry items={["短内容", "用于展示自然高度的另一段内容"]} />'],
  Space: ['<Space><span>一</span><span>二</span></Space>'],
  Splitter: ['<Splitter label="调整面板" first="列表" second="详情" />'],
  Anchor: ['<Anchor label="本页" items={' + links + '} />'],
  Breadcrumb: ['<Breadcrumb items={[{ label: "首页", href: "/" }, { label: "项目" }]} />'],
  Dropdown: [
    '<Dropdown label="范围" items={' + choices + '} value={value} onSelect={setValue} />',
    '',
    '"all"',
  ],
  Menu: ['<Menu label="导航" items={' + links + '} />'],
  Pagination: ['<Pagination total={48} />'],
  Steps: ['<Steps items={["填写", "确认", "结果"]} current={1} />'],
  Avatar: ['<Avatar name="示例" />'],
  Badge: ['<Badge label="待处理" count={2} />'],
  Card: ['<Card>当前范围的摘要</Card>'],
  Collapse: ['<Collapse title="查看说明">这里显示补充信息。</Collapse>'],
  Descriptions: ['<Descriptions items={[{label: "范围", value: "当前项目"}]} />'],
  Statistic: ['<Statistic label="待处理" value={12} />'],
  Tag: ['<Tag>草稿</Tag>'],
  Timeline: ['<Timeline items={[{title: "创建草稿"}, {title: "提交审核"}]} />'],
  DatePicker: ['<DatePicker label="开始日期" />'],
  TimePicker: ['<TimePicker label="开始时间" />'],
  ColorPicker: ['<ColorPicker label="图表颜色" />'],
  InputNumber: ['<InputNumber label="数量" />'],
  Radio: ['<Radio label="范围" options={' + choices + '} />'],
  Rate: ['<Rate label="有用程度" />'],
  Slider: ['<Slider label="缩放" />'],
  Form: ['<Form label="编辑名称" onSubmit={act}><Field label="名称" required /></Form>', 'Field'],
  AutoComplete: ['<AutoComplete label="筛选" options={' + choices + '} />'],
  Mentions: ['<Mentions label="提及小组" options={[{value:"review", label:"评审组"}]} />'],
  Cascader: ['<Cascader label="选择项目" options={' + groups + '} />'],
  Tree: ['<Tree label="项目" items={' + groups + '} />'],
  TreeSelect: ['<TreeSelect label="项目" items={' + groups + '} />'],
  Transfer: [
    '<Transfer label="选择项目" items={[{value:"a", label:"项目一"}, {value:"b", label:"项目二"}]} />',
  ],
  Upload: ['<Upload label="选择附件" />'],
  QRCode: ['<QRCode label="示例编号" value="example-1" />'],
  Image: ['<Image src="/diagram.svg" alt="从待审核到已完成的流程图" />'],
  Carousel: ['<Carousel label="说明" items={["第一步", "第二步"]} />'],
  Calendar: ['<Calendar label="选择日期" />'],
  RecordList: ['<RecordList label="记录" items={[{id:"a", title:"记录一"}]} />'],
  VirtualList: [
    '<VirtualList label="日志" items={Array.from({length: 500}, (_, i) => ({id: String(i), text: "记录 " + i}))} />',
  ],
  Popover: ['<Popover label="说明" title="来源">汇总当前范围内的数据。</Popover>'],
  Tooltip: ['<Tooltip label="帮助" content="显示当前范围" />'],
  Popconfirm: [
    '<Popconfirm label="清除筛选" question="要清除筛选条件吗？" confirmLabel="清除" onConfirm={act} />',
  ],
  Drawer: [
    '<><Button aria-haspopup="dialog" onClick={() => setValue(true)}>打开导航</Button><Drawer variant="navigation" open={value} onChange={setValue} title="项目导航"><Menu label="项目" items={' + links + '} onNavigate={() => setValue(false)} /></Drawer></>',
    'Button, Menu',
    'false',
  ],
  Tour: [
    '<Tour label="介绍" steps={[{title:"摘要", description:"先了解范围。"}, {title:"详情", description:"再查看变化。"}]} />',
  ],
  Message: ['<Message>已复制</Message>'],
  Notification: ['<Notification title="导出完成">可下载文件。</Notification>'],
  Progress: ['<Progress label="已完成" value={64} />'],
  Result: ['<Result title="已提交审核" />'],
  Spin: ['<Spin label="正在加载" />'],
  Watermark: ['<Watermark text="预览">示例内容</Watermark>'],
  Affix: ['<Affix>筛选条件</Affix>'],
  App: ['<App>工作区</App>'],
  BorderBeam: ['<BorderBeam>内容已更新</BorderBeam>'],
  ConfigProvider: ['<ConfigProvider mode="light" locale="zh-CN">示例</ConfigProvider>'],
  Link: ['<Link href="#history">查看记录</Link>'],
  TextArea: ['<TextArea label="原因" required />'],
  CommandSearch: [
    '<CommandSearch label="查找命令" value={value} onChange={setValue} items={' +
      items +
      '} onSelect={act} />',
    '',
    '""',
    '(id: string) => void',
  ],
  ChartCursor: [
    '<ChartCursor label="每月次数" count={3} index={value} valueText={String([4, 7, 2][value])} onInspect={i => setValue(i ?? 0)}>4 · 7 · 2</ChartCursor>',
    '',
    '0',
  ],
  ResizeHandle: [
    '<><ResizeHandle label="侧栏宽度" value={value} min={200} max={400} defaultValue={240} onChange={setValue} /><output>{value} px</output></>',
    '',
    '240',
  ],
}

export function publicExamples() {
  const all = { ...examples }
  for (const [name, [jsx, extra, state, callback = '() => void']] of Object.entries(controls)) {
    const args = jsx.includes('{act}') ? '{ act }: { act: ' + callback + ' }' : ''
    all[name] = [
      ...(state ? ["import { useState } from 'react'"] : []),
      'import { ' + [name, extra].filter(Boolean).join(', ') + " } from '@douglas-agent/kijun'",
      '',
      'export function ' + name + 'Example(' + args + ') {',
      ...(state ? ['  const [value, setValue] = useState(' + state + ')'] : []),
      '  return ' + jsx,
      '}',
    ].join('\n')
  }
  return all
}
