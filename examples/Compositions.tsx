'use client'
// 可独立使用的交互示例。应用根节点加载 @douglas-agent/kijun/kijun.css，数据与保存回执均为本地演示。
import { useRef, useState } from 'react'
import {
  Button,
  Card,
  Collapse,
  DataTable,
  Descriptions,
  Drawer,
  EmptyState,
  Field,
  Form,
  Grid,
  InputNumber,
  Layout,
  Message,
  Notice,
  Pagination,
  Progress,
  RecordList,
  SegmentedControl,
  Space,
  Statistic,
  Status,
  Tag,
  Timeline,
  type SortOrder,
} from '@douglas-agent/kijun'

export function ConsoleLayout() {
  const [page, setPage] = useState('overview')
  return (
    <Layout
      header={
        <Space>
          <strong>Orbit Labs</strong>
          <Tag>预发布</Tag>
        </Space>
      }
      sidebarWidth={204}
      sidebar={
        <SegmentedControl
          label="管理区域"
          value={page}
          onChange={setPage}
          options={[
            { value: 'overview', label: '概览' },
            { value: 'project', label: '项目' },
          ]}
        />
      }
    >
      {page === 'overview' ? (
        <Grid columns={2}>
          <Statistic label="活跃项目" value={12} />
          <Statistic label="待审变更" value={2} />
        </Grid>
      ) : (
        <Descriptions
          label="项目范围"
          items={[
            { label: '当前项目', value: 'payments-api' },
            { label: '负责人', value: '张然' },
          ]}
        />
      )}
    </Layout>
  )
}

export function PolicyForm() {
  const [weight, setWeight] = useState<number | null>(15)
  const [receipt, setReceipt] = useState('')
  const valid = weight !== null && weight >= 0 && weight <= 100 && Number.isInteger(weight)
  return (
    <div onChange={() => setReceipt('')}>
      <Form
        label="路由草稿"
        submitLabel="保存分流草稿"
        onSubmit={(data) => {
          if (valid)
            setReceipt(
              String(data.get('route')) +
                ' · 主路由 ' +
                (100 - weight) +
                '%，候选路由 ' +
                weight +
                '%。预发布环境尚未应用。',
            )
        }}
      >
        <Field
          label="路由名"
          name="route"
          defaultValue="payments-canary"
          required
          pattern="[a-z](?:[a-z0-9]|-){1,38}[a-z0-9]"
          hint="3 至 40 位小写字母、数字或短横线，以字母开头，不能以短横线结尾。"
        />
        <InputNumber
          label="候选路由权重（%）"
          name="weight"
          required
          value={weight}
          onChange={setWeight}
          min={0}
          max={100}
          step={1}
          error={!valid ? '请输入 0 至 100 之间的整数。' : undefined}
        />
        {valid && <Progress label="主路由剩余权重" value={100 - weight} />}
        {receipt && (
          <Notice tone="success" live="polite" title="已保存草稿">
            {receipt}
          </Notice>
        )}
      </Form>
    </div>
  )
}

const resources = [
  { name: 'payments-api', latency: 850, active: true },
  { name: 'auth-service', latency: 912, active: true },
  { name: 'payments-canary', latency: 730, active: false },
  { name: 'docs-site', latency: 450, active: true },
  { name: 'web-console', latency: 930, active: true },
]
export function QueryTable() {
  const filter = useRef<HTMLInputElement>(null)
  const [query, search] = useState(''),
    [page, jump] = useState(1)
  const [sort, order] = useState<SortOrder>({ key: 'latency', direction: 'ascending' })
  const visible = resources
    .filter((r) => r.name.includes(query.trim().toLowerCase()))
    .sort((a, b) => (a.latency - b.latency) * (sort.direction === 'ascending' ? 1 : -1))
  return (
    <Space vertical gap={16}>
      <Field
        type="search"
        ref={filter}
        label="筛选路由"
        placeholder="输入路由名"
        value={query}
        onChange={(e) => {
          search(e.target.value)
          jump(1)
        }}
      />
      <DataTable
        caption="预发布路由"
        rows={visible.slice((page - 1) * 3, page * 3)}
        rowKey={(row) => row.name}
        sort={sort}
        onSort={(next) => {
          order(next)
          jump(1)
        }}
        columns={[
          { key: 'name', label: '路由', rowHeader: true, cell: (row) => row.name },
          {
            key: 'active',
            label: '状态',
            cell: (row) => (
              <Status tone={row.active ? 'positive' : 'neutral'} label={row.active ? '已启用' : '已停用'} />
            ),
          },
          { key: 'latency', sortable: true, label: '延迟（ms）', align: 'end', cell: (row) => row.latency },
        ]}
        empty={
          <EmptyState
            title="没有符合条件的路由"
            action={
              <Button
                onClick={() => {
                  search('')
                  jump(1)
                  filter.current?.focus()
                }}
              >
                清空查询
              </Button>
            }
          />
        }
      />
      {visible.length > 0 && <Pagination total={visible.length} pageSize={3} page={page} onChange={jump} />}
    </Space>
  )
}

export function ResourceDetails() {
  return (
    <Card title="payments-primary" extra={<Status tone="positive" label="已启用" />}>
      <Space vertical gap={20}>
        <Descriptions
          label="当前配置"
          items={[
            { label: '项目', value: 'payments-api' },
            { label: '版本', value: 'v12' },
            { label: '当前流量', value: '85%' },
            { label: '环境', value: '预发布' },
          ]}
        />
        <Collapse title="查看版本记录">
          <Timeline
            label="路由变更"
            items={[
              { title: 'v11 · 主路由 100%', time: '12 月 21 日 10:35' },
              { title: 'v12 · 主路由 85%', time: '12 月 22 日 14:10', detail: '候选路由分配 15%。' },
            ]}
          />
        </Collapse>
      </Space>
    </Card>
  )
}

const artifacts = [
  { id: 'art_1704', type: 'report', title: '回归测试摘要', format: 'Markdown', detail: '186 个用例全部通过' },
  {
    id: 'art_1705',
    type: 'patch',
    title: '缓存失效补丁',
    format: 'Diff',
    detail: '涉及 2 个文件，共新增 18 行、删除 4 行',
  },
  {
    id: 'art_1706',
    type: 'report',
    title: '性能报告',
    format: 'JSON',
    detail: '第 95 百分位响应耗时下降 48 毫秒',
  },
]
export function ArtifactList() {
  const [filter, setFilter] = useState('all'),
    [active, setActive] = useState('')
  const item = artifacts.find((row) => row.id === active)
  return (
    <Space vertical gap={12}>
      <SegmentedControl
        label="产物类型"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: '全部' },
          { value: 'report', label: '报告' },
          { value: 'patch', label: '补丁' },
        ]}
      />
      <RecordList
        label="运行产物"
        items={artifacts
          .filter((row) => filter === 'all' || filter === row.type)
          .map((row) => ({
            id: row.id,
            title: row.title,
            description: row.id + ' · ' + row.format,
            action: (
              <Button size="sm" aria-label={'查看' + row.title} onClick={() => setActive(row.id)}>
                查看
              </Button>
            ),
          }))}
      />
      <Drawer title={item?.title ?? '产物详情'} open={!!item} onChange={() => setActive('')}>
        {item && (
          <Descriptions
            label="产物信息"
            columns={1}
            items={[
              { label: '产物编号', value: item.id },
              { label: '内容摘要', value: item.detail },
            ]}
          />
        )}
      </Drawer>
    </Space>
  )
}

export function EditableTable() {
  const [rows, setRows] = useState([
    { project: 'payments-api', limit: 4 },
    { project: 'web-console', limit: 8 },
  ])
  const [active, setActive] = useState(''),
    [draft, edit] = useState<number | null>(null),
    [notice, report] = useState('')
  const controls = useRef(new Map<string, HTMLButtonElement>())
  const valid = draft !== null && Number.isInteger(draft) && draft >= 1 && draft <= 16
  function finish(save: boolean) {
    if (save && !valid) return
    if (save) {
      setRows(rows.map((row) => (row.project === active ? { ...row, limit: draft! } : row)))
      report(active + ' 的并发上限已保存为 ' + draft)
    }
    setActive('')
    edit(null)
    requestAnimationFrame(() => controls.current.get(active)?.focus())
  }
  return (
    <div
      onKeyDown={(e) => {
        if (active && e.key === 'Escape') {
          e.preventDefault()
          finish(false)
        }
      }}
    >
      <DataTable
        caption="预发布项目配额"
        rows={rows}
        rowKey={(row) => row.project}
        columns={[
          { key: 'project', label: '项目', rowHeader: true, cell: (row) => row.project },
          {
            key: 'limit',
            label: '并发上限',
            cell: (row) =>
              active === row.project ? (
                <InputNumber
                  label="新上限"
                  min={1}
                  max={16}
                  value={draft}
                  onChange={edit}
                  error={valid ? undefined : '仅可填 1 至 16 的整数。'}
                />
              ) : (
                row.limit
              ),
          },
          {
            key: 'action',
            label: '操作',
            cell: (row) =>
              active === row.project ? (
                <Space>
                  <Button size="sm" variant="primary" disabled={!valid} onClick={() => finish(true)}>
                    保存
                  </Button>
                  <Button size="sm" onClick={() => finish(false)}>
                    取消
                  </Button>
                </Space>
              ) : (
                <Button
                  size="sm"
                  aria-label={'编辑 ' + row.project}
                  ref={(el) => {
                    if (el) controls.current.set(row.project, el)
                    else controls.current.delete(row.project)
                  }}
                  disabled={!!active}
                  onClick={(e) => {
                    const tr = e.currentTarget.closest('tr')
                    setActive(row.project)
                    edit(row.limit)
                    report('')
                    requestAnimationFrame(() => tr?.querySelector('input')?.focus())
                  }}
                >
                  编辑
                </Button>
              ),
          },
        ]}
      />
      <Message tone="success">{notice}</Message>
    </div>
  )
}
