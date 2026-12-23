import { useLayoutEffect, useState } from 'react'
import { Icon, Link, Button, DataTable, EmptyState, Field, SegmentedControl, SelectField } from '@douglas-agent/kijun'
import { coverage, records, groupNames, isMatch, labels, toEntry, type RecordEntry } from './model'
import { Specimen } from './Specimen'

import { useLinks } from '../data'
const totals = records.filter((c) => c.kind === 'react').length
const bindings = coverage.rows.filter((r) => r.status === 'existing').length
const added = coverage.rows.filter((r) => r.status === 'new' || r.status === 'migration').length
const proCount = records.length - totals
const groupNotes: Record<string, string> = {
  'Kijun 专用': '补充工作台与治理场景中的高频操作。',
  高级组合: '由公开组件组合，在应用中接入查询、校验和保存逻辑。',
}
const views = [
  { label: '组件预览', value: 'overview' },
  { label: 'Ant Design 对照', value: 'coverage' },
]
function Entry({ item }: { item: RecordEntry }) {
  const { link } = useLinks()
  const target = toEntry(item)
  return (
    <div className="fc-tile">
      <div className="fc-stage" inert aria-hidden="true" data-name={item.name}>
        <div>
          <Specimen name={item.name} />
        </div>
      </div>
      <div className="fc-title">
        <Link variant="inline" {...link(target)} className="fc-doc-link">
          <strong>{item.name}</strong>
          <span>{item.title}</span>
        </Link>
        <Icon name="ChevronRight" size={15} />
      </div>
    </div>
  )
}

// Changing tabs selects a different Docs page in Storybook. Pass the active
// filter to that next render without sending search text to storage or URLs.
let switching: { view: string; query: string; group: string; status: string } | undefined
export function Gallery({ initial, onView }: { initial: string; onView: (mode: string) => void }) {
  const { link } = useLinks()
  const from = switching?.view === initial ? switching : undefined
  const [query, set] = useState(from?.query ?? ''),
    [group, choose] = useState(from?.group ?? ''),
    [status, filter] = useState(from?.status ?? '')
  useLayoutEffect(() => {
    switching = undefined
  }, [initial])
  const comparison = initial === 'coverage'
  const matches = records.filter(
    (item) =>
      (!group || item.group === group) &&
      (!status || item.state === status || (status === 'new' && item.state === 'migration')) &&
      isMatch(item, query),
  )
  const types =
    (!group || group === '其他') &&
    (!status || status === 'types') &&
    query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((term) => 'util getprops getprop getref 工具类 类型工具 属性 引用'.includes(term))
  const total = matches.length + (types && comparison ? 1 : 0)
  const clear = () => {
    set('')
    choose('')
    filter('')
  }
  function change(view: string) {
    if (view === initial) return
    switching = { view, query, group, status: view !== 'coverage' && status === 'types' ? '' : status }
    if (switching.status !== status) filter('')
    onView(view)
  }
  const utilLink = link('#/docs/11')
  return (
    <section className="fc-library sb-unstyled" aria-label="组件目录">
      <header className="fc-intro">
        <h1>{comparison ? 'Ant Design 对照' : '组件总览'}</h1>
        <p>
          {comparison ? (
            <>
              按 Ant Design {coverage.edition} 的 {coverage.rows.length} 个基础条目核对。原有 {bindings}{' '}
              项，1.3 版补齐 {added} 个组件和一组类型工具。另列 {totals - bindings - added} 个 Kijun
              专用组件和 {proCount} 个高级组合。按用途对应，属性以 Kijun 为准。
            </>
          ) : (
            <>
              工作台与管理后台共用 {totals} 个 React 组件和 {proCount}{' '}
              个高级组合。选择组件查看交互示例、使用规则与代码。
            </>
          )}
        </p>
      </header>
      <div className="fc-tools">
        <div className="fc-query">
          <Icon name="Search" size={16} />
          <Field
            label="筛选组件"
            type="search"
            placeholder="搜索名称、用途或 Ant 名称"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </div>
        <SelectField label="组件分类" value={group} onChange={(e) => choose(e.target.value)}>
          <option value="">全部分类</option>
          {groupNames.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </SelectField>
        <SelectField label="对照范围" value={status} onChange={(e) => filter(e.target.value)}>
          <option value="">全部范围</option>
          <option value="new">1.3 新增</option>
          <option value="existing">原有对应</option>
          <option value="kijun">Kijun 专用</option>
          <option value="pattern">高级组合</option>
          {comparison && <option value="types">类型工具</option>}
        </SelectField>
        <SegmentedControl
          label="目录视图"
          options={views}
          value={comparison ? 'coverage' : 'overview'}
          onChange={change}
        />
      </div>
      <div className="fc-line">
        <span role="status">
          {query || group || status
            ? '找到 ' + total + ' 项'
            : comparison
              ? '按用途对应 · 含迁移说明'
              : '按使用场景分类'}
        </span>
        {query || group || status ? (
          <Button size="sm" variant="quiet" onClick={clear}>
            重置筛选
          </Button>
        ) : (
          <Link variant="inline" {...utilLink}>
            覆盖说明与类型工具 <Icon name="ChevronRight" size={14} />
          </Link>
        )}
      </div>
      {total === 0 && (
        <EmptyState title="没有匹配的组件" action={<Button onClick={clear}>清空筛选</Button>}>
          可以尝试中文名称、Ant 组件名或 Kijun 的导出名。
        </EmptyState>
      )}
      {!total && types && !comparison && <Button onClick={() => change('coverage')}>查看类型工具</Button>}
      {groupNames.map((groupName) => {
        const rows = matches.filter((it) => it.group === groupName)
        const showTypes = groupName === '其他' && types && comparison
        if (!rows.length && !showTypes) return null
        return (
          <section key={groupName} className="fc-group">
            <div className="fc-group-title">
              <h2>{groupName}</h2>
              <span>{rows.length + (showTypes ? 1 : 0)}</span>
            </div>
            {groupNotes[groupName] && <p>{groupNotes[groupName]}</p>}
            {comparison ? (
              rows.length > 0 && (
                <DataTable
                  caption={groupName + ' · 组件对照'}
                  rows={rows}
                  rowKey={(r) => r.name}
                  columns={[
                    {
                      key: 'ant',
                      label: 'Ant Design',
                      rowHeader: true,
                      cell: (r) => (
                        <>
                          <span className="fc-mini-label" aria-hidden="true">
                            Ant Design
                          </span>
                          {r.ant || '—'}
                          {r.state === 'migration' && <small>已废弃</small>}
                        </>
                      ),
                    },
                    {
                      key: 'kijun',
                      label: 'Kijun',
                      cell: (r) => (
                        <>
                          <span className="fc-mini-label" aria-hidden="true">
                            Kijun
                          </span>
                          <Link variant="inline" {...link(toEntry(r))}>
                            {r.name}
                            <small>{r.title}</small>
                          </Link>
                        </>
                      ),
                    },
                    { key: 'coverage', label: '对应方式', cell: (r) => labels[r.state] },
                    { key: 'scope', label: '适用范围', cell: (r) => r.purpose },
                  ]}
                  empty={null}
                />
              )
            ) : (
              <div className="fc-cards">
                {rows.map((item) => (
                  <Entry key={item.name} item={item} />
                ))}
              </div>
            )}
            {showTypes && (
              <div className="fc-util">
                <strong>Util · 类型工具</strong>
                <span>GetProps、GetProp、GetRef 通过 import type 导入。</span>
                <Link variant="inline" {...utilLink}>
                  查看 TSX 用法
                </Link>
              </div>
            )}
          </section>
        )
      })}
      {comparison && (
        <p className="fc-reference">
          核对基准为{' '}
          <Link variant="inline" href={coverage.source} target="_blank" rel="noopener">
            Ant Design 组件总览 <Icon name="ArrowUpRight" size={14} />
          </Link>
          ，高级组合单列。List 使用 RecordList 迁移，大量定高记录使用 VirtualList。
        </p>
      )}
    </section>
  )
}
