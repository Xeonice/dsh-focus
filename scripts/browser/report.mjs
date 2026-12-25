import { contracts } from './contracts.mjs'
import { readFileSync } from 'node:fs'

const html = (value) =>
  String(value).replace(
    /[<>&"']/g,
    (c) =>
      ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  )

// Store only rule IDs and counts. Do not put the source DOM or application text in the report.
export function manualChecks(report) {
  return report.checks.flatMap((row) =>
    row.captures.flatMap((capture) =>
      (capture.axe?.incomplete ?? []).map(({ id, count }) => ({ file: capture.file, id, count })),
    ),
  )
}

const labels = { screen: '尺寸与主题', scenario: '交互场景', story: 'Storybook' }
function item(row) {
  const status = row.ok ? '通过' : '未通过'
  const files = row.captures.map((capture) => {
    const incomplete = capture.axe?.incomplete.map((x) => html(x.id) + ' × ' + x.count) ?? []
    const details = incomplete.length ? ' · 待复核 ' + incomplete.join('、') : ''
    const contrast = capture.text?.minimum == null ? '' : ' · 最低对比度 ' + capture.text.minimum + '∶1'
    return `<a href="${html(capture.file)}">${html(capture.name)} 截图</a>${contrast}${details}`
  })
  if (row.recording) files.push(`<a href="${html(row.recording)}">查看录屏</a>`)
  const probes = (row.probes ?? []).map(({ id, state, ok, ...values }) => {
    const rule = contracts.rules[id]
    const note = rule
      ? [rule.expect, ...(!ok ? [rule.fix, 'kijun show ' + rule.stories[0]] : [])].join(' ')
      : ''
    return (
      '<li><strong>' +
      html(id) +
      ' · ' +
      html(state) +
      ' · ' +
      (ok ? '通过' : '未通过') +
      '</strong> ' +
      html(note) +
      '<br>实测 <code>' +
      html(JSON.stringify(values)) +
      '</code></li>'
    )
  })
  if (probes.length)
    files.push(
      '<details' +
        (row.ok ? '' : ' open') +
        '><summary>组件核验 ' +
        probes.length +
        ' 项</summary><ul>' +
        probes.join('') +
        '</ul></details>',
    )
  const story = row.story ? (row.story.hasPlay ? '有 play' : '展示') + ' · ' + html(row.story.phase) : ''
  const data = row.measurement?.shell
  const shell = data?.panel
    ? '详情起点 (' + data.panel.x.toFixed(1) + ', ' + data.panel.y.toFixed(1) + ')'
    : ''
  const list = row.measurement?.queue
  const labels = list ? '实测 ' + list.labels + ' 个行内标签' : ''
  const loop = row.issues.includes('render-loop')
    ? '连续重渲染 ' +
      row.renders.chain +
      ' 次' +
      (row.renders.idle ? '，闲置时每秒 ' + row.renders.idle + ' 次' : '')
    : ''
  const extra = [story, shell, labels, loop, row.assertions ? row.assertions + ' 个断言' : '']
    .filter(Boolean)
    .join(' · ')
  return `<tr><th scope="row">${html(row.id)}<small>${extra}</small></th>
  <td class="${row.ok ? '' : 'fail'}">${status}<small>${row.issues.map(html).join('<br>')}</small></td><td>${files.join('<br>')}</td></tr>`
}

export function renderReport(report) {
  const tokens = readFileSync(new URL('../../dist/tokens.css', import.meta.url), 'utf8')
  const sections = report.engines.map(({ name, channel, version, error }) => {
    const rows = report.checks.filter((x) => x.engine === name)
    const groups = Object.entries(labels).map(([kind, title]) => {
      const tests = rows.filter((r) => r.kind === kind)
      if (!tests.length) return ''
      return `<h3>${title} <small>${tests.filter((r) => r.ok).length} / ${tests.length}</small></h3>
      <table><thead><tr><th>检查项</th><th>自动检查</th><th>本地证据</th></tr></thead><tbody>${tests.map(item).join('')}</tbody></table>`
    })
    return `<section id="${name}"><h2>${html(channel || name)} <small>${html(version ?? '')}</small></h2>
      ${error ? '<p class="fail">' + html(error) + '</p>' : ''}${groups.join('')}</section>`
  })
  const summary = report.ok ? '自动检查通过' : '验收未通过'
  return `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>Kijun · 浏览器验收</title>
<style>
${tokens}
@media(prefers-color-scheme:dark){:root{${tokens.match(/\[data-theme="dark"\]\s*\{([^}]+)\}/)?.[1] ?? ''}}}
body{margin:0;background:var(--ah-bg-canvas);color:var(--ah-text-primary);font:var(--ah-type-body)/1.6 var(--ah-font-sans);font-variant-numeric:tabular-nums}
main{max-width:1060px;margin:auto;padding:clamp(16px,4vw,52px)}
h1,h2{line-height:1.3;margin:.6em 0;letter-spacing:-.02em}
h2{margin-top:36px;font-size:22px}h3{margin-top:24px;font-size:16px}
nav,a,small{color:var(--ah-text-secondary);text-underline-offset:3px}
nav{display:flex;gap:18px;flex-wrap:wrap}small{font-size:var(--ah-type-meta);font-weight:400}
h2 small,h3 small{margin-left:8px}
table{width:100%;table-layout:fixed;text-align:left;overflow-wrap:anywhere;border-collapse:collapse;background:var(--ah-bg-surface)}
td,th{padding:12px;vertical-align:top;border-bottom:1px solid var(--ah-border-default)}
thead{color:var(--ah-text-secondary);background:var(--ah-bg-subtle)}
tr>*:last-child{width:38%}td small,th small{display:block;color:inherit}
.fail{color:var(--ah-error);font-weight:600}
@media(max-width:600px){td,th{padding:8px 6px}main{padding:12px}tr>*:last-child{width:34%}}
</style>
<main>
<nav aria-label="验收跳转"><strong>Kijun · ${html(report.profile)}</strong>${report.engines.map((e) => '<a href="#' + e.name + '">' + e.name + '</a>').join('')}<a href="report.json">原始报告</a></nav>
<h1 class="${report.ok ? '' : 'fail'}">${summary} · ${report.passed} / ${report.checks.length}</h1>
<p>尺寸基准 <code>${html(JSON.stringify(contracts.sizes))}</code></p>
<p>组件包 ${html(report.packageVersion ?? '未识别')} · 验收工具 ${html(report.version)} · Playwright ${html(report.playwright)} · axe ${html(report.axe)}<br>
<small>${html(report.started)} 至 ${html(report.finished)}</small></p>
<p>axe 有 ${report.manual.length} 组待复核项，按截图和规则计。自动检查只覆盖已配置的界面与断言。请另行复核读屏与未判定项。项目自定义断言由项目维护。</p>
${(report.warnings ?? []).map((msg) => '<p>' + html(msg) + '</p>').join('')}
${sections.join('')}
</main></html>`
}
