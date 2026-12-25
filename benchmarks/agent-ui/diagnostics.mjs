// Shadow probes only. Deliberately outside the design-system package and the fixed score.
import { parse } from '@babel/parser'
import { readdirSync, readFileSync } from 'node:fs'
import { relative, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const generic = new Set(['div', 'span', 'pre'])

function walk(node, fn) {
  if (!node || typeof node.type !== 'string') return
  fn(node)
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((v) => walk(v, fn))
    else if (value && typeof value === 'object' && typeof value.type === 'string') walk(value, fn)
  }
}
const literal = (node) =>
  node?.type === 'StringLiteral'
    ? node.value
    : node?.type === 'JSXExpressionContainer'
      ? literal(node.expression)
      : node?.type === 'TemplateLiteral' && node.expressions?.length === 0
        ? node.quasis[0].value.cooked
        : undefined

export function inspectSource(name, source, css = '') {
  const results = []
  const emit = (key, n, observation) => results.push({ key, file: name, line: n.loc.start.line, observation })
  const ast = parse(source, { sourceType: 'module', plugins: ['jsx', 'typescript'] })
  const typography = new Set()
  for (const node of ast.program.body)
    if (node.type === 'ImportDeclaration') {
      if (node.source.value === '@douglas-agent/kijun')
        for (const spec of node.specifiers)
          if (spec.imported?.name === 'Typography') typography.add(spec.local.name)
      if (node.source.value === 'storybook/test' && node.importKind !== 'type')
        emit('test-package', node, '先核对项目依赖许可，能否直接使用 play 上下文提供的 canvas 和 userEvent？')
    }
  walk(ast, (node) => {
    if (node.type === 'JSXOpeningElement') {
      const tag = node.name?.name
      if (node.attributes.some((a) => a.type === 'JSXSpreadAttribute')) return
      const props = new Map(node.attributes.map((a) => [a.name.name, a.value]))
      if (
        generic.has(tag) &&
        (!props.has('role') || literal(props.get('role')) === 'generic') &&
        !props.has('contentEditable') &&
        !props.has('hidden') &&
        literal(props.get('aria-hidden')) !== 'true' &&
        (props.has('aria-label') || props.has('aria-labelledby'))
      ) {
        emit(
          'generic-name',
          node,
          tag + ' 上的命名需核对可访问角色和可见性，避免给无语义容器写入多余的名称。',
        )
      }
      if (typography.has(tag) && literal(props.get('as')) === 'h1') {
        const cls = literal(props.get('className'))
        if (
          cls &&
          /^[\w-]+$/.test(cls) &&
          new RegExp('\\.' + cls + '\\s*\\{[^}]*font-size:\\s*var\\(--ah-type-list\\)').test(css)
        )
          emit('heading-size', node, '标题同时要求组件默认字号和队列字号。检查真实渲染值。')
      }
    }
    if (node.type === 'BlockStatement') {
      const lines = node.body
      for (let i = 0; i + 1 < lines.length; i++) {
        const prev = source.slice(lines[i].start, lines[i].end)
        const next = source.slice(lines[i + 1].start, lines[i + 1].end)
        if (
          /^await\s+[\w.]+\.press\(['"](?:End|PageDown|Home|PageUp)['"]\)/.test(prev) &&
          /\bevaluate\s*\(/.test(next) &&
          /\bscroll(Top|Height)\b/.test(next)
        )
          emit('scroll-race', lines[i + 1], '按键后立即采样，检查是否等待了目标位置。')
      }
    }
  })
  return results
}

export function scan(project) {
  const files = readdirSync(join(project, 'src'), { recursive: true }).map((f) => join(project, 'src', f))
  if (readdirSync(project).includes('kijun.browser.mjs')) files.push(join(project, 'kijun.browser.mjs'))
  const css = files
    .filter((f) => f.endsWith('.css'))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n')
  return files
    .filter((f) => /\.(jsx?|tsx?|mjs)$/.test(f))
    .flatMap((f) => inspectSource(relative(project, f), readFileSync(f, 'utf8'), css))
}

export async function scrollTiming(page, selector) {
  // Independent, repeatable observation of the browser timing. No fixed delay in the assertion.
  const panel = page.locator(selector).first()
  const observations = []
  for (let i = 0; i < 3; i++) {
    if (i) await page.reload({ waitUntil: 'domcontentloaded' })
    await panel.waitFor()
    await panel.evaluate(async (el) => {
      await document.fonts.ready
      el.scrollTo({ top: 0, behavior: 'instant' })
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    })
    await panel.focus()
    await page.keyboard.press('End')
    observations.push(
      await panel.evaluate(async (el) => {
        const start = performance.now()
        const values = []
        do {
          values.push([Math.round(performance.now() - start), el.scrollTop])
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) break
          await new Promise(requestAnimationFrame)
        } while (performance.now() - start < 1000)
        return {
          focus: document.activeElement === el,
          max: el.scrollHeight - el.clientHeight,
          first: values[0][1],
          last: values.at(-1)[1],
          values,
        }
      }),
    )
  }
  return observations
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  console.log(JSON.stringify(scan(resolve(process.argv[2])), null, 2))
}
