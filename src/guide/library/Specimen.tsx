import * as Kijun from '@douglas-agent/kijun'
import DropdownSample from '../../../.storybook/generated/playground/kijun-dropdown--default'
import StatisticSample from '../../../.storybook/generated/playground/kijun-statistic--default'
import ColorPickerSample from '../../../.storybook/generated/playground/kijun-colorpicker--default'
import RateSample from '../../../.storybook/generated/playground/kijun-rate--default'
import SliderSample from '../../../.storybook/generated/playground/kijun-slider--default'
import TreeSelectSample from '../../../.storybook/generated/playground/kijun-treeselect--default'
import ImageSample from '../../../.storybook/generated/playground/kijun-image--default'
import PopoverSample from '../../../.storybook/generated/playground/kijun-popover--default'
import PopconfirmSample from '../../../.storybook/generated/playground/kijun-popconfirm--default'
import MessageSample from '../../../.storybook/generated/playground/kijun-message--default'
import ProgressSample from '../../../.storybook/generated/playground/kijun-progress--default'
import SpinSample from '../../../.storybook/generated/playground/kijun-spin--default'
import AppSample from '../../../.storybook/generated/playground/kijun-app--default'

// The entire swatch is inert. Its single sibling link opens the real interactive example.
const exampleItems = [
  { value: 'recent', label: '最近' },
  { value: 'all', label: '全部' },
]
const services = [
  { id: '1', title: '构建预览', description: 'payments-api' },
  { id: '2', title: '同步配置', description: 'web-console' },
]
const slots = (heights: number[]) =>
  heights.map((height, i) => <div key={i} className="fc-block" style={{ height }} />)
const noop = () => {}
export function Specimen({ name }: { name: string }) {
  switch (name) {
    case 'AccountMenu':
      return <Kijun.AccountMenu name="林宁" role="管理员" />
    case 'AppShell':
      return <Kijun.Flex align="center" gap={12}><Kijun.KijunMark width={24}/><Kijun.Icon name="PanelLeft"/><strong>工作台</strong><Kijun.AccountMenu name="陈琳" /></Kijun.Flex>
    case 'QueuePage':
      return <Kijun.Queue label="工作队列" items={[{id:'a',title:'构建预览',subtitle:'payments-api',status:'运行中'}]} value="a" onChange={noop}/>
    case 'PageHeader':
      return <Kijun.PageHeader title="审计日志" tag={<Kijun.Badge label="总数" count={5} />} />
    case 'RecordBrowser':
      return <Kijun.Queue label="记录" items={[{id:'a',title:'预览任务',subtitle:'项目一',status:'完成'}]} value="a" onChange={noop}/>
    case 'EvidenceBlock':
      return <Kijun.EvidenceBlock title="检查结果" text="12 项检查通过" copyable={false}/>
    case 'ChangeSummary':
      return <Kijun.ChangeSummary caption="配置变更" hideCaption rows={[{label:'副本',from:2,to:4}]} />
    case 'DetailLayout':
      return <Kijun.PageHeader back={['返回列表','#list']} title="版本详情" />
    case 'FormPreviewLayout':
      return <Kijun.Flex gap={12} align="center"><Kijun.Field label="名称" defaultValue="主集群"/><Kijun.Icon name="ArrowRight"/><span>主集群</span></Kijun.Flex>
    case 'ReviewLayout':
      return <Kijun.Flex gap={12} align="center"><Kijun.Status label="待审阅" tone="waiting"/><Kijun.Button>核对变更</Kijun.Button></Kijun.Flex>
    case 'Link':
      return <Kijun.Link href="#/pages/tasks">查看任务列表</Kijun.Link>
    case 'TextArea':
      return <Kijun.TextArea label="任务目标" rows={2} defaultValue="检查回调处理" />
    case 'ResizeHandle':
      return (
        <Kijun.Flex align="center" gap={12}>
          队列
          <Kijun.ResizeHandle
            min={25}
            max={65}
            defaultValue={40}
            value={40}
            unit="%"
            label="队列宽度"
            onChange={noop}
          />
          详情
        </Kijun.Flex>
      )
    case 'ChartCursor':
      return (
        <Kijun.ChartCursor count={5} index={3} label="用量" valueText="45 K Tokens" onInspect={noop}>
          <svg width="140" height="56" aria-hidden="true">
            {[24, 32, 20, 45, 36].map((v, i) => (
              <rect
                key={i}
                x={i * 28}
                y={54 - v}
                width={23}
                height={v}
                fill="var(--ah-chart)"
                opacity={i === 3 ? 1 : 0.35}
              />
            ))}
          </svg>
        </Kijun.ChartCursor>
      )
    case 'CommandSearch':
      return (
        <Kijun.CommandSearch
          label="搜索任务"
          hideLabel
          items={[{ id: 'run', label: '优化支付回调' }]}
          value="支付"
          onSelect={noop}
          onChange={noop}
        />
      )
    case 'Button':
      return (
        <Kijun.Space>
          <Kijun.Button variant="primary">提交</Kijun.Button>
          <Kijun.Button>取消</Kijun.Button>
        </Kijun.Space>
      )
    case 'FloatButton':
      return <Kijun.FloatButton label="回到顶部" />
    case 'Icon':
      return (
        <Kijun.Space gap={16}>
          {(['Search', 'Plus', 'Settings', 'FileText'] as const).map((icon) => (
            <Kijun.Icon name={icon} key={icon} size={20} />
          ))}
        </Kijun.Space>
      )
    case 'Typography':
      return (
        <div className="fc-type">
          <Kijun.Typography as="h3">Aa 字</Kijun.Typography>
          <Kijun.Typography tone="secondary">正文与辅助信息</Kijun.Typography>
        </div>
      )
    case 'Divider':
      return <Kijun.Divider>更多</Kijun.Divider>
    case 'Flex':
      return (
        <Kijun.Flex justify="space-between" align="end" gap={8}>
          {slots([24, 48, 36, 64])}
        </Kijun.Flex>
      )
    case 'Grid':
      return (
        <Kijun.Grid minWidth={20} columns={3} gap={8}>
          {slots([27, 27, 27, 27, 27, 27])}
        </Kijun.Grid>
      )
    case 'Layout':
    case 'ConsoleLayout':
      return (
        <div className="fc-wire">
          <div />
          <div />
          <div />
        </div>
      )
    case 'Masonry':
      return <Kijun.Masonry columns={3} minWidth={28} gap={4} items={slots([25, 47, 47, 25, 35, 37])} />
    case 'Space':
      return (
        <Kijun.Space>
          <Kijun.Tag>生产</Kijun.Tag>
          <Kijun.Tag>测试</Kijun.Tag>
          <Kijun.Tag>开发</Kijun.Tag>
        </Kijun.Space>
      )
    case 'Splitter':
      return <Kijun.Splitter label="列表占比" first={slots([72])} second={slots([72])} />
    case 'Anchor':
      return (
        <Kijun.Anchor
          label="本页目录"
          items={[
            { href: '#usage', label: '用法', current: true },
            { href: '#events', label: '事件' },
          ]}
        />
      )
    case 'Breadcrumb':
      return (
        <Kijun.Breadcrumb items={[{ label: '项目', href: '#start' }, { label: '构建' }, { label: '详情' }]} />
      )
    case 'Pagination':
      return (
        <div className="fc-pager">
          <Kijun.Pagination total={32} defaultPage={2} />
        </div>
      )
    case 'Menu':
      return (
        <Kijun.Menu
          label="导航"
          direction="row"
          items={[
            { href: '#home', label: '概览', current: true },
            { href: '#tasks', label: '任务' },
            { href: '#logs', label: '日志' },
          ]}
        />
      )
    case 'Steps':
      return <Kijun.Steps items={['创建', '审核', '发布']} current={1} />
    case 'Tabs':
      return (
        <Kijun.Tabs
          label="记录类型"
          items={exampleItems.map((o) => ({ ...o, content: null }))}
          value="recent"
          onChange={noop}
        />
      )
    case 'AutoComplete':
      return <Kijun.AutoComplete label="分支名称" defaultValue="fix/" options={[]} />
    case 'Cascader':
      return <Kijun.Cascader label="项目范围" options={[{ value: 'all', label: '选择组织' }]} />
    case 'Checkbox':
      return (
        <Kijun.Space>
          <Kijun.Checkbox label="全部" mixed />
          <Kijun.Checkbox label="构建" defaultChecked />
        </Kijun.Space>
      )
    case 'DatePicker':
      return <Kijun.DatePicker label="生效日期" defaultValue="2026-12-23" />
    case 'Form':
    case 'PolicyForm':
      return (
        <Kijun.Space vertical>
          <Kijun.Field label="项目名称" defaultValue="payments-api" />
          <Kijun.Button size="sm" variant="primary">
            保存草稿
          </Kijun.Button>
        </Kijun.Space>
      )
    case 'Field':
      return <Kijun.Field label="任务名称" placeholder="输入名称" />
    case 'InputNumber':
      return <Kijun.InputNumber label="并发上限" defaultValue={4} />
    case 'Mentions':
      return <Kijun.Mentions label="添加协作者" defaultValue="@reviewer" options={[]} />
    case 'Radio':
      return <Kijun.Radio label="可见范围" options={exampleItems} defaultValue="recent" />
    case 'SelectField':
      return (
        <Kijun.SelectField label="运行环境">
          <option>预发布</option>
        </Kijun.SelectField>
      )
    case 'Switch':
      return <Kijun.Switch label="自动重试" defaultChecked />
    case 'TimePicker':
      return <Kijun.TimePicker label="执行时间" defaultValue="09:30" />
    case 'Transfer':
      return (
        <Kijun.Space>
          <Kijun.Tag>候选项</Kijun.Tag>
          <Kijun.Icon name="ArrowRight" size={15} />
          <Kijun.Tag>已选项</Kijun.Tag>
        </Kijun.Space>
      )
    case 'Upload':
      return <Kijun.Upload label="选择文件" />
    case 'Avatar':
      return (
        <Kijun.Space>
          <Kijun.Avatar name="许言" size={40} />
          <Kijun.Avatar name="Orbit Labs" size={40} square />
        </Kijun.Space>
      )
    case 'Badge':
      return (
        <Kijun.Badge label="未读" count={8}>
          <Kijun.Icon name="Bell" size={20} />
        </Kijun.Badge>
      )
    case 'Calendar':
      return (
        <div className="fc-mini-cal">
          <Kijun.Calendar label="发布计划" defaultValue="2026-12-23" />
        </div>
      )
    case 'Card':
    case 'ResourceDetails':
      return (
        <Kijun.Card title="payments-api" compact>
          上次部署 · 2 分钟前
        </Kijun.Card>
      )
    case 'Carousel':
      return <Kijun.Carousel label="预览" items={[<Kijun.Tag key={1}>变更摘要</Kijun.Tag>, '测试报告']} />
    case 'Collapse':
      return <Kijun.Collapse title="部署详情">运行日志</Kijun.Collapse>
    case 'Descriptions':
      return (
        <Kijun.Descriptions
          columns={1}
          items={[
            { label: '项目', value: 'payments-api' },
            { label: '环境', value: '预发布' },
          ]}
        />
      )
    case 'EmptyState':
      return <Kijun.EmptyState title="暂无运行记录" />
    case 'RecordList':
    case 'ArtifactList':
      return <Kijun.RecordList items={services} label="最近任务" />
    case 'VirtualList':
      return (
        <Kijun.VirtualList
          items={Array.from({ length: 50 }, (_, i) => ({ id: String(i), text: '任务 ' + (i + 1) }))}
          label="任务日志"
          height={90}
          rowHeight={30}
        />
      )
    case 'QRCode':
      return (
        <div className="fc-qr">
          <Kijun.QRCode label="项目编号" value="kijun-123" size={100} />
        </div>
      )
    case 'SegmentedControl':
      return <Kijun.SegmentedControl label="选择范围" value="recent" options={exampleItems} onChange={noop} />
    case 'DataTable':
    case 'QueryTable':
    case 'QueryTableExample':
    case 'EditableTable':
      return (
        <Kijun.DataTable
          caption="项目额度"
          rows={[
            { name: '支付', limit: 8 },
            { name: '监控', limit: 4 },
          ]}
          columns={[
            { key: 'name', label: '项目', cell: (row) => row.name },
            { key: 'limit', label: '配额', align: 'end', cell: (row) => row.limit },
          ]}
          rowKey={(r) => r.name}
        />
      )
    case 'Tag':
      return (
        <Kijun.Space>
          <Kijun.Tag>进行中</Kijun.Tag>
          <Kijun.Tag outlined>回归测试</Kijun.Tag>
        </Kijun.Space>
      )
    case 'Timeline':
      return (
        <Kijun.Timeline
          items={[
            { title: '提交变更', time: '09:41' },
            { title: '开始构建', time: '09:42' },
          ]}
        />
      )
    case 'Tooltip':
      return (
        <Kijun.Space>
          <span>已结算用量</span>
          <Kijun.Tooltip label="用量说明" content="统计范围内的用量" />
        </Kijun.Space>
      )
    case 'Tour':
      return <Kijun.Tour label="开始引导" steps={[{ title: '工作区', description: '查看最近任务。' }]} />
    case 'Tree':
      return (
        <Kijun.Tree
          label="项目"
          items={[{ label: '服务', value: 'svc', children: exampleItems }]}
          defaultValue="recent"
        />
      )
    case 'Notice':
      return <Kijun.Notice title="等待项目审批" />
    case 'Dialog':
      return (
        <Kijun.Card title="确认保存？" compact>
          <Kijun.Space>
            <Kijun.Button size="sm">取消</Kijun.Button>
            <Kijun.Button variant="primary" size="sm">
              保存
            </Kijun.Button>
          </Kijun.Space>
        </Kijun.Card>
      )
    case 'Drawer':
      return (
        <div className="fc-drawer">
          <div>
            <Kijun.Skeleton label="预览" rows={2} />
          </div>
        </div>
      )
    case 'Notification':
      return <Kijun.Notification title="构建完成">已生成预览。</Kijun.Notification>
    case 'Result':
      return (
        <Kijun.Space vertical>
          <Kijun.Icon name="CircleCheck" size={28} />
          <strong>配置已保存</strong>
        </Kijun.Space>
      )
    case 'Skeleton':
      return <Kijun.Skeleton label="载入中" rows={3} />
    case 'Watermark':
      return (
        <Kijun.Watermark text="内部预览">
          <div className="fc-wm">
            <Kijun.Icon name="FileCheck2" size={26} />
          </div>
        </Kijun.Watermark>
      )
    case 'Affix':
      return (
        <Kijun.Affix>
          <Kijun.Space>
            <Kijun.Icon name="Settings2" size={15} /> 筛选条件
          </Kijun.Space>
        </Kijun.Affix>
      )
    case 'ConfigProvider':
      return (
        <Kijun.ConfigProvider>
          <Kijun.Space>
            <Kijun.Tag>zh-CN</Kijun.Tag>
            <Kijun.Switch label="可编辑" defaultChecked />
          </Kijun.Space>
        </Kijun.ConfigProvider>
      )
    case 'BorderBeam':
      return (
        <Kijun.BorderBeam>
          <Kijun.Card title="产物已就绪" compact>
            仅提示一次
          </Kijun.Card>
        </Kijun.BorderBeam>
      )
    case 'IconButton':
      return (
        <Kijun.IconButton variant="secondary" label="打开链接">
          <Kijun.Icon name="ArrowUpRight" size={18} />
        </Kijun.IconButton>
      )
    case 'Queue':
      return (
        <Kijun.Queue
          items={[{ ...services[0], subtitle: '支付服务', status: '完成' }]}
          value="1"
          onChange={noop}
          label="运行队列"
        />
      )
    case 'SplitView':
      return <div className="fc-split">{slots([72, 72])}</div>
    case 'CodeDiff':
      return (
        <Kijun.CodeDiff
          label="配置变更"
          lines={[
            { kind: 'remove', text: 'limit: 4' },
            { kind: 'add', text: 'limit: 8' },
          ]}
        />
      )
    case 'Status':
      return (
        <Kijun.Space>
          <Kijun.Status status="running" />
          <Kijun.Status status="succeeded" />
        </Kijun.Space>
      )
    case 'Theme':
      return (
        <Kijun.Space>
          <Kijun.Theme mode="light">
            <Kijun.Tag>浅色</Kijun.Tag>
          </Kijun.Theme>
          <Kijun.Theme mode="dark">
            <Kijun.Tag>深色</Kijun.Tag>
          </Kijun.Theme>
        </Kijun.Space>
      )
    case 'KijunMark':
      return <Kijun.KijunMark width={58} height={50} />
    case 'Dropdown':
      return <DropdownSample />
    case 'Statistic':
      return <StatisticSample />
    case 'ColorPicker':
      return <ColorPickerSample />
    case 'Rate':
      return <RateSample />
    case 'Slider':
      return <SliderSample />
    case 'TreeSelect':
      return <TreeSelectSample />
    case 'Image':
      return <ImageSample />
    case 'Popover':
      return <PopoverSample />
    case 'Popconfirm':
      return <PopconfirmSample />
    case 'Message':
      return <MessageSample />
    case 'Progress':
      return <ProgressSample />
    case 'Spin':
      return <SpinSample />
    case 'App':
      return <AppSample />
    default:
      return null
  }
}
