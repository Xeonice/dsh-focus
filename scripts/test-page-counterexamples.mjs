// Test the browser checks independently of the components that normally satisfy them.
// Every rule must accept a valid state and reject a concrete regression.
import assert from 'node:assert/strict'
import { contracts, resolvePage } from './browser/contracts.mjs'
import { inspectPage, probeConfig } from './browser/page.mjs'
import { settle } from './browser/inspect.mjs'

export async function verifyCounterexamples(browser, url) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' })
  const seen = new Set()
  let total = 0
  const test = async (id, data, regress) => {
    const check = async (expected) => {
      const result = await page.evaluate(inspectPage, data)
      assert.equal(result[id]?.ok, expected, id + ' ' + JSON.stringify(result[id]))
      total++
    }
    await check(true)
    await page.evaluate(regress)
    await check(false)
    seen.add(id)
  }
  try {
    for (const [id, regress] of [
      [
        'app-frame',
        () => document.body.append(document.querySelector('[data-kijun-region=app]').cloneNode(true)),
      ],
      [
        'app-frame',
        () => {
          const el = document.createElement('div')
          el.dataset.kijunRegion = 'app'
          el.hidden = true
          document.body.append(el)
        },
      ],
      [
        'app-toggle',
        () =>
          document
            .querySelector('[data-kijun-region=rail]')
            .append(document.querySelector('[data-kijun-region=expand]')),
      ],
      [
        'app-toggle',
        () =>
          document
            .querySelector('[data-kijun-region=expand]')
            .style.setProperty('width', '36px', 'important'),
      ],
      ['account-menu', () => document.querySelector('[data-kijun-region=account]').append('项目成员')],
      [
        'account-menu',
        () => document.querySelector('[data-kijun-region=account] button').removeAttribute('aria-label'),
      ],
      ['queue-title', () => (document.querySelector('main h1').style.fontSize = '32px')],
      ['queue-return', () => (document.querySelector('[data-kijun-region=search]').style.display = 'none')],
    ]) {
      await page.goto(url + '?check=' + total + '#/')
      await page.locator('main h1').first().waitFor({ timeout: 4000 })
      await page.evaluate(settle)
      await test(id, probeConfig(resolvePage({ frame: 'app', content: 'queue' })), regress)
    }
    const sample = async (id, content, html, regress) => {
      await page.setContent('<!doctype html><main>' + html + '</main>')
      await test(id, probeConfig(resolvePage({ frame: 'standalone', content })), regress)
    }
    await sample(
      'embedded-queue',
      'queue',
      '<div style="display:flex"><div data-kijun-region=queue style="width:300px">队列</div><section style="flex:1" data-kijun-region=panel>摘要</section></div>',
      () => (document.querySelector('main>div').style.width = '600px'),
    )
    await sample(
      'page-heading',
      'custom',
      '<header data-kijun-region=pageHeader><h1 style="font:23px/31px sans-serif">记录</h1></header>',
      () => document.querySelector('main').append(document.querySelector('h1').cloneNode(true)),
    )
    await sample(
      'records-selection',
      'records',
      '<div data-kijun-region=records><div data-kijun-region=queue><button aria-controls=detail aria-pressed=true>记录</button></div><div id=detail data-kijun-region=panel>详情</div></div>',
      () => document.querySelector('button').setAttribute('aria-controls', 'another'),
    )
    await sample(
      'records-selection',
      'records',
      '<div data-kijun-region=records><div data-kijun-region=queue><button aria-pressed=false>记录</button></div><div data-kijun-region=panel><div data-kijun-region=noSelection>请选择</div></div></div>',
      () => document.querySelector('[data-kijun-region=noSelection]').remove(),
    )
    await sample(
      'records-selection',
      'records',
      '<div data-kijun-region=records>暂无记录</div>',
      () => (document.querySelector('main>div').textContent = ''),
    )
    await sample(
      'query-state',
      'queryTable',
      '<div data-kijun-region=queryTable><input type=search><div role=alert>重试</div></div><table><tr><td>无关</td></tr></table>',
      () => document.querySelector('[role=alert]').remove(),
    )
    await sample(
      'evidence-region',
      'custom',
      '<div data-kijun-region=evidence><pre style="width:40px;overflow:auto" tabindex=0>长日志需要滚动阅读</pre></div>',
      () => document.querySelector('pre').removeAttribute('tabindex'),
    )
    await page.setContent(
      '<!doctype html><main><section data-kijun-region="panel" style="height:120px;overflow:auto">' +
        '<div data-kijun-region="evidence"><pre tabindex="0" style="overflow:auto;width:80px">' +
        'Long lines stay scrollable horizontally.\n'.repeat(30) +
        '</pre></div><p style="height:200px">检查结论</p></section></main>',
    )
    await test(
      'evidence-region',
      probeConfig(resolvePage({ frame: 'app', content: 'queue' })),
      () => (document.querySelector('pre').style.maxHeight = '64px'),
    )
    await sample(
      'change-values',
      'custom',
      '<div data-kijun-region=changes><table><tr><th>字段</th><td>0</td><td>否（false）</td></tr></table></div>',
      () => (document.querySelector('td').textContent = ''),
    )
    await sample(
      'detail-back',
      'detail',
      '<div data-kijun-region=detail style="width:600px"><nav data-kijun-region=context hidden>关联</nav><section data-kijun-region=detailBody><a data-kijun-region=back href="#list">返回</a></section></div>',
      () => document.querySelector('a').removeAttribute('href'),
    )
    const form =
      '<div data-kijun-region=formPreview><form aria-busy=true><input><section data-kijun-region=preview><input readonly value="核对"></section><button type=submit disabled>提交</button></form></div>'
    await sample(
      'form-preview',
      'formPreview',
      form,
      () => (document.querySelector('button').disabled = false),
    )
    await sample(
      'form-preview',
      'formPreview',
      form,
      () => (document.querySelector('[readonly]').readOnly = false),
    )
    await sample(
      'review-focus',
      'review',
      '<div data-kijun-region=review><a aria-current=page href="#item">记录</a><article tabindex=-1 data-kijun-region=reviewBody>证据<button aria-haspopup=menu>操作</button></article></div>',
      () => document.querySelector('a').removeAttribute('aria-current'),
    )
    await sample(
      'review-focus',
      'review',
      '<div data-kijun-region=review><div data-kijun-region=reviewEmpty>暂无记录</div></div>',
      () =>
        document
          .querySelector('main>div')
          .insertAdjacentHTML('beforeend', '<button data-kijun-region=decision>提交</button>'),
    )
    assert.deepEqual([...seen].sort(), Object.keys(contracts.rules).sort())
    console.log(
      browser.browserType().name(),
      seen.size,
      'rules,',
      total,
      'positive and negative observations',
    )
  } finally {
    await page.close()
  }
}
