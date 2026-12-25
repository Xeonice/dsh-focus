import { inspectPlacement } from './page-structure.mjs'
import { contracts } from './browser/contracts.mjs'
// Consumer-only checks. Use the public manifest at the same version as the installed CLI.
import { dirname, resolve, sep } from 'node:path'
import postcss from 'postcss'
import colors from 'color-name'
import { hasAccessibleNameOverride, inspectUI, literal, properties } from './ui-source.mjs'
import { inspect } from './check-style.mjs'
import { interaction } from './ui-interaction.mjs'
import { visualGroup, visualValue } from './ui-visual.mjs'

const kijun = '@douglas-agent/kijun'
const stylesheet = kijun + '/kijun.css'
const publicPaths = new Set(
  [
    'manifest',
    'agent-index',
    'catalog',
    'tokens/light',
    'tokens/dark',
    'assets/kijun-mark-light',
    'assets/kijun-icon',
    'assets/kijun-wordmark-light',
    'assets/kijun-wordmark-dark',
    'assets/kijun-mark-dark',
    'assets/kijun-mark-inverse',
  ].map((path) => kijun + '/' + path),
)
const primitives = new Set([
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
])
const uiPackages = new Set([
  'antd',
  'antd-mobile',
  'lucide',
  'lucide-react',
  'react-icons',
  'react-bootstrap',
  'bootstrap',
  'element-plus',
  '@ant-design',
  '@mui',
  '@mantine',
  '@blueprintjs',
  '@radix-ui',
  '@headlessui',
  '@chakra-ui',
  '@tabler',
  '@heroicons',
  '@fluentui',
  '@arco-design',
  '@nextui-org',
  '@heroui',
  '@ui5',
  '@carbon',
  '@primer',
  '@geist-ui',
])
const isUI = (name) => uiPackages.has(name.split('/')[0])
const packageName = (name) =>
  name
    .split('/')
    .slice(0, name.startsWith('@') ? 2 : 1)
    .join('/')
export const canApprove = (name) =>
  typeof name === 'string' && /^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name) && !isUI(name) && name !== kijun
const paint =
  /^(?:(?:background|border|outline|text-decoration|column-rule)(?:-.*)?|(?:.*-)?color|fill|stroke|box-shadow|text-shadow|filter)$/i
const privateClass = /(?:^|\s)ah-[\w-]+/
const skipFile = /\.(?:s[ac]ss|styl|less|vue|svelte|mdx)$/i
const within = (path, root) => path === root || path.startsWith(root + sep)
const browserTargets = new Map([
  ['Queue', ['queue-status', 'queue-keyboard']],
  ['SplitView', ['responsive-layout', 'panel-keyboard']],
  ['Dialog', ['dialog-focus', 'dialog-dismiss']],
  ['Drawer', ['drawer-contrast', 'drawer-focus']],
  ['Menu', ['expanded-navigation-name']],
  ['CodeDiff', ['panel-scroll']],
  ['Dropdown', ['menu-keyboard']],
  ['ResizeHandle', ['resize-keyboard']],
])

for (const [id, { component }] of Object.entries(contracts.rules)) {
  browserTargets.set(component, [...(browserTargets.get(component) ?? []), id])
}
const cssProp = (key) =>
  key.startsWith('--') ? key : key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())
function cssValue(key, raw, node, flag, tokens, complete = true) {
  const value = String(raw) || 'unset'
  const prop = cssProp(key)
  if (complete) visualValue(prop, value, node, flag)
  for (const issue of inspect('x{' + prop + ':' + value + '}')) flag(node, issue.rule, issue.reason)
  // Ignore content strings, URLs, identifiers like --app-red and CSS function names.
  const simple = value.replace(
    /url\((?:[^)"']|"[^"]*"|'[^']*')*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi,
    ' ',
  )
  for (const match of simple.matchAll(/var\(\s*(--ah-[\w-]+)/g)) tokens.add(match[1])
  if (paint.test(prop) || prop.startsWith('--')) {
    const named = simple
      .toLowerCase()
      .split(/[\s,()/]+/)
      .find((word) => Object.hasOwn(colors, word))
    if (named) flag(node, 'color', '使用语义令牌替代颜色 ' + named)
  }
}
function attributeStyle(value, node, flag, tokens, lookup, review, component) {
  const group = new Map()
  properties(
    value,
    (key, v, at) => {
      if (!key) return
      const text = literal(v)
      if (text != null || key.startsWith('--ah-')) {
        group.set(cssProp(key), { value: String(text), node: at })
        cssValue(key, text ?? '', at, flag, tokens)
      } else if (v?.type === 'ConditionalExpression') {
        for (const part of [v.consequent, v.alternate]) {
          const str = literal(lookup(part))
          if (str != null) cssValue(key, str, part, flag, tokens)
        }
      } else if (v?.type === 'TemplateLiteral') {
        cssValue(key, v.quasis.map((q) => q.value.cooked).join(' '), at, flag, tokens, false)
      }
    },
    () => group.clear(),
    lookup,
  )
  visualGroup(group, { flag, review, component })
}

// Files are collected only from reviewed roots. Do not execute config, imports or user transforms.
export function auditFile(file, source, policy) {
  const { roots, approvedPackages, library } = policy
  let placement = {}
  const locations = new Map(),
    duplicateGrid = new Set()
  const issues = [],
    tokens = new Set(),
    imports = new Map(),
    used = new Set(),
    styles = [],
    themes = []
  const browser = [],
    tags = [],
    inline = []
  const flag = (node, rule, message) => {
    const loc = node?.loc?.start
    issues.push({
      file,
      line: loc?.line ?? node?.source?.start?.line ?? 1,
      column: loc ? loc.column + 1 : (node?.source?.start?.column ?? 1),
      rule,
      message,
    })
  }
  const review = (node, target, details) =>
    browser.push({
      file,
      line: node.loc?.start.line ?? node.source?.start.line ?? 1,
      target,
      ...details,
    })
  function external(node, name) {
    if (typeof name !== 'string') return
    if (name === stylesheet) {
      if (!['ImportDeclaration', 'atrule'].includes(node.type))
        flag(node, 'stylesheet', '请在入口静态引入 ' + stylesheet)
      else styles.push(file)
      return
    }
    if (name === kijun) {
      if (node.importKind === 'type' || node.exportKind === 'type') return
      if (node.type !== 'ImportDeclaration' || !node.specifiers.length)
        return flag(node, 'public-import', '从 @douglas-agent/kijun 静态按名称导入组件，保留可追溯的来源')
      for (const part of node.specifiers) {
        if (part.importKind === 'type') continue
        const key = part.imported?.name ?? literal(part.imported)
        if (key === 'statusText') continue
        if (!library.has(key))
          flag(
            part,
            'public-import',
            '仅命名导入公开 React 组件，检查 ' +
              (key ?? part.local.name) +
              '。可执行 kijun show ' +
              (key ?? 'Button'),
          )
        else imports.set(part.local.name, key)
      }
      return
    }
    if (publicPaths.has(name)) return
    // The official CSF test API is local to stories. It must be a declared
    // project dependency and never becomes an approved application import.
    if (name === 'storybook/test' && /\.stories\.[jt]sx?$/.test(file)) {
      if (!policy.storybook)
        flag(node, 'dependency', '请先在项目的 devDependencies 声明 storybook，再在故事中使用 storybook/test')
      return
    }
    const path = name.split(/[?]/)[0].replaceAll('\\', '/')
    if (path.startsWith(kijun + '/') || path.includes('/node_modules/@douglas-agent/kijun/'))
      return flag(
        node,
        'private-import',
        '请使用 @douglas-agent/kijun 公开导出，组件样式只加载 kijun.css，检查 ' + name,
      )
    if (skipFile.test(path))
      return flag(node, 'unsupported', '检查器不能解析 ' + name + '，请使用可检查的 React 和 CSS 源文件')
    if (path.startsWith('.')) {
      const target = resolve(dirname(file), path)
      if (
        !roots.some((root) => within(target, resolve(root))) &&
        !/\.(?:svg|png|jpe?g|webp|gif|woff2?|json)$/i.test(path)
      )
        flag(node, 'outside-scope', '相对导入超出检查范围，请纳入对应目录或文件 ' + name)
      return
    }
    if (
      path.startsWith('@/') ||
      path.startsWith('~/') ||
      path.startsWith('#') ||
      path.startsWith('node:') ||
      primitives.has(name)
    )
      return
    if (isUI(path)) return flag(node, 'foreign-ui', '请使用 Kijun 组件或 Icon，移除 ' + name)
    if (
      node.importKind === 'type' ||
      node.exportKind === 'type' ||
      approvedPackages.includes(packageName(path))
    )
      return
    flag(node, 'dependency', '业务依赖未核对 ' + name + '。核实为非 UI 依赖后由维护者登记 approvedPackages')
  }
  const css = file.endsWith('.css')
  try {
    if (css) {
      const sheet = postcss.parse(source, { from: file })
      sheet.walkDecls((decl) => cssValue(decl.prop, decl.value, decl, flag, tokens))
      const indicators = new Map()
      sheet.walkRules((rule) => {
        if (!rule.selector.includes(':focus-visible')) return
        if (
          !rule.nodes.some(
            (d) =>
              d.type === 'decl' &&
              /^(outline|outline-style|outline-color|box-shadow|border|border-color|background|background-color)$/.test(
                d.prop,
              ) &&
              !/^(?:none|hidden|transparent|0(?:px|em|rem)?|inherit|unset)$/i.test(d.value.trim()),
          )
        )
          return
        if (!indicators.has(rule.parent)) indicators.set(rule.parent, new Set())
        indicators.get(rule.parent).add(rule.selector)
      })
      sheet.walkRules((rule) => {
        const group = new Map()
        for (const decl of rule.nodes)
          if (decl.type === 'decl') group.set(decl.prop, { value: decl.value.trim(), node: decl })
        visualGroup(group, {
          flag,
          review,
          selector: rule.selector,
          focusSelectors: indicators.get(rule.parent),
        })
        if (group.get('grid-template-columns')?.value.includes('var(--ah-queue-width)')) {
          const className = rule.selector.trim().match(/^\.([\w-]+)$/)?.[1]
          if (className && !rule.parent?.name) duplicateGrid.add(className)
          else review(rule, 'nested-grid', { component: 'SplitView' })
        }
        if (/\[data-kijun-(?:region|logo)\b/.test(rule.selector))
          flag(
            rule,
            'region-style',
            'data-kijun-region 和 data-kijun-logo 只用于验收定位，请在自己的容器上设置布局。',
          )
        if (/\.ah-[\w-]/.test(rule.selector))
          flag(rule, 'private-class', '请使用业务 className，不能定位组件内部 .ah-* 样式')
      })
      sheet.walkAtRules((at) => {
        if (at.name === 'import') {
          const match = at.params.match(/^(?:url\(\s*)?['"]?([^\s'")]+)/i)
          if (!match || /^https?:|^\/\//.test(match[1])) flag(at, 'external-style', '请使用可检查的本地样式')
          else external(at, match[1])
        }
        if (at.name === 'property' && at.params.startsWith('--ah-'))
          flag(at, 'token', '不能重定义系统令牌 ' + at.params)
      })
      placement = { duplicateGrid: [...duplicateGrid] }
    } else {
      const program = inspectUI(file, source, {
        flag,
        checkImport: external,
        onTag(name, node, native, props, values, meta) {
          locations.set(node, { native, name, props, values, meta })
          if (!native && name && !meta.local) tags.push([name, node, props, values, meta])
          if (
            native &&
            ['div', 'span', 'pre'].includes(name) &&
            !props.has('role') &&
            hasAccessibleNameOverride(props)
          )
            browser.push({ file, line: node.loc.start.line, component: name, target: 'accessible-name' })
        },
        onAttr(key, value, node, native, name, lookup) {
          const text = literal(value)
          if (key === 'data-kijun-region' || key === 'data-kijun-logo')
            flag(node, 'region-marker', '验收区域标识由 Kijun 组件生成，不要手写。')
          if (key === 'className' && typeof text === 'string' && privateClass.test(text))
            flag(node, 'private-class', '请使用业务自己的 className')
          if (key === 'style') inline.push([value, node, name, lookup])
          if (
            ['fill', 'stroke', 'color', 'stopColor', 'floodColor'].includes(key) &&
            typeof text === 'string'
          )
            cssValue(key, text, node, flag, tokens)
          if (key === 'data-theme') {
            if (typeof text === 'string' && !['light', 'dark'].includes(text))
              flag(node, 'theme', 'data-theme 的值应为 light 或 dark')
            else themes.push(file)
          }
        },
        onCall(node, fn) {
          const [key, value] = node.arguments
          if (fn === 'setAttribute' && literal(key) === 'data-theme') themes.push(file)
          if (fn === 'setProperty' && typeof literal(key) === 'string')
            cssValue(literal(key), literal(value) ?? '', node, flag, tokens)
        },
        onNode(node) {
          if (
            node.type === 'AssignmentExpression' &&
            node.left?.object?.property?.name === 'dataset' &&
            node.left?.property?.name === 'theme'
          )
            themes.push(file)
        },
      })
      for (const item of locations.values())
        if (!item.native && !item.meta.local) item.key = imports.get(item.name)
      placement = inspectPlacement(program, locations, flag, review)
      for (const [value, node, name, lookup] of inline)
        attributeStyle(value, node, flag, tokens, lookup, review, imports.get(name))
      for (const [name, node, props, values, meta] of tags) {
        const key = imports.get(name)
        if (!key) continue
        used.add(key)
        const button = key === 'Button' || key === 'IconButton'
        const targets = [...(browserTargets.get(key) ?? [])]
        const api = policy.apis?.get(key) ?? []
        if (meta.definite.has('gap')) {
          // Read the installed numeric union so new spacing steps work without a parallel allowlist.
          const type = api.find((prop) => prop.name === 'gap')?.type
          const gap = values.get('gap')
          const value = gap === null ? true : literal(gap)
          if (value !== undefined && type && /^\d+(?:\s*\|\s*\d+)+$/.test(type)) {
            const steps = type.split('|').map(Number)
            if (!steps.includes(value))
              flag(gap ?? node, 'spacing', key + ' 的 gap 应为数字 ' + steps.join('、') + ' 之一')
          }
        }
        interaction({
          key,
          node,
          props,
          values,
          meta,
          imports,
          api,
          flag,
          targets,
        })
        if (button && props.has('aria-pressed')) targets.push('selected-contrast')
        if ((key === 'Button' || key === 'Link') && hasAccessibleNameOverride(props))
          targets.push('accessible-name')
        for (const target of new Set(targets))
          browser.push({ file, line: node.loc.start.line, component: key, target })
        if (key === 'Theme' || (key === 'ConfigProvider' && props.has('mode'))) themes.push(file)
      }
    }
  } catch (error) {
    if (!error.loc && !error.line) throw error
    issues.push({
      file,
      line: error.loc?.line ?? error.line,
      column: error.loc ? error.loc.column + 1 : error.column,
      rule: 'parse',
      message: '无法解析 ' + (error.reason ?? error.message),
    })
  }
  return {
    file,
    kind: css ? 'css' : 'source',
    placement,
    browser: browser.sort((a, b) => a.line - b.line),
    issues,
    components: [...used].sort(),
    tokens: [...tokens].sort(),
    styles,
    themes: [...new Set(themes)],
  }
}
