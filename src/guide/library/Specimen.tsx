import * as Focus from '@dsh/focus'
import DropdownSample from '../../../.storybook/generated/playground/focus-dropdown--default'
import StatisticSample from '../../../.storybook/generated/playground/focus-statistic--default'
import ColorPickerSample from '../../../.storybook/generated/playground/focus-colorpicker--default'
import RateSample from '../../../.storybook/generated/playground/focus-rate--default'
import SliderSample from '../../../.storybook/generated/playground/focus-slider--default'
import TreeSelectSample from '../../../.storybook/generated/playground/focus-treeselect--default'
import ImageSample from '../../../.storybook/generated/playground/focus-image--default'
import PopoverSample from '../../../.storybook/generated/playground/focus-popover--default'
import PopconfirmSample from '../../../.storybook/generated/playground/focus-popconfirm--default'
import MessageSample from '../../../.storybook/generated/playground/focus-message--default'
import ProgressSample from '../../../.storybook/generated/playground/focus-progress--default'
import SpinSample from '../../../.storybook/generated/playground/focus-spin--default'
import AppSample from '../../../.storybook/generated/playground/focus-app--default'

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
    case 'Link':
      return <Focus.Link href="#/pages/tasks">查看任务列表</Focus.Link>
    case 'TextArea':
      return <Focus.TextArea label="任务目标" rows={2} defaultValue="检查回调处理" />
    case 'ResizeHandle':
      return (
        <Focus.Flex align="center" gap={12}>
          队列
          <Focus.ResizeHandle
            min={25}
            max={65}
            defaultValue={40}
            value={40}
            unit="%"
            label="队列宽度"
            onChange={noop}
          />
          详情
        </Focus.Flex>
      )
    case 'ChartCursor':
      return (
        <Focus.ChartCursor count={5} index={3} label="用量" valueText="45 K Tokens" onInspect={noop}>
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
        </Focus.ChartCursor>
      )
    case 'CommandSearch':
      return (
        <Focus.CommandSearch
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
        <Focus.Space>
          <Focus.Button variant="primary">提交</Focus.Button>
          <Focus.Button>取消</Focus.Button>
        </Focus.Space>
      )
    case 'FloatButton':
      return <Focus.FloatButton label="回到顶部" />
    case 'Icon':
      return (
        <Focus.Space gap={16}>
          {(['Search', 'Plus', 'Settings', 'FileText'] as const).map((icon) => (
            <Focus.Icon name={icon} key={icon} size={20} />
          ))}
        </Focus.Space>
      )
    case 'Typography':
      return (
        <div className="fc-type">
          <Focus.Typography as="h3">Aa 字</Focus.Typography>
          <Focus.Typography tone="secondary">正文与辅助信息</Focus.Typography>
        </div>
      )
    case 'Divider':
      return <Focus.Divider>更多</Focus.Divider>
    case 'Flex':
      return (
        <Focus.Flex justify="space-between" align="end" gap={8}>
          {slots([24, 48, 36, 64])}
        </Focus.Flex>
      )
    case 'Grid':
      return (
        <Focus.Grid minWidth={20} columns={3} gap={8}>
          {slots([27, 27, 27, 27, 27, 27])}
        </Focus.Grid>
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
      return <Focus.Masonry columns={3} minWidth={28} gap={4} items={slots([25, 47, 47, 25, 35, 37])} />
    case 'Space':
      return (
        <Focus.Space>
          <Focus.Tag>生产</Focus.Tag>
          <Focus.Tag>测试</Focus.Tag>
          <Focus.Tag>开发</Focus.Tag>
        </Focus.Space>
      )
    case 'Splitter':
      return <Focus.Splitter label="列表占比" first={slots([72])} second={slots([72])} />
    case 'Anchor':
      return (
        <Focus.Anchor
          label="本页目录"
          items={[
            { href: '#usage', label: '用法', current: true },
            { href: '#events', label: '事件' },
          ]}
        />
      )
    case 'Breadcrumb':
      return (
        <Focus.Breadcrumb items={[{ label: '项目', href: '#start' }, { label: '构建' }, { label: '详情' }]} />
      )
    case 'Pagination':
      return (
        <div className="fc-pager">
          <Focus.Pagination total={32} defaultPage={2} />
        </div>
      )
    case 'Menu':
      return (
        <Focus.Menu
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
      return <Focus.Steps items={['创建', '审核', '发布']} current={1} />
    case 'Tabs':
      return (
        <Focus.Tabs
          label="记录类型"
          items={exampleItems.map((o) => ({ ...o, content: null }))}
          value="recent"
          onChange={noop}
        />
      )
    case 'AutoComplete':
      return <Focus.AutoComplete label="分支名称" defaultValue="fix/" options={[]} />
    case 'Cascader':
      return <Focus.Cascader label="项目范围" options={[{ value: 'all', label: '选择组织' }]} />
    case 'Checkbox':
      return (
        <Focus.Space>
          <Focus.Checkbox label="全部" mixed />
          <Focus.Checkbox label="构建" defaultChecked />
        </Focus.Space>
      )
    case 'DatePicker':
      return <Focus.DatePicker label="生效日期" defaultValue="2026-12-23" />
    case 'Form':
    case 'PolicyForm':
      return (
        <Focus.Space vertical>
          <Focus.Field label="项目名称" defaultValue="payments-api" />
          <Focus.Button size="sm" variant="primary">
            保存草稿
          </Focus.Button>
        </Focus.Space>
      )
    case 'Field':
      return <Focus.Field label="任务名称" placeholder="输入名称" />
    case 'InputNumber':
      return <Focus.InputNumber label="并发上限" defaultValue={4} />
    case 'Mentions':
      return <Focus.Mentions label="添加协作者" defaultValue="@reviewer" options={[]} />
    case 'Radio':
      return <Focus.Radio label="可见范围" options={exampleItems} defaultValue="recent" />
    case 'SelectField':
      return (
        <Focus.SelectField label="运行环境">
          <option>预发布</option>
        </Focus.SelectField>
      )
    case 'Switch':
      return <Focus.Switch label="自动重试" defaultChecked />
    case 'TimePicker':
      return <Focus.TimePicker label="执行时间" defaultValue="09:30" />
    case 'Transfer':
      return (
        <Focus.Space>
          <Focus.Tag>候选项</Focus.Tag>
          <Focus.Icon name="ArrowRight" size={15} />
          <Focus.Tag>已选项</Focus.Tag>
        </Focus.Space>
      )
    case 'Upload':
      return <Focus.Upload label="选择文件" />
    case 'Avatar':
      return (
        <Focus.Space>
          <Focus.Avatar name="许言" size={40} />
          <Focus.Avatar name="Orbit Labs" size={40} square />
        </Focus.Space>
      )
    case 'Badge':
      return (
        <Focus.Badge label="未读" count={8}>
          <Focus.Icon name="Bell" size={20} />
        </Focus.Badge>
      )
    case 'Calendar':
      return (
        <div className="fc-mini-cal">
          <Focus.Calendar label="发布计划" defaultValue="2026-12-23" />
        </div>
      )
    case 'Card':
    case 'ResourceDetails':
      return (
        <Focus.Card title="payments-api" compact>
          上次部署 · 2 分钟前
        </Focus.Card>
      )
    case 'Carousel':
      return <Focus.Carousel label="预览" items={[<Focus.Tag key={1}>变更摘要</Focus.Tag>, '测试报告']} />
    case 'Collapse':
      return <Focus.Collapse title="部署详情">运行日志</Focus.Collapse>
    case 'Descriptions':
      return (
        <Focus.Descriptions
          columns={1}
          items={[
            { label: '项目', value: 'payments-api' },
            { label: '环境', value: '预发布' },
          ]}
        />
      )
    case 'EmptyState':
      return <Focus.EmptyState title="暂无运行记录" />
    case 'RecordList':
    case 'ArtifactList':
      return <Focus.RecordList items={services} label="最近任务" />
    case 'VirtualList':
      return (
        <Focus.VirtualList
          items={Array.from({ length: 50 }, (_, i) => ({ id: String(i), text: '任务 ' + (i + 1) }))}
          label="任务日志"
          height={90}
          rowHeight={30}
        />
      )
    case 'QRCode':
      return (
        <div className="fc-qr">
          <Focus.QRCode label="项目编号" value="dsh-123" size={100} />
        </div>
      )
    case 'SegmentedControl':
      return <Focus.SegmentedControl label="选择范围" value="recent" options={exampleItems} onChange={noop} />
    case 'DataTable':
    case 'QueryTable':
    case 'EditableTable':
      return (
        <Focus.DataTable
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
        <Focus.Space>
          <Focus.Tag>进行中</Focus.Tag>
          <Focus.Tag outlined>回归测试</Focus.Tag>
        </Focus.Space>
      )
    case 'Timeline':
      return (
        <Focus.Timeline
          items={[
            { title: '提交变更', time: '09:41' },
            { title: '开始构建', time: '09:42' },
          ]}
        />
      )
    case 'Tooltip':
      return (
        <Focus.Space>
          <span>已结算用量</span>
          <Focus.Tooltip label="用量说明" content="统计范围内的用量" />
        </Focus.Space>
      )
    case 'Tour':
      return <Focus.Tour label="开始引导" steps={[{ title: '工作区', description: '查看最近任务。' }]} />
    case 'Tree':
      return (
        <Focus.Tree
          label="项目"
          items={[{ label: '服务', value: 'svc', children: exampleItems }]}
          defaultValue="recent"
        />
      )
    case 'Notice':
      return <Focus.Notice title="等待项目审批" />
    case 'Dialog':
      return (
        <Focus.Card title="确认保存？" compact>
          <Focus.Space>
            <Focus.Button size="sm">取消</Focus.Button>
            <Focus.Button variant="primary" size="sm">
              保存
            </Focus.Button>
          </Focus.Space>
        </Focus.Card>
      )
    case 'Drawer':
      return (
        <div className="fc-drawer">
          <div>
            <Focus.Skeleton label="预览" rows={2} />
          </div>
        </div>
      )
    case 'Notification':
      return <Focus.Notification title="构建完成">已生成预览。</Focus.Notification>
    case 'Result':
      return (
        <Focus.Space vertical>
          <Focus.Icon name="CircleCheck" size={28} />
          <strong>配置已保存</strong>
        </Focus.Space>
      )
    case 'Skeleton':
      return <Focus.Skeleton label="载入中" rows={3} />
    case 'Watermark':
      return (
        <Focus.Watermark text="内部预览">
          <div className="fc-wm">
            <Focus.Icon name="FileCheck2" size={26} />
          </div>
        </Focus.Watermark>
      )
    case 'Affix':
      return (
        <Focus.Affix>
          <Focus.Space>
            <Focus.Icon name="Settings2" size={15} /> 筛选条件
          </Focus.Space>
        </Focus.Affix>
      )
    case 'ConfigProvider':
      return (
        <Focus.ConfigProvider>
          <Focus.Space>
            <Focus.Tag>zh-CN</Focus.Tag>
            <Focus.Switch label="可编辑" defaultChecked />
          </Focus.Space>
        </Focus.ConfigProvider>
      )
    case 'BorderBeam':
      return (
        <Focus.BorderBeam>
          <Focus.Card title="产物已就绪" compact>
            仅提示一次
          </Focus.Card>
        </Focus.BorderBeam>
      )
    case 'IconButton':
      return (
        <Focus.IconButton variant="secondary" label="打开链接">
          <Focus.Icon name="ArrowUpRight" size={18} />
        </Focus.IconButton>
      )
    case 'Queue':
      return (
        <Focus.Queue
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
        <Focus.CodeDiff
          label="配置变更"
          lines={[
            { kind: 'remove', text: 'limit: 4' },
            { kind: 'add', text: 'limit: 8' },
          ]}
        />
      )
    case 'Status':
      return (
        <Focus.Space>
          <Focus.Status status="running" />
          <Focus.Status status="succeeded" />
        </Focus.Space>
      )
    case 'Theme':
      return (
        <Focus.Space>
          <Focus.Theme mode="light">
            <Focus.Tag>浅色</Focus.Tag>
          </Focus.Theme>
          <Focus.Theme mode="dark">
            <Focus.Tag>深色</Focus.Tag>
          </Focus.Theme>
        </Focus.Space>
      )
    case 'DshMark':
      return <Focus.DshMark width={58} height={50} />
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
