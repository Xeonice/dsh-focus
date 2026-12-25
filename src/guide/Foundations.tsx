import { useLayoutEffect, useState, type CSSProperties } from 'react'
import { Icon, Link, Field, Button, KijunMark, SegmentedControl, Status, Theme } from '@douglas-agent/kijun'
import { db, icons, tokens, useGuide, type Mode, type Token } from './data'
import { Heading, Jump, Select } from './Scenes'
import { sourceFor } from '../../stories/guidance'
import { CopyBlock } from './CopyBlock'

const modes: Mode[] = ['light', 'dark']
const names = ['浅色', '深色']
const colorGroups = [
  [
    '工作区表面',
    'bg-canvas',
    'bg-rail',
    'bg-surface',
    'bg-elevated',
    'bg-hover',
    'bg-subtle',
    'bg-tint',
    'bg-selected',
  ],
  [
    '文字与边界',
    'text-primary',
    'text-secondary',
    'text-muted',
    'text-faint',
    'border-subtle',
    'border-default',
    'border-control',
    'border-field',
  ],
  [
    '品牌与交互',
    'accent-mark',
    'accent-fg',
    'focus-ring',
    'action-primary-bg',
    'action-primary-hover',
    'action-primary-text',
    'queue-fill',
    'queue-ink',
  ],
  [
    '状态与数据',
    'success',
    'warn',
    'error',
    'agent-executing-fg',
    'agent-waiting-fg',
    'good-dot',
    'chart',
    'critical-bg',
  ],
  [
    '提示与差异',
    'bg-warn',
    'bg-error',
    'bg-positive',
    'positive-ink',
    'negative-ink',
    'info-ink',
    'code-surface',
    'code-text',
  ],
  [
    '代码语法',
    'syntax-keyword',
    'syntax-symbol',
    'syntax-attribute',
    'syntax-literal',
    'syntax-value',
    'syntax-comment',
    'syntax-punctuation',
  ],
]
const syntaxExample = sourceFor('kijun-spin--alternative', {})
function PairOfValues({ token }: { token: Token }) {
  const { copy } = useGuide()
  return (
    <>
      {modes.map((mode, i) => (
        <Button
          variant="quiet"
          className="g-value"
          key={mode}
          onClick={() => copy(token[mode])}
          title={'复制' + names[i] + '值 ' + token[mode]}
          aria-label={'复制' + token.name + ' 的' + names[i] + '值 ' + token[mode]}
        >
          {token.type === 'color' && <i style={{ background: token[mode] }} />}
          <code>{token.type === 'color' ? token[mode].toUpperCase() : token[mode]}</code>
        </Button>
      ))}
    </>
  )
}
function TokenRow({ token: t }: { token: Token }) {
  const { copy } = useGuide()
  return (
    <div className={'g-token' + (t.light === t.dark ? ' constant' : '')}>
      <div>
        <Button variant="quiet" className="g-var" onClick={() => copy('var(' + t.name + ')')}>
          <code>{t.name}</code>
          <Icon name="Copy" size={13} />
        </Button>
        <span>{t.description}</span>
      </div>
      {t.light === t.dark ? (
        <Button
          variant="quiet"
          className="g-value"
          title="复制两种主题的共用值"
          onClick={() => copy(t.light)}
        >
          <small>共用</small>
          {t.type === 'color' && <i style={{ background: t.light }} />}
          <code>{t.light}</code>
        </Button>
      ) : (
        <PairOfValues token={t} />
      )}
    </div>
  )
}
function TokenHeader() {
  return (
    <div className="g-token g-token-header">
      <span>CSS 变量与用途</span>
      <span>浅色</span>
      <span>深色</span>
    </div>
  )
}
function ExampleTheme({ mode }: { mode: Mode }) {
  const { url } = useGuide()
  return (
    <Theme className="g-palette-demo" mode={mode}>
      <div className="g-line">
        <span>
          <KijunMark width={20} height={18} />
          {mode === 'light' ? '浅色' : '深色'}
        </span>
        <span>
          <Status status="waiting_approval" />
        </span>
      </div>
      <div>
        <strong>修复支付回调的幂等性问题</strong>
        <small>payments-api · Code Agent</small>
        <Link
          variant="inline"
          className="g-preview-action"
          target="_blank"
          rel="noopener"
          href={
            url ? url('#/pages/approvals', mode, true) : 'index.html?theme=' + mode + '#/approvals/apr_312'
          }
        >
          审查请求 <Icon name="ArrowUpRight" size={15} />
        </Link>
      </div>
    </Theme>
  )
}
export function Colors() {
  const [part, select] = useState('palette')
  return (
    <article>
      <Heading title="色彩与主题" description="根据用途选色，切换主题时保持层级、状态和操作含义。">
        <SegmentedControl
          label="颜色视图"
          options={[
            { value: 'palette', label: '调色板' },
            { value: 'contrast', label: '对比度' },
          ]}
          value={part}
          onChange={select}
        />
      </Heading>
      <div className="g-palette-pair">
        {modes.map((m) => (
          <ExampleTheme key={m} mode={m} />
        ))}
      </div>
      {part === 'palette' ? (
        <>
          {colorGroups.map(([title, ...keys]) => (
            <section className="g-sections" key={title}>
              <div className="g-line">
                <h2>{title}</h2>
                {title === colorGroups[0][0] && <small>点击变量或色值复制</small>}
              </div>
              {keys[0] === 'syntax-keyword' ? (
                <div className="g-palette-pair">
                  {modes.map((mode, i) => (
                    <Theme key={mode} className="g-code-theme" mode={mode}>
                      <CopyBlock label={names[i] + ' · TSX'} code={syntaxExample} />
                    </Theme>
                  ))}
                </div>
              ) : (
                <div className="g-colorband" aria-hidden="true">
                  {keys.map((k) => (
                    <i key={k} style={{ background: 'var(--ah-' + k + ')' }} />
                  ))}
                </div>
              )}
              <TokenHeader />
              {keys.map((k) => (
                <TokenRow key={k} token={tokens.get('--ah-' + k)!} />
              ))}
            </section>
          ))}
          <section className="g-sections">
            <Jump to="#/tokens" label="查看全部设计令牌" />
          </section>
        </>
      ) : (
        <section className="g-sections">
          <div className="g-line">
            <h2>前景与背景对比度</h2>
            <Jump label="无障碍要求" to="#/docs/07" />
          </div>
          <p>
            按 sRGB 相对亮度计算。普通文本目标为 4.5∶1，重要非文本图形为 3∶1。覆盖 {db.contrast.length}{' '}
            组实色组合，按未舍入数值判断。透明叠层、交互状态与真实页面还需实测。
          </p>
          <div className="g-comparisons">
            {db.contrast.map((c) => (
              <div key={c.fg + c.bg} className="g-ratio">
                <div>
                  <code>{c.fg}</code>
                  <small>{c.bg}</small>
                </div>
                {modes.map((m, i) => (
                  <span key={m}>
                    <i
                      aria-hidden="true"
                      style={{ background: tokens.get(c.bg)![m], color: tokens.get(c.fg)![m] }}
                    >
                      {c.min === 3 ? <Icon name="Check" {...icons} /> : 'Aa'}
                    </i>
                    {names[i]} {c[m].toFixed(2)}∶1
                  </span>
                ))}
                <small>≥ {c.min}∶1</small>
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
const family = (t: Token) =>
  t.id.startsWith('recipe')
    ? 'recipe'
    : t.id.startsWith('component')
      ? 'component'
      : t.type === 'color'
        ? 'color'
        : t.type === 'dimension'
          ? 'dimension'
          : t.type === 'duration'
            ? 'duration'
            : 'other'
export function Tokens({ selected }: { selected?: string }) {
  const { setPart } = useGuide()
  const [text, setText] = useState(selected || '')
  useLayoutEffect(() => {
    // Preserve partial input locally. Only a registered token name can be
    // shared between hosts or included in a URL.
    setText((current) => selected ?? (tokens.has(current) ? '' : current))
  }, [selected])
  function write(next: string) {
    setText(next)
    const token = tokens.get(next)?.name
    if (token || tokens.has(text)) setPart?.(token)
  }
  const [key, set] = useState('all')
  const choice = [
    ['all', '全部类型'],
    ['color', '语义色彩'],
    ['dimension', '布局与字号'],
    ['duration', '动效时间'],
    ['component', '组件令牌'],
    ['recipe', 'CSS 组合值'],
    ['other', '字体、行高与层级'],
  ]
  const rows = db.tokens.filter(
    (t) =>
      (key === 'all' || family(t) === key) &&
      [t.name, t.id, t.light, t.dark, t.description]
        .join(' ')
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  )
  const focus = tokens.get(text)
  return (
    <article>
      <Heading
        title="设计令牌"
        description={'共 ' + db.tokens.length + ' 项公开变量。点击变量复制 var()，点击值复制实际内容。'}
      >
        <Jump to="#/docs/02" label="命名与使用规则" />
      </Heading>
      <div className="g-tokenbar">
        <div className="g-filter">
          <Field
            label="查找令牌"
            type="search"
            placeholder="搜索名称、用途或色值"
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        </div>
        <Select
          label="令牌类型"
          opts={choice.map(([value, label]) => ({ value, label }))}
          value={key}
          onChange={set}
        />
        <span role="status">{rows.length} 项</span>
        {(text || key !== 'all') && (
          <Button
            size="sm"
            variant="quiet"
            onClick={() => {
              write('')
              set('all')
            }}
          >
            清除
          </Button>
        )}
      </div>
      {focus && rows.includes(focus) && (
        <div className="g-alias">
          <span>{focus.id}</span>
          <Icon name="ArrowRight" size={15} />
          <code>{focus.lightRef || focus.type}</code>
          {focus.lightRef !== focus.darkRef && <span>深色 · {focus.darkRef || focus.type}</span>}
        </div>
      )}
      {rows.length ? (
        <>
          <TokenHeader />
          {rows.map((t) => (
            <TokenRow key={t.name} token={t} />
          ))}
        </>
      ) : (
        <p className="g-nothing">未找到令牌，请换一个名称或清除筛选。</p>
      )}
    </article>
  )
}
const samples = [
  ['metric', '2,810 ms', '聚合数值'],
  ['title', '修复支付回调的幂等性问题', '首页对象标题'],
  ['detail', '优化控制台首屏加载速度', '执行详情标题'],
  ['form', '新增路由', '表单标题'],
  ['list', '任务队列', '列表标题'],
  ['section', '执行摘要', '检查面板分区'],
  ['label', '变更详情', '字段分组'],
  ['body', '18 项并发测试已通过，等待批准生产库索引变更。', '正文与队列'],
  ['control', '提交审核', '常规按钮'],
  ['meta', 'Code Agent · payments-api', '辅助说明'],
  ['caption', '1 分钟前 · 35%', '时间与摘要'],
  ['micro', '后台', '导航短标签'],
]
export function Typography() {
  const { url } = useGuide()
  const [size, set] = useState('18')
  const { copy } = useGuide()
  return (
    <article>
      <Heading title="排版与图标" description="系统字体承载信息层级，等宽字体区分机器标识和代码。">
        <Jump label="基础规范" to="#/docs/02" />
      </Heading>
      <div className="g-types">
        <div>
          <b>任务 Aa</b>
          <span>SF Pro · 苹方 · 微软雅黑 · 思源黑体</span>
          <code>--ah-font-sans</code>
        </div>
        <div>
          <b>Ag 018</b>
          <span>Geist Mono · SFMono · Consolas</span>
          <code>--ah-font-mono</code>
        </div>
      </div>
      <section className="g-sections">
        <div className="g-line">
          <h2>字号层级</h2>
          <small>点击例句复制字号变量</small>
        </div>
        {samples.map(([type, sample, usage], i) => {
          const prop = '--ah-type-' + type
          const weight = i < 7 ? 600 : i === 8 ? 500 : 400
          return (
            <Button
              variant="quiet"
              className="g-type-row"
              key={type}
              onClick={() => copy('var(' + prop + ')')}
            >
              <span>
                <b>{usage}</b>
                <code>
                  {tokens.get(prop)!.light} / {weight}
                </code>
              </span>
              <span
                style={{
                  fontSize: 'var(' + prop + ')',
                  fontWeight: weight,
                  lineHeight: i < 7 ? 1.3 : 1.5,
                  letterSpacing: i < 5 ? '-.035em' : 'normal',
                }}
              >
                {sample}
              </span>
              <code>{type}</code>
            </Button>
          )
        })}
      </section>
      <section className="g-sections">
        <div className="g-line">
          <h2>线性图标</h2>
          <SegmentedControl
            label="图标尺寸"
            value={size}
            onChange={set}
            options={['14', '16', '18', '20'].map((s) => ({ label: s + ' px', value: s }))}
          />
        </div>
        <p>
          使用 Kijun 的 Icon。旁边已有文字时省略 label，单独表达含义时填写名称。点击图标可复制当前尺寸的 TSX。
        </p>
        <div className="g-glyphs">
          {Icon.names.map((name) => (
            <Button
              variant="quiet"
              key={name}
              onClick={() =>
                copy(`import { Icon } from '@douglas-agent/kijun'\n\n<Icon name="${name}" size={${size}} />`)
              }
            >
              <Icon name={name} size={+size} />
              <small>{name}</small>
            </Button>
          ))}
        </div>
      </section>
      <section className="g-sections">
        <div className="g-line">
          <h2>品牌标记</h2>
          <Jump to="#/components/KijunMark" label="使用 KijunMark" />
        </div>
        <div className="g-wordmark">
          {modes.map((m, i) => (
            <Theme key={m} mode={m}>
              <KijunMark variant="wordmark" label="Kijun" width={91} height={38} />
              <small>{names[i]}</small>
            </Theme>
          ))}
        </div>
        <p>收起侧栏只显示 K 图形。桌面应用和规范站使用 67 × 28 px 的完整字标，窄屏阅读版使用 58 × 24 px。字标已包含首字母，周边留空至少 6px。</p>
        <div className="g-toolrow g-brand-links">
          {[
            ['wordmark-light', '浅底字标'],
            ['wordmark-dark', '深底字标'],
            ['mark-light', '浅底标记'],
            ['mark-dark', '深底标记'],
            ['mark-inverse', '单色反白'],
          ].map(([suffix, label]) => (
            <Link
              variant="inline"
              key={suffix}
              href={(url ? './bundle/dist/' : '../dist/') + 'kijun-' + suffix + '.svg'}
              download
            >
              {label} · SVG
            </Link>
          ))}
        </div>
      </section>
    </article>
  )
}

const layers = [
  'behind',
  'content',
  'raised',
  'sticky',
  'nav-mask',
  'nav',
  'menu',
  'mask',
  'dialog',
  'toast',
  'tooltip',
]
export function Layout() {
  const [play, again] = useState(0)
  const [viewport, resize] = useState('1440')
  const { copy } = useGuide()
  const width = +viewport
  const stack = width <= 950
  const rail = width <= 800 ? 0 : 60
  const queue = Math.min(370, Math.max(300, Math.round(width * 0.24)))
  const panel = width - rail - (stack ? 0 : queue)
  return (
    <article>
      <Heading
        title="布局与动效"
        description="导航、对象和证据分区清楚。窗口变窄时，按阅读顺序收起辅助区域。"
      >
        <Jump label="页面布局规范" to="#/docs/03" />
      </Heading>
      <section className="g-layout">
        <div className="g-line">
          <h2>首页分栏</h2>
          <SegmentedControl
            label="视口宽度"
            value={viewport}
            onChange={resize}
            options={['1440', '1024', '950', '800', '390'].map((value) => ({ value, label: value }))}
          />
        </div>
        <div
          className={'g-blueprint' + (stack ? ' stack' : '')}
          style={
            { '--rail': (rail / width) * 100 + '%', '--queue': (queue / width) * 100 + '%' } as CSSProperties
          }
        >
          {!!rail && (
            <div className="bp-rail">
              <KijunMark width={20} height={18} />
              <small>60</small>
            </div>
          )}
          <div className="bp-head">顶栏 · {rail ? 56 : 52} px</div>
          <div className="bp-index">队列 · {stack ? width - rail : queue} px</div>
          <div className="bp-panel">
            内容区 · {panel} px<small>包含面板外边距</small>
          </div>
        </div>
        <p>
          {stack
            ? rail
              ? '导航轨保留，队列移至面板上方。'
              : '导航收进不透明的抽屉。遮罩只覆盖抽屉外的内容。'
            : '导航轨 60px，首页队列宽度按视口的 24% 计算，限制在 300 到 370px。'}{' '}
          数值按最接近的整数像素展示。
        </p>
      </section>
      <section className="g-sections">
        <h2>间距与圆角</h2>
        <p>常用布局以 4px 为基准。组件内部允许 2px 细调。点击标本复制变量。</p>
        <div className="g-spaces">
          {[2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64].map((v) => (
            <Button variant="quiet" key={v} onClick={() => copy('var(--ah-space-' + v + ')')}>
              <i style={{ height: v }} />
              {v}
            </Button>
          ))}
        </div>
        <div className="g-radii">
          {['control-radius', 'radius-item', 'radius', 'radius-detail', 'radius-panel', 'radius-action'].map(
            (v, i) => (
              <Button variant="quiet" key={v} onClick={() => copy('var(--ah-' + v + ')')}>
                <i style={{ borderRadius: 'var(--ah-' + v + ')' }} />
                {['字段', '图标入口', '队列', '详情', '检查面板', '操作'][i]}
                <small>{tokens.get('--ah-' + v)!.light}</small>
              </Button>
            ),
          )}
        </div>
      </section>
      <section className="g-sections">
        <h2>投影与层级</h2>
        <div className="g-shadows">
          {['shadow', 'panel-shadow', 'floating', 'popup'].map((name, i) => (
            <Button
              variant="quiet"
              key={name}
              style={{ boxShadow: 'var(--ah-' + name + ')' }}
              onClick={() => copy('var(--ah-' + name + ')')}
            >
              {['控件', '检查面板', '菜单', '对话框'][i]}
            </Button>
          ))}
        </div>
        <div className="g-layers">
          {layers.map((n) => {
            const t = tokens.get('--ah-layer-' + n)!
            return (
              <div key={n}>
                <code>{t.light}</code>
                <span>{t.description}</span>
              </div>
            )
          })}
        </div>
        <p>层级值只在同一堆叠上下文中比较。原生模态对话框由浏览器置于顶层，相关反馈留在对话框内。</p>
      </section>
      <section className="g-sections">
        <div className="g-line">
          <h2>过渡节奏</h2>
          <Button size="sm" onClick={() => again(play + 1)}>
            <Icon name="Play" size={14} />
            播放
          </Button>
        </div>
        <p>聚焦指示即时出现。开启减少动态效果时直接显示终态。</p>
        <div key={play} className={play ? 'g-motion play' : 'g-motion'}>
          {['fast', 'normal', 'panel', 'slow'].map((n) => {
            const t = tokens.get('--ah-motion-' + n)!
            return (
              <div key={n}>
                <span>{t.description}</span>
                <div>
                  <i style={{ animationDuration: t.light }} />
                </div>
                <code>{t.light}</code>
              </div>
            )
          })}
        </div>
      </section>
      <section className="g-sections">
        <Jump label="查看组成分栏的组件" to="#/components/SplitView" />
      </section>
    </article>
  )
}
