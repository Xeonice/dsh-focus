import { pageContracts } from '../../component-manifest.json'
import { ExampleViewport } from './library/ExampleViewport'
import { FeedbackAction } from './Feedback'
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ComponentType,
} from 'react'
import { Icon, Link, Button, Dropdown, Notice, SelectField } from '@douglas-agent/kijun'
import { db, icons, sceneById, useGuide, useLinks, type Item } from './data'
import { Frame, Jump as More, Select } from './Scenes'
import { SyntaxCode } from './SyntaxCode'
import { referenceFor } from './reference'
import { modeFor } from './library/model'
import {
  CopyAction,
  DebugLink,
  ExampleAction,
  Jump,
  TokenRows,
  events,
  jumpTo,
  related,
} from './library/Parts'
import compositions from '../../.storybook/generated/compositions.json'
import * as composites from '../../.storybook/generated/playground/compositions'

export type Variation = { id: string; label: string }
export type DemoProps = {
  story: Variation
  render: (preview: ReactNode, code: string, read?: () => string, reset?: () => void) => ReactNode
}
export type Runtime = {
  variants: Variation[]
  Demo: ComponentType<DemoProps>
  properties?: (story: Variation) => ReactNode
}
const buttonStates = ['默认', '悬停', '聚焦', '按下', '加载', '禁用'] as const

function States() {
  return (
    <div className="ex-states" role="group" aria-label="主按钮状态示意">
      {buttonStates.map((v, i) => (
        <div key={v} className={'g-show-' + i}>
          <div inert>
            <Button variant="primary" loading={i === 4} disabled={i === 5}>
              创建任务
            </Button>
          </div>
          <span>{v}</span>
        </div>
      ))}
    </div>
  )
}

function Anatomy({ item }: { item: Item }) {
  return (
    <section className="g-sections">
      <h2 id="anatomy">结构与状态</h2>
      <ol className="g-parts">
        {item.anatomy.map((x, i) => (
          <li key={x}>
            <span>{i + 1}</span>
            {x}
          </li>
        ))}
      </ol>
      {item.name === 'Button' ? (
        <States />
      ) : (
        <div className="g-state-names">
          {item.states.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
      )}
    </section>
  )
}

function Usage({ item }: { item: Item }) {
  const checks = Object.entries(pageContracts.rules).filter(([, rule]) => rule.component === item.name)
  return (
    <section className="g-sections">
      <h2 id="usage">使用规则</h2>
      <div className="g-do">
        <div>
          <Icon name="Check" {...icons} />
          建议
        </div>
        <p>{item.guidance}</p>
      </div>
      <div className="g-do no">
        <div>
          <Icon name="X" {...icons} />
          避免
        </div>
        <p>{item.avoid}</p>
      </div>
      <div className="g-do keyboard" id="keyboard">
        <div>
          <Icon name="Settings2" {...icons} />
          键盘与读屏
        </div>
        <p>{item.keyboard}</p>
      </div>
      {checks.map(([id, rule]) => (
        <div key={id} className="g-do" data-rule={id}>
          <div>
            <Icon name="Check" {...icons} />
            页面验收
          </div>
          <section>
            <p>{rule.expect}</p>
            <p>{rule.fix}</p>
            <code>{id}</code>
          </section>
        </div>
      ))}
    </section>
  )
}

function PortableProps({ item }: { item: Item }) {
  return (
    <div className="g-props">
      {item.props?.map(([prop, type, desc]) => (
        <div key={prop}>
          <div>
            <code>{prop}</code>
            <small>{type}</small>
          </div>
          <span>{desc}</span>
        </div>
      ))}
    </div>
  )
}

function Sample({
  item,
  story,
  preview,
  code,
  read,
  reset,
}: {
  item: Item
  story: Variation
  preview: ReactNode
  code: string
  read?: () => string
  reset: () => void
}) {
  const [shown, toggle] = useState(false)
  const toolbar = useRef<HTMLDivElement>(null)
  const wasShown = useRef(false)
  useLayoutEffect(() => {
    // After collapsing a long sample the pinned bar returns to its original position.
    if (wasShown.current && !shown) toolbar.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    wasShown.current = shown
  }, [shown])
  const { notify } = useGuide()
  const recipe = item.kind === 'pattern'
  const route = recipe ? 'patterns/' + item.name : 'components/' + item.name + '/' + story.id
  return (
    <div data-example={story.id} className="ds-example">
      <div className={'ds-stage g-demo ' + (recipe ? 'fc-composition' : 'ex-' + item.name)}>
        <div className="fc-live">
          {['AppShell', 'QueuePage'].includes(item.name) ? (
            <ExampleViewport queueOnly={item.name === 'QueuePage'} title={story.label}>
              {preview}
            </ExampleViewport>
          ) : (
            preview
          )}
        </div>
      </div>
      <div ref={toolbar} className="fc-example ds-actions" role="group" aria-label={story.label + '示例操作'}>
        {shown && (
          <span className="rf-language" aria-hidden>
            TSX
          </span>
        )}
        <ExampleAction
          label={shown ? '收起代码' : '查看代码'}
          aria-expanded={shown}
          aria-controls={story.id + '-code'}
          onClick={() => toggle(!shown)}
        >
          <Icon name="Code2" size={16} />
        </ExampleAction>
        <CopyAction value={read ?? code} icon={<Icon name="Copy" size={16} />} />
        <CopyAction label="复制 Story ID" value={story.id} icon={<Icon name="Hash" size={16} />} />
        <span className="rf-separator" aria-hidden />
        <ExampleAction
          label="重置示例"
          onClick={() => {
            toggle(false)
            reset()
            notify('示例已重置')
          }}
        >
          <Icon name="RotateCcw" size={16} />
        </ExampleAction>
        <DebugLink route={route} />
        <FeedbackAction key={story.id} reference={story.id} compact />
      </div>
      <div
        id={story.id + '-code'}
        hidden={!shown}
        className="rf-source"
        role="region"
        aria-label={story.label + ' TSX 示例'}
      >
        {shown && (
          <pre>
            <SyntaxCode code={code} language="tsx" />
          </pre>
        )}
      </div>
    </div>
  )
}

function Recipe({ item }: { item: Item }) {
  const [generation, reset] = useState(0)
  const Demo = composites[item.name as keyof typeof composites]
  const id = item.storyId!
  return (
    <Sample
      item={item}
      story={{ id, label: item.title }}
      preview={<Demo key={generation} />}
      code={(compositions as Record<string, string>)[id]}
      reset={() => reset(generation + 1)}
    />
  )
}

function Demo({ item, story, runtime }: { item: Item; story: Variation; runtime: Runtime }) {
  const [generation, set] = useState(0)
  return (
    <runtime.Demo
      key={story.id}
      story={story}
      render={(preview, code, read, restore) => (
        <Sample
          item={item}
          story={story}
          preview={<Fragment key={generation}>{preview}</Fragment>}
          code={code}
          read={read}
          reset={() => {
            restore?.()
            set(generation + 1)
          }}
        />
      )}
    />
  )
}

function Domain({ item }: { item: Item }) {
  const { link, visit, product } = useLinks()
  const scene =
    item.name === 'CommandPalette'
      ? { ...sceneById('tasks'), id: 'command', path: 'tasks?palette=1', label: '全局搜索' }
      : sceneById(item.scene)
  const route = 'patterns/' + item.name
  const choices = db.components.filter((i) => i.kind !== 'react' && i.category !== '高级组合')
  return (
    <>
      <div className="rf-domain">
        <Select
          label="切换业务模式"
          value={item.name}
          opts={choices.map((i) => ({ label: i.title, value: i.name }))}
          onChange={(name) => visit('#/patterns/' + name)}
        />
        {item.kind === 'pattern' && (
          <div className="rf-links">
            <Link variant="inline" href={product(scene)} target="_blank" rel="noopener">
              打开原型 <Icon name="ArrowUpRight" size={14} />
            </Link>
            <DebugLink route={route} />
          </div>
        )}
      </div>
      {item.kind === 'contract' ? (
        <Notice title="扩展设计约定">该场景由业务方组合已有组件实现，当前包未导出同名组件。</Notice>
      ) : (
        <Frame scene={scene} />
      )}
      <div className="rf-links">
        {choices
          .filter((c) => c.category === item.category && c.name !== item.name)
          .map((c) => (
            <Link variant="inline" key={c.name} {...link('#/patterns/' + c.name)}>
              {c.title}
            </Link>
          ))}
      </div>
    </>
  )
}

// The Storybook Docs host supplies live CSF blocks and native controls. The
// portable export supplies compiled versions of those very same story renders.
export function Examples({ id, part, runtime }: { id: string; part?: string; runtime?: Runtime }) {
  const item = db.components.find((c) => c.name === id)!
  const entry = modeFor(id)
  const react = item.kind === 'react'
  const recipe = entry?.state === 'pattern'
  const { setPart, url, mode } = useGuide()
  const typeHref =
    (url ? './bundle/' : '../') +
    'dist/' +
    (id === 'KijunMark' ? 'mark' : 'index') +
    '.d.ts.html?theme=' +
    mode +
    '#' +
    id +
    'Props'
  const { link } = useLinks()
  const scene = sceneById(item.scene)
  const [all, expand] = useState(false)
  const variants = runtime?.variants ?? []
  const current = variants.find((v) => v.id === part) ?? variants[0]
  const others = variants.filter((v) => v !== current)
  const more = [...new Set([...(related[id] ?? []), ...(item.composeWith ?? [])])]
  const eventText =
    events[id] ??
    item.props
      ?.filter(([key]) => /^on[A-Z]/.test(key))
      .map(([key, , help]) => key + ' · ' + help)
      .join(' ')
  const route = (react ? 'components/' : 'patterns/') + id
  const ref = referenceFor(route).entry!
  const imports = 'import { ' + id + " } from '@douglas-agent/kijun'\nimport '@douglas-agent/kijun/kijun.css'"
  const select = (value: string) => setPart?.(value === variants[0]?.id ? undefined : value)
  useEffect(() => {
    expand(false)
  }, [id])
  return (
    <article className={'rf-reference ' + (recipe ? 'ds-recipe' : '')} data-reference={route}>
      <div className="g-eyebrow">
        <Link variant="inline" {...link('#/components')}>
          组件总览
        </Link>
        <Icon name="ChevronRight" size={13} />
        <span>{ref.section}</span>
        {item.ant && item.ant !== item.name && (
          <Link variant="inline" {...link('#/components/coverage')}>
            对应 {item.ant}
          </Link>
        )}
      </div>
      <header className="rf-heading">
        <h1 id="component-title">
          {item.name} <span>{item.title}</span>
        </h1>
        <div className="rf-links">
          {react ? (
            <CopyAction label="复制导入" value={imports} />
          ) : (
            <CopyAction label="复制标识" value={ref.canvas ?? ref.id} />
          )}
          {react && (
            <Link variant="inline" href={typeHref} target="_blank" rel="noopener noreferrer">
              类型声明 <Icon name="ArrowUpRight" size={14} />
            </Link>
          )}
          <div className="rf-toc">
            <Dropdown
              label="本页目录"
              items={[
                { value: 'example', label: '示例' },
                { value: 'anatomy', label: '结构与状态' },
                { value: 'usage', label: '使用规则' },
                { value: 'keyboard', label: '键盘与读屏' },
                ...(react ? [{ value: 'properties', label: '属性' }] : []),
                ...(react && eventText ? [{ value: 'events', label: '事件' }] : []),
                { value: 'tokens', label: '设计令牌' },
              ]}
              onSelect={jumpTo}
            />
          </div>
        </div>
      </header>
      <p className="rf-purpose">{item.purpose}</p>
      <div className="fc-details">
        <div id="example" className="fc-variants">
          {react && current ? (
            <SelectField label="示例" value={current.id} onChange={(e) => select(e.target.value)}>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </SelectField>
          ) : (
            <strong>{recipe ? '组合示例' : item.category}</strong>
          )}
          {others.length > 0 && (
            <Button
              size="sm"
              variant="quiet"
              onClick={() => expand(!all)}
              aria-expanded={all}
              aria-controls="more-examples"
            >
              {all ? '收起其他示例' : '全部示例'} <span>{variants.length}</span>{' '}
              {all ? <Icon name="ChevronUp" size={14} /> : <Icon name="ChevronDown" size={14} />}
            </Button>
          )}
        </div>
        {react && current && runtime ? (
          <Demo item={item} story={current} runtime={runtime} />
        ) : recipe ? (
          <Recipe item={item} />
        ) : (
          <Domain item={item} />
        )}
        <div id="more-examples" hidden={!all}>
          {all &&
            runtime &&
            others.map((v) => (
              <section key={v.id} className="rf-extra">
                <h3 id={'sample-' + v.id}>{v.label}</h3>
                <Demo item={item} story={v} runtime={runtime} />
              </section>
            ))}
        </div>
      </div>
      <div className="rf-links rf-context">
        {item.kind !== 'contract' && (
          <Link variant="inline" {...link('#/pages/' + scene.id, true)}>
            对照{scene.label}页面 <Icon name="ChevronRight" size={14} />
          </Link>
        )}
        <More
          small
          to={react ? '#/docs/04' : scene.admin ? '#/docs/06' : '#/docs/05'}
          label={react ? '完整组件规范' : scene.admin ? '后台与审计规范' : '运行与审批规范'}
        />
        {more.map((name) => (
          <Link variant="inline" key={name} {...link('#/components/' + name)}>
            {name}
          </Link>
        ))}
      </div>
      <Anatomy item={item} />
      <Usage item={item} />
      {react && (
        <>
          <section className="g-sections">
            <h2 id="properties">属性</h2>
            <div className="rf-imports">
              <pre>
                <SyntaxCode code={imports} language="tsx" />
              </pre>
              <CopyAction value={imports} label="复制导入代码" />
            </div>
            {(id === 'IconButton' || id === 'EmptyState' || id === 'Icon') && (
              <p className="rf-note">
                图标由 Kijun 的 Icon 提供，可用名称见 <code>Icon.names</code>。
              </p>
            )}
            {url && runtime?.properties && current ? (
              runtime.properties(current)
            ) : (
              <PortableProps item={item} />
            )}
          </section>
          {eventText && (
            <section className="g-sections">
              <h2 id="events">事件</h2>
              <p>{eventText}</p>
            </section>
          )}
        </>
      )}
      <section className="g-sections">
        <h2 id="tokens">设计令牌</h2>
        <p className="rf-note">依次显示浅色与深色取值。取值相同时只显示一次。</p>
        <TokenRows names={item.tokens} />
      </section>
      <footer className="rf-links rf-tail">
        <More to="#/tokens" label="全部设计令牌" />
        <Jump to="component-title">回到顶部</Jump>
      </footer>
    </article>
  )
}
