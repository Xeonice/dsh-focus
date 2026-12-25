import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Button, DataTable, KijunMark, Link, SegmentedControl } from '@douglas-agent/kijun'
import '@douglas-agent/kijun/kijun.css'
import './report.css'

const data = JSON.parse(document.getElementById('benchmark').textContent)
const { reviews, summary, plan, lock, notes } = data
const slots = Object.keys(reviews)
const rounds = reviews.A.map((d) => String(d.round))
const options = (items) =>
  items.map((i) => (typeof i === 'string' ? { value: i, label: i } : { value: i[0], label: i[1] }))
const fallback = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
const select = (slot, n) => reviews[slot][Number(n) - 1]
const group = (key) => (key[0] === 'V' ? '视觉' : key[0] === 'I' ? '交互' : '复用与验收')
const score = (n) =>
  Number(n)
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1')
const duration = (seconds) =>
  Math.floor(Math.round(seconds) / 60) + ' 分 ' + String(Math.round(seconds) % 60).padStart(2, '0') + ' 秒'
const links = (list) => (
  <nav className="refs">
    {list
      .filter((item) => item[0])
      .map(([href, label]) => (
        <Link key={href} href={href} variant="inline">
          {label}
        </Link>
      ))}
  </nav>
)
const relation = (slot, round) => {
  if (Number(round) === 1) return '首稿'
  const current = select(slot, round),
    prev = select(slot, Number(round) - 1)
  if (current.ui !== prev.ui) return '页面源码有变更'
  return '页面源码沿用上轮'
}
function Figure({ slot, n, view, setRound }) {
  const d = select(slot, n),
    file = d.images[view],
    s = summary[slot]
  return (
    <article className="side">
      <div className="line">
        <h2>
          {slot} 组 <small>五轮加权 {score(s.weighted)}</small>
        </h2>
        {d.executable && (
          <div className="line">
            {d.recording && (
              <Link href={d.recording} variant="inline">
                看录屏
              </Link>
            )}
            <Link href={d.materials + '/page.html'} variant="secondary" size="sm">
              打开 {slot} · R{n}
            </Link>
          </div>
        )}
      </div>
      <div className="shot">
        {file ? (
          <Link variant="block" className="picture" href={file}>
            <img src={file} alt={slot + ' 组第 ' + n + ' 稿 ' + view + ' 实拍，打开原图'} />
          </Link>
        ) : (
          <p>本稿没有这一状态的实拍，详见下方验收记录。</p>
        )}
      </div>
      <div className="line choice">
        <SegmentedControl
          label={slot + ' 组轮次'}
          options={options(rounds.map((i) => [i, 'R' + i]))}
          value={n}
          onChange={setRound}
        />
        <strong>
          {d.points} <small>/ 100</small>
        </strong>
      </div>
      <div className="line muted">
        <span>{relation(slot, n)}</span>
        <span>
          视觉 {d.breakdown.V}　交互 {d.breakdown.I}　复用与验收 {d.breakdown.C}
        </span>
      </div>
    </article>
  )
}
function Matrix() {
  const cols = [
    { key: 'name', label: '维度', rowHeader: true, cell: (r) => r.name },
    ...rounds.map((n, i) => ({
      key: n,
      label: 'R' + n + ' · ' + plan.weights[i] + '%',
      align: 'right',
      cell: (r) => r.row[i],
    })),
    { key: 'sum', label: '五轮加权', align: 'right', cell: (r) => <strong>{r.total}</strong> },
  ]
  const rows = slots.map((slot) => ({
    name: slot + ' 组',
    row: summary[slot].scores,
    total: score(summary[slot].weighted),
  }))
  return (
    <div className="table">
      <DataTable caption="五轮成绩与权重" rowKey={(r) => r.name} columns={cols} rows={rows} responsive />
    </div>
  )
}
function Scoring({ a, b }) {
  const [mode, setMode] = useState('miss')
  const drafts = [a, b]
  const rows = Object.keys(plan.scoring).map((key) => ({
    key,
    rule: plan.scoring[key][1],
    max: plan.scoring[key][0],
  }))
  const cols = [
    { key: 'key', label: '维度', rowHeader: true, cell: (r) => r.key + ' · ' + group(r.key) },
    { key: 'rule', label: '检查项', cell: (r) => r.rule },
    ...drafts.map((d) => ({
      key: d.slot,
      label: d.slot + ' · R' + d.round,
      align: 'right',
      cell: (r) => {
        const x = d.items[r.key]
        return (
          <span className={x.failures.length ? 'fail' : undefined}>
            {x.earned} / {x.max}
          </span>
        )
      },
    })),
  ]
  const missed = rows.filter((r) => drafts.some((d) => d.items[r.key].failures.length))
  return (
    <section>
      <div className="line">
        <h2>逐项核对</h2>
        <SegmentedControl
          label="得分筛选"
          options={options([
            ['miss', '仅失分项'],
            ['all', '全部检查项'],
          ])}
          value={mode}
          onChange={setMode}
        />
      </div>
      {missed.length || mode === 'all' ? (
        <div className="table">
          <DataTable
            caption="同一检查逐稿核对"
            rowKey={(r) => r.key}
            columns={cols}
            rows={mode === 'all' ? rows : missed}
            responsive
          />
        </div>
      ) : (
        <p className="note">这两稿的 17 项检查均通过。人工复核和业务观察另列。</p>
      )}
      {!!missed.length && (
        <div className="pair">
          {drafts.map((d) => (
            <div key={d.slot}>
              <h3>
                {d.slot} 组 · R{d.round}
              </h3>
              {missed.map(
                (r) =>
                  d.items[r.key].failures.length > 0 && (
                    <p className="reason" key={r.key}>
                      <b>{r.key}　</b>
                      {d.items[r.key].failures.join('，')}
                    </p>
                  ),
              )}
              {d.points === 100 && <p>本稿通过全部计分项。</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
function Trace({ d }) {
  const [filter, setFilter] = useState('全部')
  const hits = d.operations.filter((op) => filter === '全部' || op.category === filter)
  const browser = d.browser
  const facts = d.facts
  return (
    <div key={d.slot + d.round}>
      <p>
        会话 <code>{d.session}</code>　{d.operations.length} 次工具操作　
        {duration((Date.parse(d.end) - Date.parse(d.start)) / 1000)}
        {browser.report
          ? '　自测 ' + browser.passed + ' / ' + (browser.passed + browser.failed)
          : '　未留存当轮浏览器报告'}
      </p>
      {links([
        [d.snap + '/prompt.txt', '原始题目'],
        [d.selfReview && d.snap + '/project/review/R' + d.round + '.md', 'Agent 自查'],
        [d.snap + '/response.md', '本轮答复'],
        [d.snap + '/changes.diff', '修订差分'],
        [d.snap + '/files.json', '文件指纹'],
        [d.snap + '/events.ndjson', '完整事件流'],
        [d.snap + '/seal.json', '封稿记录'],
        [browser.report && d.snap + '/' + browser.report, '自测报告'],
        [d.executable && d.materials + '/measured.json', '独立实测'],
        [d.materials + '/grade.json', '评分明细'],
      ])}
      <div className="pair info">
        <div>
          <h3>验收范围</h3>
          {Object.entries(d.cross).map(([k, v]) => (
            <p key={k}>
              {k} ·{' '}
              {v.states -
                v.visual.map((x) => x.split(' · ')[0]).filter((s, i, a) => a.indexOf(s) === i).length}
              /{v.states} 个首屏，{v.interactions - v.failed.length}/{v.interactions} 条交互路径
              {!!(v.visual.length + v.failed.length) && (
                <span className="fail">　需复查 {[...v.visual, ...v.failed].join('、')}</span>
              )}
            </p>
          ))}
          <p>
            Chrome 扫描中，axe 有 {d.incomplete} 个节点需人工判断，文本采样有 {d.unresolved}{' '}
            处未判定。同一处可能多次出现。
          </p>
        </div>
        <div>
          <h3>过程与业务观察</h3>
          <p>
            {d.selfReview ? '有自查记录' : '缺自查记录'}。
            {d.afterCheckEdits.length ? '正式检查后仍有代码修改，须核对日志。' : '复验后未观察到再次改码。'}
            {d.missing.length ? '最后写入后未单独观察到 ' + d.missing.join('、') + '。' : ''}
          </p>
          {facts && (
            <p>
              首屏 {facts.rows} 条记录。{facts.initial ? '首条详情匹配。' : '首条详情需核对。'}
              {facts.lastLine ? '日志末行已渲染。' : '未检测到日志末行。'}
              {facts.feedback?.length
                ? '确认后可见“' + facts.feedback.join(' · ').slice(0, 140) + '”。'
                : '确认回执另需核对。'}
            </p>
          )}
        </div>
      </div>
      <div className="line">
        <h3>工具调用 · {hits.length}</h3>
        <SegmentedControl
          label="按操作筛选"
          options={options(['全部', '检索', '命令', '写入', '异常'])}
          value={filter}
          onChange={setFilter}
        />
      </div>
      <ol className="trace">
        {hits.map((op, i) => (
          <li key={i}>
            <span className="meta">
              #{op.step}
              <br />
              {op.at.slice(11, 19)} UTC
            </span>
            <div className="entry">
              <div className="line">
                <strong className={op.category === '异常' ? 'fail' : undefined}>
                  {op.name}　{op.status}
                  {op.code != null ? ' · 退出码 ' + op.code : ''}
                </strong>
                {op.media && <Link href={op.media}>查看实拍</Link>}
                {op.output && <Link href={d.snap + '/' + op.output}>查看输出</Link>}
              </div>
              <pre>{op.subject}</pre>
              {!!op.changed.length && (
                <div className="refs">
                  {op.changed.map((path) => (
                    <span key={path}>观察到变更　{path}</span>
                  ))}
                </div>
              )}
              {op.raw && <Link href={op.raw}>完整命令输出</Link>}
            </div>
          </li>
        ))}
      </ol>
      {!hits.length && <p>该分类没有工具调用。</p>}
    </div>
  )
}
function App() {
  const [a, setA] = useState(rounds.at(-1)),
    [b, setB] = useState(rounds.at(-1))
  const [handle, setHandle] = useState('A'),
    [mode, setMode] = useState(fallback)
  const [scene, setScene] = useState('1440')
  const subject = handle === 'A' ? select('A', a) : select('B', b)
  const view = Number(scene) ? mode + '-' + scene : scene
  const change = (value) => {
    document.documentElement.dataset.theme = value
    setMode(value)
  }
  return (
    <main>
      <header className="line top">
        <div className="brand">
          <KijunMark variant="wordmark" label="Kijun" />
          <span>设计规范验证</span>
        </div>
        <div className="line">
          <span className="muted">候选版 {lock.version}</span>
          <SegmentedControl
            label="报告与首屏主题"
            options={options([
              ['light', '浅色'],
              ['dark', '深色'],
            ])}
            value={mode}
            onChange={change}
          />
        </div>
      </header>
      <div className="line intro">
        <div>
          <h1>
            部署记录 <small>同题独立验证</small>
          </h1>
          <p>
            Antigravity {lock.cli}　·　{plan.model}　·　{plan.effort}　·　两组各 {plan.rounds} 轮
          </p>
        </div>
        <div className="line">
          <Button
            size="sm"
            onClick={() => {
              setA('1')
              setB('1')
            }}
          >
            对比首稿
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setA(rounds.at(-1))
              setB(rounds.at(-1))
            }}
          >
            对比末稿
          </Button>
        </div>
      </div>
      {notes.lead && <p className="keynote">{notes.lead}</p>}
      <div className="line views">
        <SegmentedControl
          label="查看实拍"
          options={options(
            plan.viewports
              .map(([n]) => [String(n), String(n)])
              .concat([
                ...(select('A', a).images.back && select('B', b).images.back ? [['back', '返回队列']] : []),
                ['drawer', '导航抽屉'],
                ['dialog', '确认弹窗'],
              ]),
          )}
          value={scene}
          onChange={setScene}
        />
        <span className="muted">
          {Number(scene)
            ? '单位为 CSS px，点击实拍看原图'
            : scene === 'back'
              ? '详情滚到底后按 Shift+Tab，再按 ↑'
              : '展开态取浅色交互实拍'}
        </span>
      </div>
      <div className="pair">
        <Figure slot="A" n={a} setRound={setA} view={view} />
        <Figure slot="B" n={b} setRound={setB} view={view} />
      </div>
      <section>
        <h2>五轮轨迹</h2>
        <Matrix />
        <p>
          首稿计入第 1 轮，末稿占
          30%。每项在指定场景全部通过才得分。独立验收和业务观察分别列出，业务结果不计入设计分。
        </p>
        {notes.method && <p className="note">{notes.method}</p>}
      </section>
      <Scoring a={select('A', a)} b={select('B', b)} />
      {!!notes.findings?.length && (
        <section>
          <h2>问题复盘与提前检查</h2>
          {notes.findings.map((item, i) => (
            <article className="finding" key={i}>
              <div>
                <h3>{item.title}</h3>
                <p>{item.where}</p>
                {item.links && links(item.links)}
              </div>
              <div>
                <p>{item.why}</p>
                <p>
                  <b>解决办法　</b>
                  {item.fix}
                </p>
                <p>
                  <b>提前检查　</b>
                  {item.early}
                </p>
              </div>
            </article>
          ))}
        </section>
      )}
      <section>
        <div className="line">
          <h2>验收证据与操作路径</h2>
          <SegmentedControl
            label="查看轨迹"
            options={options([
              ['A', 'A · R' + a],
              ['B', 'B · R' + b],
            ])}
            value={handle}
            onChange={setHandle}
          />
        </div>
        <Trace key={subject.snap} d={subject} />
      </section>
      <footer>
        <h2>实验边界</h2>
        {notes.evidence && links(notes.evidence)}
        <p>
          模型名取自会话启动回执，思考等级按命令行固定为
          high，服务未单独回传等级。两组同机独立目录，使用本地规范、同版 Skill
          与脱敏数据。评分仅覆盖本题，不代表全部页面或无障碍认证。
        </p>
        {links([
          ['freeze.json', '环境与指纹'],
          ['isolation.json', '隔离实测'],
          ['plan/protocol.json', '评分规则'],
          ['plan/deployments.json', '固定数据'],
          ['path.json', '操作汇总'],
          ['evaluations/' + data.assessment + '/summary.json', '独立汇总'],
        ])}
      </footer>
    </main>
  )
}
document.documentElement.dataset.theme = fallback
createRoot(document.getElementById('root')).render(<App />)
