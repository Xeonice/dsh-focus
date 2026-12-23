import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const read = async (file) => JSON.parse(await readFile(`tokens/${file}.json`, 'utf8'))
export const modes = ['light', 'dark']
const ident = /^[a-z0-9-]+$/
const ref = /^\{([^{}]+)\}$/
const cssName = (id) => '--ah-' + id.split('.').slice(1).join('-')

export function flatten(group, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(group)) {
    if (key.startsWith('$')) continue
    const id = prefix + key
    if (!ident.test(key) || !value || typeof value !== 'object') throw Error(`Invalid token ${id}`)
    if ('$value' in value) out.set(id, value)
    else flatten(value, id + '.', out)
  }
  return out
}

export function toCSS(type, value) {
  const finite = (n) => typeof n === 'number' && Number.isFinite(n)
  switch (type) {
    case 'color': {
      const { colorSpace, components, hex } = value
      if (
        colorSpace === 'srgb' &&
        components.length === 3 &&
        components.every((n) => finite(n) && n >= 0 && n <= 1) &&
        hex ===
          '#' +
            components
              .map((n) =>
                Math.round(n * 255)
                  .toString(16)
                  .padStart(2, '0'),
              )
              .join('') &&
        (value.alpha ?? 1) === 1
      )
        return hex
      break
    }
    case 'fontFamily':
      if (Array.isArray(value) && value.length && value.every((n) => /^[A-Za-z0-9 -]+$/.test(n)))
        return value
          .map((n) => (n.includes(' ') || n === 'Consolas' || n === 'SFMono-Regular' ? JSON.stringify(n) : n))
          .join(', ')
      break
    case 'number':
    case 'fontWeight':
      if (finite(value)) return String(value)
      break
    case 'duration':
    case 'dimension':
      if (finite(value.value) && (type === 'duration' ? ['ms', 's'] : ['px', 'rem']).includes(value.unit))
        return value.value + value.unit
  }
  throw Error(`Unsupported ${type} token ${JSON.stringify(value)}`)
}

export function compile(tree, recipes, mode) {
  const items = flatten(tree)
  const memo = new Map()
  function resolve(id, chain = []) {
    if (memo.has(id)) return memo.get(id)
    const item = items.get(id)
    if (!item || chain.includes(id)) throw Error(`Unsafe token path ${[...chain, id].join(' → ')}`)
    const target = typeof item.$value === 'string' && item.$value.match(ref)?.[1]
    if (target && items.get(target)?.$type !== item.$type) throw Error('Invalid alias ' + id + ' → ' + target)
    const resolved = target ? resolve(target, [...chain, id]) : toCSS(item.$type, item.$value)
    memo.set(id, resolved)
    return resolved
  }
  const records = {}
  const push = (name, record) => {
    if (name in records || !record.description || !record.css) throw Error('Missing or duplicate ' + name)
    records[name] = record
  }
  for (const [id, item] of items) {
    const value = resolve(id)
    if (id.startsWith('primitive.')) continue
    const target = typeof item.$value === 'string' && item.$value.match(ref)?.[1]
    const css = target && !target.startsWith('primitive.') ? 'var(' + cssName(target) + ')' : value
    push(cssName(id), {
      id,
      type: item.$type,
      description: item.$description,
      value,
      css,
      ref: target || null,
    })
  }
  for (const [key, item] of Object.entries(recipes)) {
    const value = item[mode]
    if (!ident.test(key) || !value || /[{};]|url\(/i.test(value)) throw Error('Invalid CSS recipe ' + key)
    push('--ah-' + key, {
      id: 'recipe.' + key,
      type: 'css',
      description: item.description,
      value,
      css: value,
      ref: null,
    })
  }
  function walk(name, chain = []) {
    if (!records[name] || chain.includes(name))
      throw Error(`Invalid CSS reference ${[...chain, name].join(' → ')}`)
    const css = records[name].css
    const rest = css.replace(/var\(\s*(--ah-[a-z0-9-]+)\s*\)/gi, (_, next) => {
      walk(next, [...chain, name])
      return ''
    })
    if (/var\s*\(/i.test(rest)) throw Error('Invalid or unsupported CSS variable expression in ' + name)
  }
  for (const key of Object.keys(records)) walk(key)
  return records
}

export function contrast(a, b) {
  const lum = (v) => {
    if (!/^#[a-f\d]{6}$/i.test(v)) throw Error('Expected an opaque sRGB color, got ' + v)
    const [r, g, b] = v
      .slice(1)
      .match(/../g)
      .map((hex) => {
        const c = parseInt(hex, 16) / 255
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
      })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// Only approved pairs are tested. The components must still be tested in their actual context.
export const pairs = [
  ...['bg-canvas', 'bg-surface', 'bg-elevated', 'bg-subtle', 'bg-hover', 'bg-rail'].flatMap((bg) =>
    ['text-primary', 'text-secondary', 'text-muted', 'accent-fg'].map((fg) => [fg, bg, 4.5]),
  ),
  ...['button-bg', 'button-hover', 'button-pressed'].map((bg) => ['button-fg', bg, 4.5]),
  ['queue-selected-fg', 'queue-selected-bg', 4.5],
  ['detail-text', 'detail-fill', 4.5],
  ['critical-ink', 'critical-bg', 4.5],
  ['critical-ink', 'critical-hover', 4.5],
  ['positive-ink', 'diff-add', 4.5],
  ['negative-ink', 'diff-remove', 4.5],
  ['info-ink', 'bg-tint', 4.5],
  ['warn', 'bg-warn', 4.5],
  ['code-text', 'code-surface', 4.5],
  ...['bg-canvas', 'bg-surface', 'bg-hover', 'bg-tint'].flatMap((bg) =>
    [
      'syntax-keyword',
      'syntax-symbol',
      'syntax-attribute',
      'syntax-literal',
      'syntax-value',
      'syntax-comment',
      'syntax-punctuation',
    ].map((fg) => [fg, bg, 4.5]),
  ),
  ...['success', 'error', 'warn'].map((fg) => [fg, 'bg-surface', 4.5]),
  ...['field-border', 'focus-ring', 'chart'].flatMap((fg) =>
    ['bg-surface', 'bg-canvas'].map((bg) => [fg, bg, 3]),
  ),
  ['accent-fg', 'bg-selected', 4.5],
  ['accent-fg', 'bg-tint', 4.5],
  ['accent-mark', 'bg-rail', 4.5],
  ['focus-ring', 'bg-rail', 3],
  ['chart', 'bg-subtle', 3],
  ['chart', 'glow', 3],
  ['glow', 'bg-surface', 3],
  ['queue-icon', 'queue-selected-bg', 3],
  ['accent-mark', 'queue-selected-bg', 3],
  ['text-secondary', 'queue-selected-bg', 4.5],
  ['focus-ring', 'detail-fill', 3],
  ['accent-fg', 'tab-current', 4.5],
  ['accent-fg', 'tab-bg', 4.5],
  ['focus-inverse', 'queue-selected-bg', 3],
  ['control-check', 'control-checked', 3],
]
export async function generate() {
  await mkdir('dist', { recursive: true })
  const [base, components, recipes] = await Promise.all([
    read('base.tokens'),
    read('components.tokens'),
    read('recipes'),
  ])
  const catalog = []
  let css = '/* dsh Focus · Generated from tokens/. Edit the sources, then run npm run tokens. */\n'
  const checks = pairs.map(([fg, bg, min]) => ({ fg: '--ah-' + fg, bg: '--ah-' + bg, min }))
  for (const mode of modes) {
    const theme = await read(mode + '.tokens')
    if (Object.keys(theme.semantic).some((k) => Object.hasOwn(base.semantic, k)))
      throw Error('Theme overrides base')
    const tree = { ...base, ...components, semantic: { ...base.semantic, ...theme.semantic } }
    const map = compile(tree, recipes, mode)
    await writeFile('dist/' + mode + '.tokens.json', JSON.stringify(tree, null, 2) + '\n')
    if (mode === 'light') {
      for (const [name, { id, type, description }] of Object.entries(map))
        catalog.push({ name, id, type, description })
    }
    if (catalog.length !== Object.keys(map).length) throw Error('Unequal theme dimensions')
    const lines = catalog.map((item) => {
      const row = map[item.name]
      if (!row || row.type !== item.type || row.description !== item.description)
        throw Error('Mismatched themes ' + item.name)
      item[mode] = row.value
      item[mode + 'Ref'] = row.ref
      return '  ' + item.name + ': ' + row.css + ';'
    })
    for (const pair of checks) {
      const ratio = contrast(map[pair.fg].value, map[pair.bg].value)
      if (ratio < pair.min) throw Error(`${mode} ${pair.fg}/${pair.bg} ${ratio} < ${pair.min}`)
      pair[mode] = Number(ratio.toFixed(2))
    }
    css +=
      (mode === 'light' ? ':root,\n' : '') +
      `[data-theme="${mode}"] {\n  color-scheme: ${mode};\n${lines.join('\n')}\n}\n`
  }
  await writeFile('dist/tokens.css', css)
  const { version } = JSON.parse(await readFile('package.json', 'utf8'))
  await writeFile(
    'dist/catalog.json',
    JSON.stringify({ version, tokens: catalog, contrast: checks }, null, 2) + '\n',
  )
  console.log(
    `${catalog.length} public tokens and recipes · ${checks.length} contrast pairs × ${modes.length} themes`,
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await generate()
